// Shared helpers for the `subjects` table — color tokens (HSL via Tailwind utility
// classes) and a tiny fetcher used by Tasks/Notes pickers.
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type Subject = Database["public"]["Tables"]["subjects"]["Row"];

/** Named palette → semantic Tailwind utilities. Keeps everything inside the
 *  design system so light/dark modes stay legible. */
export const SUBJECT_PALETTE = [
  "indigo", "violet", "sky", "teal", "emerald",
  "amber", "rose", "pink", "slate",
] as const;
export type SubjectColor = (typeof SUBJECT_PALETTE)[number];

type Tone = { dot: string; chip: string; ring: string };

const TONES: Record<SubjectColor, Tone> = {
  indigo:  { dot: "bg-indigo-500",  chip: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/30",   ring: "ring-indigo-500/40" },
  violet:  { dot: "bg-violet-500",  chip: "bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/30",   ring: "ring-violet-500/40" },
  sky:     { dot: "bg-sky-500",     chip: "bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/30",               ring: "ring-sky-500/40" },
  teal:    { dot: "bg-teal-500",    chip: "bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/30",           ring: "ring-teal-500/40" },
  emerald: { dot: "bg-emerald-500", chip: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30", ring: "ring-emerald-500/40" },
  amber:   { dot: "bg-amber-500",   chip: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30",       ring: "ring-amber-500/40" },
  rose:    { dot: "bg-rose-500",    chip: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30",           ring: "ring-rose-500/40" },
  pink:    { dot: "bg-pink-500",    chip: "bg-pink-500/10 text-pink-600 dark:text-pink-400 border-pink-500/30",           ring: "ring-pink-500/40" },
  slate:   { dot: "bg-slate-500",   chip: "bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/30",       ring: "ring-slate-500/40" },
};

const FALLBACK: Tone = TONES.indigo;

const isKnown = (c: string | null | undefined): c is SubjectColor =>
  !!c && (SUBJECT_PALETTE as readonly string[]).includes(c);

/** Resolve a color token (DB string) → Tailwind utility classes. */
export const subjectTone = (color: string | null | undefined): Tone =>
  isKnown(color) ? TONES[color] : FALLBACK;

/** Convenience accessors for the most common cases. */
export const subjectDot  = (c: string | null | undefined) => subjectTone(c).dot;
export const subjectChip = (c: string | null | undefined) => subjectTone(c).chip;

/** Fetch the current user's subjects, ordered by name. */
export async function fetchSubjects(): Promise<Subject[]> {
  const { data, error } = await supabase
    .from("subjects")
    .select("*")
    .order("name", { ascending: true });
  if (error) {
    console.error("fetchSubjects", error);
    return [];
  }
  return (data ?? []) as Subject[];
}
