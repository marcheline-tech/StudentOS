import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Flame, Loader2, Sparkles, Layers } from "lucide-react";
import { WidgetHeader } from "./WidgetHeader";

type DueRow = {
  study_set_id: string;
  card_key: string;
};

type SetRow = {
  id: string;
  note_id: string;
  payload: { cards?: { front: string; back: string }[] } | null;
  notes: { title: string } | null;
};

type DueSummary = {
  totalDue: number;
  newCards: number;
  setsCount: number;
  topSet: { noteId: string; noteTitle: string; due: number } | null;
};

export const DueTodayWidget = () => {
  const { user } = useAuth();
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<DueSummary>({
    totalDue: 0,
    newCards: 0,
    setsCount: 0,
    topSet: null,
  });

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      const nowIso = new Date().toISOString();

      const { data: setsData, error: setsErr } = await supabase
        .from("study_sets")
        .select("id, note_id, payload, notes ( title )")
        .eq("mode", "flashcards");

      if (setsErr) {
        console.error(setsErr);
        if (!cancelled) setLoading(false);
        return;
      }
      const sets = (setsData ?? []) as unknown as SetRow[];
      if (sets.length === 0) {
        if (!cancelled) {
          setSummary({ totalDue: 0, newCards: 0, setsCount: 0, topSet: null });
          setLoading(false);
        }
        return;
      }

      const { data: reviewsData, error: revErr } = await supabase
        .from("flashcard_reviews")
        .select("study_set_id, card_key")
        .lte("due_at", nowIso);

      if (revErr) {
        console.error(revErr);
        if (!cancelled) setLoading(false);
        return;
      }
      const reviews = (reviewsData ?? []) as DueRow[];

      const dueByReviewSet = new Map<string, number>();
      const reviewedKeysBySet = new Map<string, Set<string>>();

      const { data: allReviews } = await supabase
        .from("flashcard_reviews")
        .select("study_set_id, card_key");
      (allReviews ?? []).forEach((r) => {
        const set = reviewedKeysBySet.get(r.study_set_id) ?? new Set<string>();
        set.add(r.card_key);
        reviewedKeysBySet.set(r.study_set_id, set);
      });

      reviews.forEach((r) => {
        dueByReviewSet.set(r.study_set_id, (dueByReviewSet.get(r.study_set_id) ?? 0) + 1);
      });

      const norm = (s: string) =>
        s.trim().toLowerCase().replace(/\s+/g, " ");
      const cardKey = (front: string, back: string) =>
        `${norm(front)}::${norm(back)}`.slice(0, 256);

      let totalDue = 0;
      let newCards = 0;
      let topSet: DueSummary["topSet"] = null;
      let setsWithDue = 0;

      sets.forEach((s) => {
        const cards = s.payload?.cards ?? [];
        if (cards.length === 0) return;
        const reviewedKeys = reviewedKeysBySet.get(s.id) ?? new Set<string>();
        const newForSet = cards.filter(
          (c) => !reviewedKeys.has(cardKey(c.front, c.back)),
        ).length;
        const dueForSet = (dueByReviewSet.get(s.id) ?? 0) + newForSet;
        if (dueForSet > 0) {
          setsWithDue += 1;
          totalDue += dueForSet;
          newCards += newForSet;
          if (!topSet || dueForSet > topSet.due) {
            topSet = {
              noteId: s.note_id,
              noteTitle: s.notes?.title ?? t("widgets.due.untitled"),
              due: dueForSet,
            };
          }
        }
      });

      if (!cancelled) {
        setSummary({ totalDue, newCards, setsCount: setsWithDue, topSet });
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, t]);

  return (
    <div data-accent="peach" className="paper-cell p-5 h-full min-h-[260px] flex flex-col">
      <WidgetHeader
        icon={Flame}
        label={t("widgets.due.label")}
        right={
          !loading && summary.totalDue > 0 ? (
            <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
              {summary.setsCount} {summary.setsCount === 1 ? t("widgets.due.set") : t("widgets.due.sets")}
            </span>
          ) : undefined
        }
      />

      {loading ? (
        <div className="mt-4 flex-1 grid place-items-center">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : summary.totalDue === 0 ? (
        <div className="mt-4 flex-1 rounded-xl border border-dashed border-border grid place-items-center text-center px-4 py-6">
          <Sparkles className="h-4 w-4 text-muted-foreground mb-2" />
          <p className="text-sm text-muted-foreground max-w-xs">
            {t("widgets.due.empty")}
          </p>
        </div>
      ) : (
        <>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl font-semibold tracking-tight tabular-nums">{summary.totalDue}</span>
            <span className="text-sm text-muted-foreground">
              {summary.totalDue === 1 ? t("widgets.due.card") : t("widgets.due.cards")} {t("widgets.due.ready")}
            </span>
          </div>
          {summary.newCards > 0 && (
            <p className="mt-1 text-xs text-muted-foreground font-mono">
              {summary.newCards === 1
                ? t("widgets.due.includesNew", { count: summary.newCards })
                : t("widgets.due.includesNewPlural", { count: summary.newCards })}
            </p>
          )}

          {summary.topSet && (
            <div className="mt-4 rounded-xl border border-border bg-card/60 p-3 flex items-center gap-3">
              <div className="h-8 w-8 rounded-md bg-secondary text-foreground grid place-items-center shrink-0">
                <Layers className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground">{t("widgets.due.nextUp")}</div>
                <div className="text-sm font-medium truncate">{summary.topSet.noteTitle}</div>
              </div>
              <span className="text-xs text-muted-foreground shrink-0 tabular-nums font-mono">
                {t("widgets.due.due", { count: summary.topSet.due })}
              </span>
            </div>
          )}

          <div className="mt-auto pt-4">
            <Button asChild className="w-full rounded-full shadow-soft">
              <Link to={`/notes?note=${summary.topSet?.noteId}&review=1`}>
                <Flame className="h-4 w-4 mr-1.5" /> {t("widgets.due.startReview")}
              </Link>
            </Button>
          </div>
        </>
      )}
    </div>
  );
};
