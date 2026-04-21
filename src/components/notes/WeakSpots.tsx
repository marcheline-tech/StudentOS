import { useEffect, useState } from "react";
import { AlertTriangle, Loader2, Target, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { getWeaknessSummaryForNote, type ExamPrediction } from "@/lib/weakness";
import { generateDrillSet } from "@/lib/drillSet";
import { useTranslation } from "react-i18next";

export const WeakSpots = ({ noteId }: { noteId: string }) => {
  const { t } = useTranslation();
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
        toast.error(t("pages.notes.weakSpots.couldntRebuild"));
        return;
      }
      const count = result.questions.length;
      const msg = result.skipped > 0
        ? t("pages.notes.weakSpots.drillReadySkipped", { count, skipped: result.skipped })
        : t("pages.notes.weakSpots.drillReady", { count });
      toast.success(msg);
      setTimeout(() => window.location.reload(), 450);
    } catch (e) {
      console.error(e);
      toast.error(t("pages.notes.weakSpots.couldntBuild"));
    } finally {
      setDrilling(false);
    }
  };

  if (loading) {
    return (
      <div className="mt-8 rounded-xl border border-border bg-secondary/30 p-5 flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> {t("pages.notes.weakSpots.analyzing")}
      </div>
    );
  }

  if (totalAttempts === 0 || predictions.length === 0) {
    return (
      <div className="mt-8 rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
        <Target className="h-5 w-5 mx-auto mb-2 opacity-60" />
        {t("pages.notes.weakSpots.takeQuizFirst")}
      </div>
    );
  }

  return (
    <div className="mt-8 rounded-xl border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-amber-600 dark:text-amber-500">
            <AlertTriangle className="h-3.5 w-3.5" /> {t("pages.notes.weakSpots.header", { count: predictions.length })}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("pages.notes.weakSpots.subtitle")}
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
          {drilling ? t("pages.notes.weakSpots.building") : t("pages.notes.weakSpots.drillThese")}
        </Button>
      </div>

      <ul className="mt-4 space-y-3">
        {predictions.map((p) => (
          <li key={p.questionHash} className="rounded-lg bg-secondary/40 border border-border p-3">
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm text-foreground/90 line-clamp-2 flex-1">{p.questionText}</p>
              <RiskBadge risk={p.riskScore} t={t} />
            </div>
            <div className="mt-2 flex items-center gap-3 text-[11px] text-muted-foreground">
              <span>{t("pages.notes.weakSpots.accuracy", { percent: Math.round(p.accuracy * 100) })}</span>
              <span>·</span>
              <span>{t("pages.notes.weakSpots.attempts", { count: p.attempts })}</span>
              <span>·</span>
              <span>{t("pages.notes.weakSpots.lastSeen", { when: formatRelative(p.lastAttemptedAt, t) })}</span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
};

const RiskBadge = ({ risk, t }: { risk: number; t: (k: string, opts?: Record<string, unknown>) => string }) => {
  const pct = Math.round(risk * 100);
  const tone =
    risk >= 0.66 ? "bg-destructive/15 text-destructive" :
    risk >= 0.33 ? "bg-amber-500/15 text-amber-600 dark:text-amber-500" :
    "bg-primary/10 text-primary";
  return (
    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${tone}`}>
      {t("pages.notes.weakSpots.risk", { percent: pct })}
    </span>
  );
};

function formatRelative(iso: string, t: (k: string, opts?: Record<string, unknown>) => string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return t("pages.notes.weakSpots.justNow");
  if (mins < 60) return t("pages.notes.weakSpots.minAgo", { n: mins });
  const hours = Math.floor(mins / 60);
  if (hours < 24) return t("pages.notes.weakSpots.hAgo", { n: hours });
  const days = Math.floor(hours / 24);
  if (days < 7) return t("pages.notes.weakSpots.dAgo", { n: days });
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return t("pages.notes.weakSpots.wAgo", { n: weeks });
  const months = Math.floor(days / 30);
  return t("pages.notes.weakSpots.moAgo", { n: months });
}
