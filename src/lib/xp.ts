// XP awarding helper. Writes to public.xp_events; total XP and level are
// derived elsewhere (e.g., dashboard widget) by summing deltas.
//
// Use small, named reasons so we can analyze later (e.g., "task_complete",
// "mcq_correct", "solver_solve"). Negative deltas are allowed for corrections
// (e.g., un-completing a task), but we don't currently expose that.

import { supabase } from "@/integrations/supabase/client";

export type XpReason =
  | "task_complete"
  | "mcq_correct"
  | "mcq_submit"
  | "flashcard_good"
  | "flashcard_easy"
  | "solver_solve"
  | "streak_daily"
  | "note_create";

export async function awardXp(
  reason: XpReason,
  delta: number,
  ref?: { table?: string; id?: string },
): Promise<void> {
  if (!Number.isFinite(delta) || delta <= 0) return;
  try {
    const { error } = await (supabase.rpc as unknown as (
      fn: string,
      args: Record<string, unknown>,
    ) => Promise<{ error: unknown }>)("award_xp", {
      _reason: reason,
      _delta: Math.trunc(delta),
      _ref_table: ref?.table ?? null,
      _ref_id: ref?.id ?? null,
    });
    if (error) console.error("awardXp rpc failed", error);
  } catch (e) {
    console.error("awardXp threw", e);
  }
}

/** Sum of all XP for the current user. Returns 0 on error or signed-out. */
export async function fetchTotalXp(): Promise<number> {
  const { data, error } = await supabase.from("xp_events").select("delta");
  if (error || !data) return 0;
  return data.reduce((n, r) => n + (r.delta ?? 0), 0);
}

/** Level curve: level = floor(sqrt(xp / 50)). XP for next level returned too. */
export function levelFromXp(xp: number) {
  const level = Math.floor(Math.sqrt(Math.max(0, xp) / 50));
  const nextLevelXp = (level + 1) * (level + 1) * 50;
  const prevLevelXp = level * level * 50;
  const into = xp - prevLevelXp;
  const span = nextLevelXp - prevLevelXp;
  return { level, nextLevelXp, prevLevelXp, into, span, progress: span ? into / span : 0 };
}
