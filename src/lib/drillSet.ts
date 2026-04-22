// "Drill these" — build a focused MCQ study set from an explicit list of
// question hashes (typically the Weak spots top-N for a single note).
//
// Reuses fetchMCQsByHash() from predictedExam.ts to recover full MCQ payloads
// (options + correctIndex + explanation) from prior study_sets, since
// mcq_attempts only stores question text.
//
// The new study set is anchored to `noteId` and tagged in payload.meta as
// kind="drill" so the UI can label it distinctly from a predicted exam.

import { supabase } from "@/integrations/supabase/client";
import { fetchMCQsByHash, type PredictedExamMCQ } from "@/lib/predictedExam";
import { consumeTrialIfActive } from "@/lib/trial";

export type DrillSetResult = {
  studySetId: string;
  noteId: string;
  questions: PredictedExamMCQ[];
  /** Hashes we couldn't reconstruct (source set deleted, etc.). */
  skipped: number;
};

/**
 * Generate a drill study_set for the given note from a list of question
 * hashes (preserving the input order — caller decides ranking).
 * Returns null when no source MCQs can be reconstructed.
 */
export async function generateDrillSet(
  noteId: string,
  questionHashes: string[],
): Promise<DrillSetResult | null> {
  if (!noteId || questionHashes.length === 0) return null;

  const { data: auth } = await supabase.auth.getUser();
  const userId = auth.user?.id;
  if (!userId) return null;

  const lookup = await fetchMCQsByHash(new Set(questionHashes));

  // Preserve caller's order; drop hashes we couldn't recover.
  const picked: PredictedExamMCQ[] = [];
  let skipped = 0;
  for (const h of questionHashes) {
    const found = lookup.get(h);
    if (!found) { skipped += 1; continue; }
    // Strip noteId metadata — every question is anchored to the same note here.
    const { noteId: _src, ...mcq } = found;
    picked.push(mcq);
  }
  if (picked.length === 0) return null;

  const payload = {
    questions: picked,
    meta: {
      kind: "drill" as const,
      generated_at: new Date().toISOString(),
      source_hashes: questionHashes,
    },
  };

  const { data: inserted, error } = await supabase
    .from("study_sets")
    .insert({
      user_id: userId,
      note_id: noteId,
      mode: "mcq",
      payload,
    })
    .select("id, note_id")
    .single();
  if (error || !inserted) {
    console.error("generateDrillSet save failed", error);
    return null;
  }

  // Premium-gated success → end the one-time trial right now (no-op for paid users).
  void consumeTrialIfActive("generate-drill-set");

  return {
    studySetId: inserted.id,
    noteId: inserted.note_id,
    questions: picked,
    skipped,
  };
}
