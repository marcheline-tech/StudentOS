import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { CalendarDays, Flame, ListTodo, Sparkles, Target, X } from "lucide-react";

const DISMISS_KEY = "studentos:today-summary-dismissed";
const todayKey = () => new Date().toISOString().slice(0, 10);

type Summary = {
  planPct: number | null;
  planTitle: string | null;
  todaySessions: number;
  openTasks: number;
  overdueTasks: number;
  nextEvent: { title: string; startsAt: string } | null;
  dueCards: number;
  topDueNoteId: string | null;
};

const EMPTY: Summary = {
  planPct: null,
  planTitle: null,
  todaySessions: 0,
  openTasks: 0,
  overdueTasks: 0,
  nextEvent: null,
  dueCards: 0,
  topDueNoteId: null,
};

const formatEventTime = (iso: string) => {
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const isTomorrow = d.toDateString() === tomorrow.toDateString();
  const time = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (sameDay) return `Today · ${time}`;
  if (isTomorrow) return `Tomorrow · ${time}`;
  return d.toLocaleDateString([], { month: "short", day: "numeric" }) + ` · ${time}`;
};

export const TodaySummaryBanner = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<Summary>(EMPTY);
  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      return localStorage.getItem(DISMISS_KEY) === todayKey();
    } catch {
      return false;
    }
  });

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, todayKey());
    } catch {
      /* ignore */
    }
    setDismissed(true);
  };

  useEffect(() => {
    if (!user || dismissed) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      const todayIso = new Date().toISOString().slice(0, 10);
      const nowIso = new Date().toISOString();

      const [planRes, tasksRes, overdueRes, eventRes, dueReviewsRes, allReviewsRes, setsRes] = await Promise.all([
        supabase
          .from("study_plans")
          .select("id, title, completion_pct")
          .eq("status", "active")
          .order("updated_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from("tasks")
          .select("id", { count: "exact", head: true })
          .neq("status", "done"),
        supabase
          .from("tasks")
          .select("id", { count: "exact", head: true })
          .neq("status", "done")
          .lt("due_at", nowIso),
        supabase
          .from("calendar_events")
          .select("title, starts_at")
          .gte("starts_at", nowIso)
          .order("starts_at", { ascending: true })
          .limit(1)
          .maybeSingle(),
        supabase
          .from("flashcard_reviews")
          .select("study_set_id")
          .lte("due_at", nowIso),
        supabase.from("flashcard_reviews").select("study_set_id, card_key"),
        supabase
          .from("study_sets")
          .select("id, note_id, payload")
          .eq("mode", "flashcards"),
      ]);

      let todaySessions = 0;
      if (planRes.data?.id) {
        const { data: dayRow } = await supabase
          .from("study_plan_days")
          .select("id")
          .eq("plan_id", planRes.data.id)
          .eq("day_date", todayIso)
          .maybeSingle();
        if (dayRow?.id) {
          const { count } = await supabase
            .from("study_plan_sessions")
            .select("id", { count: "exact", head: true })
            .eq("day_id", dayRow.id)
            .eq("completed", false)
            .eq("skipped", false);
          todaySessions = count ?? 0;
        }
      }

      // Compute due flashcards: due-from-reviews + new (cards never reviewed)
      const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
      const ck = (front: string, back: string) =>
        `${norm(front)}::${norm(back)}`.slice(0, 256);
      const dueByReviewSet = new Map<string, number>();
      (dueReviewsRes.data ?? []).forEach((r) => {
        dueByReviewSet.set(r.study_set_id, (dueByReviewSet.get(r.study_set_id) ?? 0) + 1);
      });
      const reviewedKeysBySet = new Map<string, Set<string>>();
      (allReviewsRes.data ?? []).forEach((r) => {
        const set = reviewedKeysBySet.get(r.study_set_id) ?? new Set<string>();
        set.add(r.card_key);
        reviewedKeysBySet.set(r.study_set_id, set);
      });
      type SetRow = { id: string; note_id: string; payload: { cards?: { front: string; back: string }[] } | null };
      let dueCards = 0;
      let topDueSet: { noteId: string; due: number } | null = null;
      ((setsRes.data ?? []) as SetRow[]).forEach((s) => {
        const cards = s.payload?.cards ?? [];
        if (cards.length === 0) return;
        const reviewedKeys = reviewedKeysBySet.get(s.id) ?? new Set<string>();
        const newForSet = cards.filter((c) => !reviewedKeys.has(ck(c.front, c.back))).length;
        const dueForSet = (dueByReviewSet.get(s.id) ?? 0) + newForSet;
        if (dueForSet > 0) {
          dueCards += dueForSet;
          if (!topDueSet || dueForSet > topDueSet.due) {
            topDueSet = { noteId: s.note_id, due: dueForSet };
          }
        }
      });

      if (cancelled) return;
      setSummary({
        planPct: planRes.data ? Math.round(planRes.data.completion_pct ?? 0) : null,
        planTitle: planRes.data?.title ?? null,
        todaySessions,
        openTasks: tasksRes.count ?? 0,
        overdueTasks: overdueRes.count ?? 0,
        nextEvent: eventRes.data
          ? { title: eventRes.data.title, startsAt: eventRes.data.starts_at }
          : null,
        dueCards,
        topDueNoteId: topDueSet?.noteId ?? null,
      });
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [user, dismissed]);

  if (dismissed) return null;

  if (loading) {
    return (
      <div className="paper-cell rounded-[var(--radius)] border border-border/70 p-4 min-h-[88px] animate-pulse" />
    );
  }

  return (
    <div className="paper-cell rounded-[var(--radius)] border border-border/70 p-4 sm:p-5 relative">
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss today summary"
        className="absolute top-2 right-2 h-7 w-7 grid place-items-center rounded-md text-muted-foreground/70 hover:text-foreground hover:bg-muted/60 transition-colors"
      >
        <X className="h-3.5 w-3.5" />
      </button>
      <div className="flex items-center gap-2 mb-3">
        <Sparkles className="h-3.5 w-3.5 text-primary" />
        <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
          Today at a glance
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Plan progress */}
        <Link
          to="/study-plan"
          className="group flex items-center gap-3 rounded-xl border border-border/60 bg-background p-3 hover:bg-card/60 transition-colors"
        >
          <div className="h-9 w-9 rounded-lg bg-primary-soft text-primary grid place-items-center shrink-0">
            <Target className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
              Plan progress
            </div>
            {summary.planPct === null ? (
              <div className="text-sm font-medium truncate">No active plan</div>
            ) : (
              <div className="flex items-baseline gap-1.5">
                <span className="text-lg font-semibold tabular-nums">{summary.planPct}%</span>
                <span className="text-xs text-muted-foreground truncate">
                  {summary.todaySessions > 0
                    ? `${summary.todaySessions} session${summary.todaySessions === 1 ? "" : "s"} today`
                    : "Nothing scheduled today"}
                </span>
              </div>
            )}
          </div>
        </Link>

        {/* Open tasks */}
        <Link
          to="/tasks"
          className="group flex items-center gap-3 rounded-xl border border-border/60 bg-background p-3 hover:bg-card/60 transition-colors"
        >
          <div className="h-9 w-9 rounded-lg bg-primary-soft text-primary grid place-items-center shrink-0">
            <ListTodo className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
              Open tasks
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-lg font-semibold tabular-nums">{summary.openTasks}</span>
              {summary.overdueTasks > 0 ? (
                <span className="text-xs text-destructive font-medium">
                  {summary.overdueTasks} overdue
                </span>
              ) : (
                <span className="text-xs text-muted-foreground">
                  {summary.openTasks === 0 ? "All clear" : "to do"}
                </span>
              )}
            </div>
          </div>
        </Link>

        {/* Next event */}
        <Link
          to="/calendar"
          className="group flex items-center gap-3 rounded-xl border border-border/60 bg-background p-3 hover:bg-card/60 transition-colors"
        >
          <div className="h-9 w-9 rounded-lg bg-primary-soft text-primary grid place-items-center shrink-0">
            <CalendarDays className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
              Next event
            </div>
            {summary.nextEvent ? (
              <>
                <div className="text-sm font-medium truncate">{summary.nextEvent.title}</div>
                <div className="text-xs text-muted-foreground tabular-nums">
                  {formatEventTime(summary.nextEvent.startsAt)}
                </div>
              </>
            ) : (
              <div className="text-sm font-medium truncate text-muted-foreground">
                Nothing upcoming
              </div>
            )}
          </div>
        </Link>

        {/* Flashcards due today */}
        <Link
          to={summary.topDueNoteId ? `/notes?note=${summary.topDueNoteId}&review=1` : "/notes"}
          className="group flex items-center gap-3 rounded-xl border border-border/60 bg-background p-3 hover:bg-card/60 transition-colors"
        >
          <div className="h-9 w-9 rounded-lg bg-primary-soft text-primary grid place-items-center shrink-0">
            <Flame className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
              Cards due
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-lg font-semibold tabular-nums">{summary.dueCards}</span>
              <span className="text-xs text-muted-foreground truncate">
                {summary.dueCards === 0
                  ? "All caught up"
                  : `card${summary.dueCards === 1 ? "" : "s"} to review`}
              </span>
            </div>
          </div>
        </Link>
      </div>
    </div>
  );
};
