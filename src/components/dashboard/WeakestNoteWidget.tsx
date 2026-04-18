// "Weakest note" — surfaces the note where the user struggles most across all
// subjects, using rollupByNote() over their full MCQ attempt history.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { TrendingDown, Loader2, Sparkles, ArrowRight } from "lucide-react";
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
    <div className="glass rounded-2xl p-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-medium">
          <TrendingDown className="h-4 w-4 text-destructive" /> Weakest note
        </div>
        {weakest && (
          <span className="text-xs text-muted-foreground tabular-nums">
            {Math.round(weakest.accuracy * 100)}% accuracy
          </span>
        )}
      </div>

      {loading ? (
        <div className="mt-6 grid place-items-center py-6">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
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
              <span className={`text-[10px] uppercase tracking-wide font-medium px-1.5 py-0.5 rounded-md border inline-flex items-center gap-1 ${subjectChip(weakest.note.subject.color)}`}>
                <span aria-hidden>{weakest.note.subject.emoji}</span>
                {weakest.note.subject.name}
              </span>
            )}
            <p className="mt-2 text-base font-medium leading-snug truncate" title={weakest.note.title}>
              {weakest.note.title}
            </p>
          </div>

          {/* Accuracy bar — red→amber→green via raw width on a destructive base. */}
          <div className="mt-3 h-2 w-full rounded-full bg-secondary overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-destructive to-amber-500 transition-[width] duration-500"
              style={{ width: `${Math.max(6, Math.round(weakest.accuracy * 100))}%` }}
              aria-label={`${Math.round(weakest.accuracy * 100)}% accuracy`}
            />
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <Stat label="Attempts" value={weakest.attempts.toString()} />
            <Stat label="Correct" value={weakest.correct.toString()} />
            <Stat
              label="Weak Qs"
              value={weakest.weakQuestionCount.toString()}
              tone={weakest.weakQuestionCount > 0 ? "destructive" : "muted"}
            />
          </div>

          <Link
            to={`/notes?note=${weakest.note.id}`}
            className="mt-4 inline-flex items-center justify-center gap-1.5 w-full h-10 rounded-full bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition shadow-soft"
          >
            Drill this note <ArrowRight className="h-4 w-4" />
          </Link>
        </>
      )}
    </div>
  );
};

const Stat = ({ label, value, tone }: { label: string; value: string; tone?: "destructive" | "muted" }) => (
  <div className="rounded-lg border border-border bg-card/60 py-2">
    <div className={`text-base font-semibold tabular-nums ${tone === "destructive" ? "text-destructive" : ""}`}>
      {value}
    </div>
    <div className="text-[10px] uppercase tracking-wide text-muted-foreground mt-0.5">{label}</div>
  </div>
);

const EmptyState = ({ text }: { text: string }) => (
  <div className="mt-4 rounded-xl border border-dashed border-border py-8 grid place-items-center text-center">
    <Sparkles className="h-4 w-4 text-primary mb-2" />
    <p className="text-sm text-muted-foreground max-w-xs px-4">{text}</p>
  </div>
);
