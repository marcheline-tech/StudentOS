// Predicted exam generator.
//
// Picks the N highest-risk MCQs across ALL the user's notes and saves them as
// a new study_sets row (mode='mcq') so they can be retaken in the existing
// MCQQuiz UI. Risk comes from src/lib/weakness.ts (see predictExamRisk).
//
// Strategy:
//   1) Pull every attempt for the user (RLS-scoped by Supabase).
//   2) Aggregate per-question stats and rank by risk.
//   3) For each high-risk question, look up the full MCQ payload from its
//      most-recent study_set so we recover options + correctIndex + explanation
//      (mcq_attempts only stores the question text + indices).
//   4) Take the first N that we can fully reconstruct.
//   5) Save as a fresh study_sets row tagged in payload.meta as a "predicted_exam"
//      so the UI can label it. note_id is required by the schema, so we attach
//      it to the note that contributed the most weak questions.

import { supabase } from "@/integrations/supabase/client";
import {
  fetchAttempts,
  aggregateByQuestion,
  predictExamRisk,
  hashQuestion,
  type ExamPrediction,
} from "@/lib/weakness";
import { consumeTrialIfActive } from "@/lib/trial";

export type PredictedExamMCQ = {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
};

export type PredictedExamResult = {
  studySetId: string;
  noteId: string;
  questions: PredictedExamMCQ[];
  /** Risk scores aligned 1:1 with `questions`, useful for display. */
  risks: number[];
  /** Predictions we couldn't reconstruct (source study_set deleted, etc.). */
  skipped: number;
};

type RawMCQ = {
  question?: string;
  options?: string[];
  correctIndex?: number;
  explanation?: string;
};

/**
 * Walk study_sets in newest-first order and, for each unique question_hash we
 * still need, return the first MCQ payload that matches. Returns a Map keyed
 * by hash so callers can preserve their own ordering.
 */
export async function fetchMCQsByHash(neededHashes: Set<string>): Promise<Map<string, PredictedExamMCQ & { noteId: string }>> {
  const out = new Map<string, PredictedExamMCQ & { noteId: string }>();
  if (neededHashes.size === 0) return out;

  // RLS scopes to the current user. We page through MCQ sets newest-first
  // until we've satisfied every needed hash or we run out of rows.
  const PAGE = 50;
  let from = 0;
  while (out.size < neededHashes.size) {
    const { data, error } = await supabase
      .from("study_sets")
      .select("id, note_id, payload, created_at")
      .eq("mode", "mcq")
      .order("created_at", { ascending: false })
      .range(from, from + PAGE - 1);
    if (error) { console.error("fetchMCQsByHash failed", error); break; }
    if (!data || data.length === 0) break;

    for (const row of data) {
      const payload = row.payload as { questions?: RawMCQ[] } | null;
      const qs = payload?.questions ?? [];
      for (const q of qs) {
        if (
          typeof q?.question !== "string" ||
          !Array.isArray(q.options) ||
          typeof q.correctIndex !== "number"
        ) continue;
        const h = hashQuestion(q.question, q.options, q.correctIndex);
        if (!neededHashes.has(h) || out.has(h)) continue;
        out.set(h, {
          question: q.question,
          options: q.options,
          correctIndex: q.correctIndex,
          explanation: q.explanation ?? "",
          noteId: row.note_id,
        });
        if (out.size === neededHashes.size) return out;
      }
    }

    if (data.length < PAGE) break;
    from += PAGE;
  }
  return out;
}

/**
 * Build a predicted-exam study set of the user's top-risk questions and save it.
 * Returns null when there isn't enough data yet (no attempts or no recoverable
 * source MCQs).
 */
export async function generatePredictedExam(count = 10): Promise<PredictedExamResult | null> {
  const { data: auth } = await supabase.auth.getUser();
  const userId = auth.user?.id;
  if (!userId) return null;

  const attempts = await fetchAttempts({ limit: 5000 });
  if (attempts.length === 0) return null;

  const stats = aggregateByQuestion(attempts);
  const ranked: ExamPrediction[] = predictExamRisk(stats);
  if (ranked.length === 0) return null;

  // Take a buffer of candidates so we still hit `count` after dropping any
  // hashes whose source MCQ payload we can no longer find.
  const candidates = ranked.slice(0, count * 3);
  const lookup = await fetchMCQsByHash(new Set(candidates.map((r) => r.questionHash)));

  const picked: { mcq: PredictedExamMCQ; risk: number; noteId: string }[] = [];
  let skipped = 0;
  for (const r of candidates) {
    const found = lookup.get(r.questionHash);
    if (!found) { skipped += 1; continue; }
    const { noteId: srcNoteId, ...mcq } = found;
    picked.push({ mcq, risk: r.riskScore, noteId: srcNoteId });
    if (picked.length >= count) break;
  }
  if (picked.length === 0) return null;

  // Tag the saved set onto whichever note contributed the most picks, so the
  // existing /notes UI can list it under that note's study sets.
  const noteCounts = new Map<string, number>();
  for (const p of picked) noteCounts.set(p.noteId, (noteCounts.get(p.noteId) ?? 0) + 1);
  const anchorNoteId = [...noteCounts.entries()].sort((a, b) => b[1] - a[1])[0][0];

  const payload = {
    questions: picked.map((p) => p.mcq),
    meta: {
      kind: "predicted_exam" as const,
      generated_at: new Date().toISOString(),
      avg_risk: picked.reduce((n, p) => n + p.risk, 0) / picked.length,
      source_note_ids: [...noteCounts.keys()],
    },
  };

  const { data: inserted, error } = await supabase
    .from("study_sets")
    .insert({
      user_id: userId,
      note_id: anchorNoteId,
      mode: "mcq",
      payload,
    })
    .select("id, note_id")
    .single();
  if (error || !inserted) {
    console.error("generatePredictedExam save failed", error);
    return null;
  }

  // Premium-gated success → end the one-time trial right now (no-op for paid users).
  void consumeTrialIfActive("generate-predicted-exam");

  return {
    studySetId: inserted.id,
    noteId: inserted.note_id,
    questions: payload.questions,
    risks: picked.map((p) => p.risk),
    skipped,
  };
}
