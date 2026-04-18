import { useEffect, useState } from "react";
import { AlertTriangle, Loader2, Target, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { getWeaknessSummaryForNote, type ExamPrediction } from "@/lib/weakness";
import { generateDrillSet } from "@/lib/drillSet";

/**
 * "Weak spots" panel — shown inside NoteViewer.
 * Surfaces the top 5 predicted-risk questions for this note so the user
 * knows exactly what to drill before an exam, and lets them spin up a focused
 * MCQ study set ("Drill these") from just those questions.
 */
export const WeakSpots = ({ noteId }: { noteId: string }) => {
  const [loading, setLoading] = useState(true);
  const [predictions, setPredictions] = useState<ExamPrediction[]>([]);
  const [totalAttempts, setTotalAttempts] = useState(0);
  const [drilling, setDrilling] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getWeaknessSummaryForNote(noteId)
      .then((s) => {
        if (cancelled) return;
        setPredictions(s.predictions.slice(0, 5));
        setTotalAttempts(s.totalAttempts);
      })
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [noteId]);

  const drillThese = async () => {
    if (drilling || predictions.length === 0) return;
    setDrilling(true);
    try {
      const result = await generateDrillSet(
        noteId,
        predictions.map((p) => p.questionHash),
      );
      if (!result) {
        toast.error("Couldn't rebuild these questions — the source quiz may have been deleted.");
        return;
      }
      const skippedNote =
        result.skipped > 0 ? ` (${result.skipped} couldn't be rebuilt)` : "";
      toast.success(`Drill set ready · ${result.questions.length} question${result.questions.length === 1 ? "" : "s"}${skippedNote}`);
      // StudySet auto-selects the newest MCQ set for the note, so a soft reload
      // surfaces the drill set in the existing MCQ tab.
      // Use a short delay so the user sees the toast before the page swaps.
      setTimeout(() => window.location.reload(), 450);
    } catch (e) {
      console.error(e);
      toast.error("Couldn't build the drill set.");
    } finally {
      setDrilling(false);
    }
  };

  if (loading) {
    return (
      <div className="mt-8 rounded-xl border border-border bg-secondary/30 p-5 flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Analyzing your attempts…
      </div>
    );
  }

  if (totalAttempts === 0 || predictions.length === 0) {
    return (
      <div className="mt-8 rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
        <Target className="h-5 w-5 mx-auto mb-2 opacity-60" />
        Take an MCQ quiz on this note to start tracking weak spots.
      </div>
    );
  }

  return (
    <div className="mt-8 rounded-xl border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-amber-600 dark:text-amber-500">
            <AlertTriangle className="h-3.5 w-3.5" /> Weak spots — top {predictions.length}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Predicted highest-risk questions based on your accuracy and recency.
          </p>
        </div>
        <Button
          onClick={drillThese}
          disabled={drilling}
          size="sm"
          className="rounded-full shadow-soft shrink-0"
        >
          {drilling ? (
            <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
          ) : (
            <Zap className="h-3.5 w-3.5 mr-1.5" />
          )}
          {drilling ? "Building…" : "Drill these"}
        </Button>
      </div>

      <ul className="mt-4 space-y-3">
        {predictions.map((p) => (
          <li key={p.questionHash} className="rounded-lg bg-secondary/40 border border-border p-3">
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm text-foreground/90 line-clamp-2 flex-1">{p.questionText}</p>
              <RiskBadge risk={p.riskScore} />
            </div>
            <div className="mt-2 flex items-center gap-3 text-[11px] text-muted-foreground">
              <span>{Math.round(p.accuracy * 100)}% accuracy</span>
              <span>·</span>
              <span>{p.attempts} {p.attempts === 1 ? "attempt" : "attempts"}</span>
              <span>·</span>
              <span>last seen {formatRelative(p.lastAttemptedAt)}</span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
};

const RiskBadge = ({ risk }: { risk: number }) => {
  const pct = Math.round(risk * 100);
  const tone =
    risk >= 0.66 ? "bg-destructive/15 text-destructive" :
    risk >= 0.33 ? "bg-amber-500/15 text-amber-600 dark:text-amber-500" :
    "bg-primary/10 text-primary";
  return (
    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${tone}`}>
      {pct}% risk
    </span>
  );
};

function formatRelative(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}
