// Weakness Detector + Exam Predictor utilities.
//
// Reads from public.mcq_attempts (one row per submitted MCQ answer) and turns
// raw history into actionable signals:
//   - per-question stats (attempts, accuracy, last seen)
//   - "weak questions" = repeatedly answered wrong
//   - per-note rollups (which notes the user struggles with most)
//   - a simple exam predictor (which questions are most likely to trip the user
//     up next, weighted by accuracy + recency + sample size)
//
// All queries are RLS-scoped to auth.uid() server-side, so no extra filtering
// is needed here beyond the user's own session.

import { supabase } from "@/integrations/supabase/client";

// -------------------------------------------------------------
// Hashing — must match what the recorder writes on Submit so the
// same question (across regenerations) groups together.
// -------------------------------------------------------------

/**
 * Stable, fast, dependency-free hash for an MCQ. We include the question text
 * + the (sorted) option set so reordered options still collide, but a genuinely
 * different question (or different correct answer) gets its own bucket.
 */
export function hashQuestion(question: string, options: string[], correctIndex: number): string {
  const norm = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
  const correctText = norm(options[correctIndex] ?? "");
  const optionsKey = options.map(norm).slice().sort().join("|");
  const input = `${norm(question)}::${correctText}::${optionsKey}`;
  // FNV-1a 32-bit — plenty for bucket keys, deterministic across browsers.
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

// -------------------------------------------------------------
// Types
// -------------------------------------------------------------

export type AttemptRow = {
  id: string;
  user_id: string;
  study_set_id: string;
  note_id: string;
  question_index: number;
  question_hash: string;
  question_text: string;
  picked_index: number;
  correct_index: number;
  is_correct: boolean;
  attempted_at: string;
};

export type QuestionStat = {
  questionHash: string;
  questionText: string;
  noteId: string;
  studySetId: string;
  attempts: number;
  correct: number;
  wrong: number;
  accuracy: number;          // 0..1
  lastAttemptedAt: string;   // ISO
  lastWasCorrect: boolean;
};

export type NoteWeakness = {
  noteId: string;
  attempts: number;
  correct: number;
  accuracy: number;          // 0..1
  weakQuestionCount: number; // questions with accuracy < 0.5 AND attempts >= MIN_ATTEMPTS
};

export type ExamPrediction = QuestionStat & {
  /** Higher = more likely to be missed on a retake. 0..1. */
  riskScore: number;
};

// -------------------------------------------------------------
// Tunables
// -------------------------------------------------------------

/** Don't flag a question as "weak" until we've seen it at least this many times. */
export const MIN_ATTEMPTS_FOR_SIGNAL = 2;
/** Accuracy below this counts as "weak". */
export const WEAK_ACCURACY_THRESHOLD = 0.5;

// -------------------------------------------------------------
// Fetchers
// -------------------------------------------------------------

/** Most-recent-first attempts for the current user. Caller can scope by note. */
export async function fetchAttempts(opts?: { noteId?: string; limit?: number }): Promise<AttemptRow[]> {
  let q = supabase
    .from("mcq_attempts")
    .select("*")
    .order("attempted_at", { ascending: false });
  if (opts?.noteId) q = q.eq("note_id", opts.noteId);
  if (opts?.limit) q = q.limit(opts.limit);
  const { data, error } = await q;
  if (error) {
    console.error("fetchAttempts failed", error);
    return [];
  }
  return (data ?? []) as AttemptRow[];
}

// -------------------------------------------------------------
// Aggregations
// -------------------------------------------------------------

/**
 * Reduce raw attempts into per-question stats keyed by question_hash.
 * A question is identified across regenerations by its hash, so retaking the
 * "same" MCQ in a fresh study set still rolls into one bucket.
 */
export function aggregateByQuestion(attempts: AttemptRow[]): QuestionStat[] {
  const map = new Map<string, QuestionStat>();
  // attempts arrive newest-first; iterate oldest-first so "last*" fields end on the latest row.
  for (let i = attempts.length - 1; i >= 0; i--) {
    const a = attempts[i];
    const cur = map.get(a.question_hash);
    if (!cur) {
      map.set(a.question_hash, {
        questionHash: a.question_hash,
        questionText: a.question_text,
        noteId: a.note_id,
        studySetId: a.study_set_id,
        attempts: 1,
        correct: a.is_correct ? 1 : 0,
        wrong: a.is_correct ? 0 : 1,
        accuracy: a.is_correct ? 1 : 0,
        lastAttemptedAt: a.attempted_at,
        lastWasCorrect: a.is_correct,
      });
    } else {
      cur.attempts += 1;
      if (a.is_correct) cur.correct += 1; else cur.wrong += 1;
      cur.accuracy = cur.correct / cur.attempts;
      cur.lastAttemptedAt = a.attempted_at;
      cur.lastWasCorrect = a.is_correct;
      // Prefer the freshest text/study set we've seen.
      cur.questionText = a.question_text;
      cur.studySetId = a.study_set_id;
    }
  }
  return [...map.values()];
}

/** Weakest questions first: low accuracy, then most attempts (more evidence). */
export function selectWeakQuestions(stats: QuestionStat[]): QuestionStat[] {
  return stats
    .filter((s) => s.attempts >= MIN_ATTEMPTS_FOR_SIGNAL && s.accuracy < WEAK_ACCURACY_THRESHOLD)
    .sort((a, b) => a.accuracy - b.accuracy || b.attempts - a.attempts);
}

/** Per-note rollup so the dashboard can show "you struggle most with X". */
export function rollupByNote(stats: QuestionStat[]): NoteWeakness[] {
  const map = new Map<string, NoteWeakness>();
  for (const s of stats) {
    const cur = map.get(s.noteId) ?? {
      noteId: s.noteId,
      attempts: 0,
      correct: 0,
      accuracy: 0,
      weakQuestionCount: 0,
    };
    cur.attempts += s.attempts;
    cur.correct += s.correct;
    cur.accuracy = cur.attempts ? cur.correct / cur.attempts : 0;
    if (s.attempts >= MIN_ATTEMPTS_FOR_SIGNAL && s.accuracy < WEAK_ACCURACY_THRESHOLD) {
      cur.weakQuestionCount += 1;
    }
    map.set(s.noteId, cur);
  }
  return [...map.values()].sort((a, b) => a.accuracy - b.accuracy || b.attempts - a.attempts);
}

// -------------------------------------------------------------
// Exam predictor
// -------------------------------------------------------------

/**
 * Score = how likely this question is to be missed next time.
 *
 * We blend three signals:
 *   - errorRate    (1 - accuracy)               → main driver
 *   - recencyBoost (slow exponential decay)     → recently-missed > stale-missed
 *   - confidence   (sigmoid on attempt count)   → discount tiny samples
 *
 * Output is clamped to [0, 1] for easy display as a "risk %".
 */
export function predictExamRisk(stats: QuestionStat[], now: Date = new Date()): ExamPrediction[] {
  const HALF_LIFE_DAYS = 14; // a missed question's signal halves every two weeks
  const MS_PER_DAY = 86_400_000;

  return stats
    .map((s): ExamPrediction => {
      const errorRate = 1 - s.accuracy;
      const ageDays = Math.max(0, (now.getTime() - new Date(s.lastAttemptedAt).getTime()) / MS_PER_DAY);
      const recency = Math.pow(0.5, ageDays / HALF_LIFE_DAYS); // 1 today → 0.5 in 14d
      // Sigmoid centered at 2 attempts: 1 attempt → ~0.27, 2 → 0.5, 4 → ~0.88.
      const confidence = 1 / (1 + Math.exp(-(s.attempts - 2)));
      // Last attempt wrong nudges risk up a touch (acute signal).
      const acute = s.lastWasCorrect ? 0 : 0.1;
      const raw = errorRate * (0.6 + 0.4 * recency) * confidence + acute;
      const riskScore = Math.max(0, Math.min(1, raw));
      return { ...s, riskScore };
    })
    .sort((a, b) => b.riskScore - a.riskScore);
}

// -------------------------------------------------------------
// Convenience: one-shot summary for a note (used by future widgets).
// -------------------------------------------------------------

export type WeaknessSummary = {
  totalAttempts: number;
  totalCorrect: number;
  accuracy: number;
  weakQuestions: QuestionStat[];
  predictions: ExamPrediction[];
};

export async function getWeaknessSummaryForNote(noteId: string): Promise<WeaknessSummary> {
  const attempts = await fetchAttempts({ noteId, limit: 1000 });
  const stats = aggregateByQuestion(attempts);
  const totalAttempts = attempts.length;
  const totalCorrect = attempts.reduce((n, a) => n + (a.is_correct ? 1 : 0), 0);
  return {
    totalAttempts,
    totalCorrect,
    accuracy: totalAttempts ? totalCorrect / totalAttempts : 0,
    weakQuestions: selectWeakQuestions(stats),
    predictions: predictExamRisk(stats),
  };
}
