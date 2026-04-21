// "Weakest note" — surfaces the note where the user struggles most across all
// subjects, using rollupByNote() over their full MCQ attempt history.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { TrendingDown, Sparkles, ArrowRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { subjectChip } from "@/lib/subjects";
import {
  aggregateByQuestion,
  fetchAttempts,
  rollupByNote,
  MIN_ATTEMPTS_FOR_SIGNAL,
  type NoteWeakness,
} from "@/lib/weakness";
import { track } from "@/lib/analytics";
import { WidgetHeader } from "./WidgetHeader";

type NoteMeta = {
  id: string;
  title: string;
  subject: { name: string; emoji: string; color: string } | null;
};

type Weakest = NoteWeakness & { note: NoteMeta };

export const WeakestNoteWidget = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [weakest, setWeakest] = useState<Weakest | null>(null);
  const [hasAnyAttempts, setHasAnyAttempts] = useState(false);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      // Pull a generous window of recent attempts so the rollup is meaningful
      // without paginating. 1k easily covers months of normal use.
      const attempts = await fetchAttempts({ limit: 1000 });
      if (cancelled) return;

      if (attempts.length === 0) {
        setHasAnyAttempts(false);
        setLoading(false);
        return;
      }
      setHasAnyAttempts(true);

      const stats = aggregateByQuestion(attempts);
      const rollup = rollupByNote(stats);
      // Only consider notes with enough signal — one attempt isn't a trend.
      const candidates = rollup.filter((r) => r.attempts >= MIN_ATTEMPTS_FOR_SIGNAL);
      const top = candidates[0] ?? rollup[0];
      if (!top) {
        setWeakest(null);
        setLoading(false);
        return;
      }

      // Hydrate the note's title + subject for display.
      const { data: noteData } = await supabase
        .from("notes")
        .select("id, title, subjects(name, emoji, color)")
        .eq("id", top.noteId)
        .maybeSingle();

      if (cancelled) return;

      if (!noteData) {
        // Note was deleted — skip.
        setWeakest(null);
      } else {
        setWeakest({
          ...top,
          note: {
            id: noteData.id,
            title: noteData.title,
            subject: (noteData.subjects as NoteMeta["subject"]) ?? null,
          },
        });
      }
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [user]);

  return (
    <div data-accent="lavender" className="paper-cell p-5 h-full min-h-[260px] flex flex-col">
      <WidgetHeader
        icon={TrendingDown}
        label="Weakest note"
        right={
          weakest ? (
            <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground tabular-nums">
              {Math.round(weakest.accuracy * 100)}% accuracy
            </span>
          ) : undefined
        }
      />

      {loading ? (
        <WeakestNoteSkeleton />
      ) : !hasAnyAttempts ? (
        <EmptyState
          text="Take a few MCQ quizzes and we'll show the note that's tripping you up most."
        />
      ) : !weakest ? (
        <EmptyState text="Not enough attempts yet to spot a weakest note." />
      ) : (
        <>
          <div className="mt-4">
            {weakest.note.subject && (
              <span className={`text-[10px] uppercase tracking-[0.14em] font-mono font-medium px-1.5 py-0.5 rounded-md border inline-flex items-center gap-1 ${subjectChip(weakest.note.subject.color)}`}>
                <span aria-hidden>{weakest.note.subject.emoji}</span>
                {weakest.note.subject.name}
              </span>
            )}
            <p className="mt-2 text-base font-medium leading-snug truncate" title={weakest.note.title}>
              {weakest.note.title}
            </p>
          </div>

          {/* Monochrome accuracy bar */}
          <div className="mt-3 h-2 w-full rounded-full bg-secondary overflow-hidden">
            <div
              className="h-full bg-foreground transition-[width] duration-500"
              style={{ width: `${Math.max(6, Math.round(weakest.accuracy * 100))}%` }}
              aria-label={`${Math.round(weakest.accuracy * 100)}% accuracy`}
            />
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <Stat label="Attempts" value={weakest.attempts.toString()} />
            <Stat label="Correct" value={weakest.correct.toString()} />
            <Stat label="Weak Qs" value={weakest.weakQuestionCount.toString()} />
          </div>

          <div className="mt-auto pt-4">
            <Link
              to={`/notes?note=${weakest.note.id}`}
              onClick={() =>
                track("dashboard.weakest_note.drill_clicked", {
                  note_id: weakest.note.id,
                  subject: weakest.note.subject?.name ?? null,
                  accuracy: Math.round(weakest.accuracy * 100),
                  attempts: weakest.attempts,
                  weak_questions: weakest.weakQuestionCount,
                })
              }
              className="focus-ring flex items-center justify-center gap-1.5 w-full h-10 rounded-full bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition shadow-soft"
            >
              Drill this note <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </>
      )}
    </div>
  );
};

const Stat = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-lg border border-border bg-card/60 py-2">
    <div className="text-base font-semibold tabular-nums">{value}</div>
    <div className="text-[10px] uppercase tracking-[0.14em] font-mono text-muted-foreground mt-0.5">{label}</div>
  </div>
);

const EmptyState = ({ text }: { text: string }) => (
  <div className="mt-4 flex-1 rounded-xl border border-dashed border-border grid place-items-center text-center px-4 py-6">
    <Sparkles className="h-4 w-4 text-muted-foreground mb-2" />
    <p className="text-sm text-muted-foreground max-w-xs">{text}</p>
  </div>
);

const WeakestNoteSkeleton = () => (
  <div className="mt-4 flex-1 flex flex-col" aria-hidden>
    <Skeleton className="h-4 w-24 rounded-md" />
    <Skeleton className="mt-2 h-5 w-3/4 rounded-md" />
    <Skeleton className="mt-3 h-2 w-full rounded-full" />
    <div className="mt-3 grid grid-cols-3 gap-2">
      <Skeleton className="h-12 rounded-lg" />
      <Skeleton className="h-12 rounded-lg" />
      <Skeleton className="h-12 rounded-lg" />
    </div>
    <Skeleton className="mt-auto h-10 w-full rounded-full" />
  </div>
);
