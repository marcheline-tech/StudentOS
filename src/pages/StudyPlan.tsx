// Main AI Study Plan page. Three-panel layout:
//   LEFT — overview (progress, days remaining, plan streak, today's focus)
//   CENTER — day cards (Today highlighted)
//   RIGHT — quick actions (regenerate, add manual task, sync, etc.)
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  Archive,
  CalendarPlus,
  Check,
  CheckCircle2,
  Flame,
  ListPlus,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Sparkles,
  SkipForward,
  Target,
  Trash2,
  Trophy,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { showUpgradePrompt } from "@/components/UpgradeModal";
import { maybeShowUpgrade } from "@/lib/upgradeTriggers";
import { PlanWizard } from "@/components/studyplan/PlanWizard";
import {
  addDayToCalendar,
  addSessionToCalendar,
  addSessionToTasks,
  archivePlan,
  daysBetween,
  deletePlan,
  FREE_WEEKLY_GENERATIONS,
  markDayComplete,
  planStreakStatus,
  rebalancePlan,
  setSessionDone,
  setSessionSkipped,
  todayKey,
  type StudyPlanDayRow,
  type StudyPlanRow,
  type StudyPlanSessionRow,
  type Technique,
} from "@/lib/studyPlan";

const TECH_BADGE: Record<Technique, string> = {
  active_recall: "border-foreground/30",
  spaced_repetition: "border-foreground/30",
  practice_questions: "border-foreground/30",
  review: "border-foreground/30",
  feynman: "border-foreground/30",
};

const StudyPlan = () => {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [plan, setPlan] = useState<StudyPlanRow | null>(null);
  const [days, setDays] = useState<StudyPlanDayRow[]>([]);
  const [sessions, setSessions] = useState<StudyPlanSessionRow[]>([]);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [busyDayId, setBusyDayId] = useState<string | null>(null);
  const [allPlans, setAllPlans] = useState<StudyPlanRow[]>([]);
  
  const [rebalancing, setRebalancing] = useState(false);
  const [weakNoteCount, setWeakNoteCount] = useState(0);
  // Set of calendar_event_ids that have been pushed to Google Calendar.
  // Used to render a small "Google" badge on synced plan sessions.
  const [googleSyncedEventIds, setGoogleSyncedEventIds] = useState<Set<string>>(new Set());

  const isPremium =
    !!profile?.is_premium ||
    (!!profile?.premium_until &&
      new Date(profile.premium_until).getTime() > Date.now());

  // ----- Loading -----
  const loadPlans = async () => {
    if (!user) return;
    setLoading(true);
    const { data: plans } = await supabase
      .from("study_plans")
      .select("*")
      .eq("user_id", user.id)
      .neq("status", "archived")
      .order("created_at", { ascending: false });
    setAllPlans(plans ?? []);
    // Prefer an active plan over a completed one so finished plans never
    // hide ongoing ones. Falls back to the most recent plan otherwise.
    const active =
      plans?.find((p) => p.status === "active") ?? plans?.[0] ?? null;
    setPlan(active);
    if (active) {
      const [{ data: ds }, { data: ss }] = await Promise.all([
        supabase
          .from("study_plan_days")
          .select("*")
          .eq("plan_id", active.id)
          .order("day_date", { ascending: true }),
        supabase
          .from("study_plan_sessions")
          .select("*")
          .eq("plan_id", active.id)
          .order("position", { ascending: true }),
      ]);
      setDays(ds ?? []);
      setSessions(ss ?? []);
    } else {
      setDays([]);
      setSessions([]);
    }
    setLoading(false);
  };

  useEffect(() => {
    void loadPlans();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // ----- Derived -----
  const today = todayKey();
  const totalDays = days.length;
  const completedDays = days.filter((d) => d.completed).length;
  const completionPct = totalDays === 0 ? 0 : Math.round((completedDays / totalDays) * 100);
  const daysRemaining = plan ? Math.max(0, daysBetween(today, plan.exam_date)) : 0;
  const todayDay = days.find((d) => d.day_date === today) ?? null;
  const todaySessions = todayDay
    ? sessions.filter((s) => s.day_id === todayDay.id)
    : [];
  const planStreakCurrent = (profile as unknown as { plan_streak_current?: number })?.plan_streak_current ?? 0;
  const planStreakBest = (profile as unknown as { plan_streak_best?: number })?.plan_streak_best ?? 0;
  const planStreakLastDay = (profile as unknown as { plan_streak_last_day?: string | null })?.plan_streak_last_day ?? null;
  const streakStatus = planStreakStatus(planStreakCurrent, planStreakLastDay);
  const overdueDays = days.filter((d) => !d.completed && d.day_date < today).length;

  const sessionsByDay = useMemo(() => {
    const map = new Map<string, StudyPlanSessionRow[]>();
    for (const s of sessions) {
      const arr = map.get(s.day_id) ?? [];
      arr.push(s);
      map.set(s.day_id, arr);
    }
    return map;
  }, [sessions]);

  // ----- Weak areas (link to Weakness Detector) -----
  useEffect(() => {
    if (!user) return;
    void (async () => {
      const since = new Date();
      since.setDate(since.getDate() - 30);
      const { data } = await supabase
        .from("mcq_attempts")
        .select("note_id, is_correct")
        .gte("attempted_at", since.toISOString());
      if (!data) return;
      const byNote = new Map<string, { c: number; t: number }>();
      for (const a of data) {
        const cur = byNote.get(a.note_id) ?? { c: 0, t: 0 };
        cur.t += 1;
        if (a.is_correct) cur.c += 1;
        byNote.set(a.note_id, cur);
      }
      let weak = 0;
      for (const v of byNote.values()) {
        if (v.t >= 2 && v.c / v.t < 0.5) weak++;
      }
      setWeakNoteCount(weak);
    })();
  }, [user?.id]);

  // ----- Google Calendar sync state for plan sessions -----
  // Looks up which of the linked calendar events have a Google Calendar id,
  // so we can render a small "Google" badge next to them.
  useEffect(() => {
    const eventIds = sessions
      .map((s) => s.calendar_event_id)
      .filter((id): id is string => !!id);
    if (eventIds.length === 0) {
      setGoogleSyncedEventIds(new Set());
      return;
    }
    void (async () => {
      const { data } = await supabase
        .from("calendar_events")
        .select("id, google_event_id")
        .in("id", eventIds);
      const synced = new Set<string>(
        (data ?? [])
          .filter((e) => !!e.google_event_id)
          .map((e) => e.id),
      );
      setGoogleSyncedEventIds(synced);
    })();
  }, [sessions]);

  // ----- Actions -----
  const handleNewPlan = () => {
    if (allPlans.length >= 1 && !isPremium) {
      maybeShowUpgrade({
        variant: "second_plan",
        feature: "study plans",
      });
      return;
    }
    setWizardOpen(true);
  };

  const handleRegenerate = async () => {
    if (!isPremium) {
      // Free still allowed but counts toward weekly cap (edge fn enforces)
      // Block visually if they've already used their 3/week.
    }
    if (!plan) return;
    if (!confirm(t("pages.studyPlan.confirmRegenerate"))) return;
    try {
      // Delete existing plan, then open wizard pre-loaded? Simpler: archive & open wizard.
      await archivePlan(plan.id);
      toast.success(t("pages.studyPlan.toastArchived"));
      setPlan(null);
      setDays([]);
      setSessions([]);
      setAllPlans((p) => p.filter((x) => x.id !== plan.id));
      setWizardOpen(true);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("pages.studyPlan.toastFailed"));
    }
  };

  const handleDelete = async () => {
    if (!plan) return;
    if (!confirm(t("pages.studyPlan.confirmDelete"))) return;
    await deletePlan(plan.id);
    toast.success(t("pages.studyPlan.toastDeleted"));
    void loadPlans();
  };

  const handleArchive = async () => {
    if (!plan) return;
    if (!confirm(t("pages.studyPlan.confirmArchive"))) return;
    try {
      await archivePlan(plan.id);
      toast.success(t("pages.studyPlan.toastArchivedOk"));
      void loadPlans();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("pages.studyPlan.toastFailed"));
    }
  };

  const handleSwitchPlan = async (id: string) => {
    const target = allPlans.find((p) => p.id === id);
    if (!target) return;
    setPlan(target);
    const [{ data: ds }, { data: ss }] = await Promise.all([
      supabase.from("study_plan_days").select("*").eq("plan_id", id).order("day_date"),
      supabase.from("study_plan_sessions").select("*").eq("plan_id", id).order("position"),
    ]);
    setDays(ds ?? []);
    setSessions(ss ?? []);
  };

  const toggleSession = async (s: StudyPlanSessionRow) => {
    const next = !s.completed;
    setSessions((arr) =>
      arr.map((x) => (x.id === s.id ? { ...x, completed: next } : x)),
    );
    try {
      await setSessionDone(s.id, next);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("pages.studyPlan.toastFailed"));
      void loadPlans();
    }
  };

  const skipSession = async (s: StudyPlanSessionRow) => {
    const next = !s.skipped;
    setSessions((arr) => arr.map((x) => (x.id === s.id ? { ...x, skipped: next } : x)));
    try {
      await setSessionSkipped(s.id, next);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("pages.studyPlan.toastFailed"));
      void loadPlans();
    }
  };

  const completeDay = async (day: StudyPlanDayRow) => {
    setBusyDayId(day.id);
    try {
      const res = await markDayComplete(day.id);
      if (res.ok) {
        toast.success(res.plan_completed ? t("pages.studyPlan.toastPlanComplete") : t("pages.studyPlan.toastDayComplete"));
        await loadPlans();
      } else {
        toast.error(res.reason ?? t("pages.studyPlan.toastFailed"));
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("pages.studyPlan.toastFailed"));
    } finally {
      setBusyDayId(null);
    }
  };

  const addSessionTask = async (s: StudyPlanSessionRow, dayDate: string) => {
    if (s.task_id) {
      toast.message(t("pages.studyPlan.toastAlreadyTask"));
      return;
    }
    try {
      await addSessionToTasks(s, dayDate);
      toast.success(t("pages.studyPlan.toastAddedTask"));
      void loadPlans();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("pages.studyPlan.toastFailed"));
    }
  };

  const addSessionEvent = async (s: StudyPlanSessionRow, dayDate: string) => {
    if (s.calendar_event_id) {
      toast.message(t("pages.studyPlan.toastAlreadyCal"));
      return;
    }
    try {
      await addSessionToCalendar(s, dayDate);
      toast.success(t("pages.studyPlan.toastAddedCal"));
      void loadPlans();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("pages.studyPlan.toastFailed"));
    }
  };

  const addWholeDayToCalendar = async (day: StudyPlanDayRow) => {
    setBusyDayId(day.id);
    try {
      const list = sessionsByDay.get(day.id) ?? [];
      const n = await addDayToCalendar(list, day.day_date);
      toast.success(n > 0 ? t("pages.studyPlan.toastAddedN", { count: n }) : t("pages.studyPlan.toastAllOnCal"));
      void loadPlans();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("pages.studyPlan.toastFailed"));
    } finally {
      setBusyDayId(null);
    }
  };

  // ----- Do Now: jump to Notes with the right output (flashcards / quiz / open) -----
  // Picks the most recent note that matches the session's subject (by name),
  // falling back to the user's most recent note. Marks the session complete
  // optimistically so the user doesn't have to come back to tick it off.
  const technique2Output: Record<Technique, "flashcards" | "mcq" | "open"> = {
    spaced_repetition: "flashcards",
    review: "flashcards",
    active_recall: "mcq",
    practice_questions: "mcq",
    feynman: "open",
  };

  const doNow = async (s: StudyPlanSessionRow) => {
    if (!user) return;
    // 1) Find a matching note: try subject-by-name → most recent, else fallback to most recent overall.
    const subjectName = s.subject?.trim();
    let noteId: string | null = null;
    if (subjectName) {
      const { data: subj } = await supabase
        .from("subjects")
        .select("id")
        .eq("user_id", user.id)
        .ilike("name", subjectName)
        .limit(1)
        .maybeSingle();
      if (subj?.id) {
        const { data: n } = await supabase
          .from("notes")
          .select("id")
          .eq("user_id", user.id)
          .eq("subject_id", subj.id)
          .order("updated_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        noteId = n?.id ?? null;
      }
    }
    if (!noteId) {
      const { data: n } = await supabase
        .from("notes")
        .select("id")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      noteId = n?.id ?? null;
    }
    if (!noteId) {
      toast.error(t("pages.studyPlan.toastNeedNote"));
      navigate("/notes");
      return;
    }
    // 2) Optimistically mark the session as complete.
    if (!s.completed) {
      setSessions((arr) => arr.map((x) => (x.id === s.id ? { ...x, completed: true } : x)));
      try { await setSessionDone(s.id, true); } catch { /* will reload below */ }
    }
    // 3) Route to Notes with autostart param so the right output opens.
    const out = technique2Output[s.technique] ?? "flashcards";
    toast.success(t("pages.studyPlan.toastStarting", { minutes: s.minutes, subject: s.subject }));
    navigate(`/notes?note=${noteId}&autostart=${out}`);
  };

  const handleSmartReschedule = async () => {
    if (!plan) return;
    if (!isPremium) {
      maybeShowUpgrade({
        variant: "smart_adjust",
        feature: "smart rescheduling",
      });
      return;
    }
    setRebalancing(true);
    try {
      const res = await rebalancePlan(plan.id);
      if (res.ok) {
        toast.success(t("pages.studyPlan.toastRebalanced", { count: res.days_inserted ?? 0 }));
        await loadPlans();
      } else {
        toast.error(t("pages.studyPlan.toastRebalanceFailed"));
      }
    } catch (e) {
      // AILimitError already opens the upgrade modal.
      if (e instanceof Error && e.name !== "AILimitError") {
        toast.error(e.message);
      }
    } finally {
      setRebalancing(false);
    }
  };

  if (loading) {
    return (
      <div className="container py-12 grid place-items-center text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  if (!plan) {
    return (
      <main className="container max-w-3xl py-12 animate-fade-up">
        <div className="paper-cell rounded-[var(--radius)] border border-border/70 p-8 md:p-10 text-center">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-foreground text-background grid place-items-center mb-4">
            <Sparkles className="h-5 w-5" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">{t("pages.studyPlan.title")}</h1>
          <p className="mt-2 text-sm text-muted-foreground max-w-md mx-auto">
            {t("pages.studyPlan.intro")}
          </p>
          <Button className="mt-6 rounded-full" onClick={handleNewPlan}>
            <Plus className="h-4 w-4 mr-1.5" /> {t("pages.studyPlan.createMine")}
          </Button>
          {!isPremium && (
            <p className="mt-4 text-[11px] text-muted-foreground">
              {t("pages.studyPlan.freeNote", { count: FREE_WEEKLY_GENERATIONS })}
            </p>
          )}
        </div>
        <PlanWizard
          open={wizardOpen}
          onOpenChange={setWizardOpen}
          onCreated={() => loadPlans()}
        />
      </main>
    );
  }

  return (
    <main className="container py-6 md:py-10 animate-fade-up">
      {/* Plan selector cards — every active plan side-by-side */}
      <div className="mb-5">
        <div className="flex items-baseline justify-between mb-2">
          <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-mono">
            {allPlans.length === 1
              ? t("pages.studyPlan.yourPlan")
              : t("pages.studyPlan.yourPlans", { count: allPlans.length })}
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleNewPlan}
            className="h-7 gap-1 text-xs"
          >
            <Plus className="h-3 w-3" /> {t("pages.studyPlan.newPlan")}
          </Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {allPlans.map((p) => {
            const isSelected = p.id === plan.id;
            const pct = Math.round(p.completion_pct ?? 0);
            const daysLeft = Math.max(0, daysBetween(today, p.exam_date));
            const isCompleted = p.status === "completed";
            return (
              <button
                key={p.id}
                onClick={() => handleSwitchPlan(p.id)}
                className={cn(
                  "paper-cell p-4 text-left transition-all hover:shadow-soft",
                  isSelected
                    ? "ring-1 ring-foreground shadow-soft"
                    : "hover:bg-card/60 opacity-90",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="text-sm font-semibold tracking-tight truncate min-w-0 flex-1">
                    {p.title}
                  </div>
                  {isCompleted ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  ) : isSelected ? (
                    <span className="text-[10px] uppercase tracking-[0.14em] font-mono px-1.5 py-0.5 rounded bg-foreground text-background shrink-0">
                      {t("pages.studyPlan.now")}
                    </span>
                  ) : null}
                </div>
                <div className="mt-1 text-[11px] text-muted-foreground truncate">
                  {p.subjects?.slice(0, 3).join(" · ") || "—"}
                </div>
                <div className="mt-3">
                  <Progress value={pct} className="h-1" />
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
                    <span className="tabular-nums">{pct}%</span>
                    <span className="tabular-nums">
                      {isCompleted ? t("pages.studyPlan.completed") : t("pages.studyPlan.daysLeft", { count: daysLeft })}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-start justify-between gap-3 flex-wrap mb-4">
        <div className="min-w-0">
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight truncate">
            {plan.title}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("pages.studyPlan.examOn", {
              date: plan.exam_date,
              intensity: t(`pages.studyPlan.intensities.${plan.intensity}`),
              minutes: plan.daily_minutes,
            })}
          </p>
        </div>
      </div>

      {/* Streak warning banner */}
      {(streakStatus !== "ok" || overdueDays > 0) && (
        <div
          className={cn(
            "mb-4 paper-cell p-4 flex items-start gap-3 border-l-2",
            streakStatus === "will_reset" || overdueDays >= 2
              ? "border-l-foreground"
              : "border-l-foreground/40",
          )}
        >
          <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium">
              {streakStatus === "will_reset"
                ? t("pages.studyPlan.streakWillReset", { count: planStreakCurrent })
                : streakStatus === "at_risk"
                  ? t("pages.studyPlan.streakAtRisk", { count: planStreakCurrent })
                  : t("pages.studyPlan.behind", { count: overdueDays })}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {isPremium
                ? t("pages.studyPlan.smartHint")
                : t("pages.studyPlan.smartHintFree")}
            </p>
          </div>
          <Button
            size="sm"
            variant={isPremium ? "default" : "outline"}
            className="h-8 text-xs gap-1 shrink-0"
            onClick={handleSmartReschedule}
            disabled={rebalancing}
          >
            {rebalancing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            {isPremium ? t("pages.studyPlan.smartReschedule") : t("pages.studyPlan.upgrade")}
          </Button>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-4">
        {/* LEFT — overview */}
        <aside className="lg:col-span-3 order-1 lg:order-1 space-y-3">
          <div className="paper-cell p-5">
            <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-mono">
              {t("pages.studyPlan.progress")}
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <div className="text-3xl font-semibold tabular-nums">{completionPct}%</div>
              <div className="text-xs text-muted-foreground">
                {t("pages.studyPlan.daysCount", { done: completedDays, total: totalDays })}
              </div>
            </div>
            <Progress value={completionPct} className="mt-3 h-1.5" />
          </div>

          <div className="paper-cell p-5">
            <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-mono">
              {t("pages.studyPlan.daysUntilExam")}
            </div>
            <div className="mt-2 text-3xl font-semibold tabular-nums">{daysRemaining}</div>
          </div>

          <div className="paper-cell p-5">
            <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-mono flex items-center gap-1.5">
              <Flame className="h-3 w-3" /> {t("pages.studyPlan.planStreak")}
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <div className="text-3xl font-semibold tabular-nums">{planStreakCurrent}</div>
              <div className="text-xs text-muted-foreground">{t("pages.studyPlan.days", { count: planStreakCurrent })}</div>
            </div>
            {planStreakBest > 0 && (
              <div className="mt-1 text-[11px] text-muted-foreground">
                {t("pages.studyPlan.best", { count: planStreakBest })} <Trophy className="h-3 w-3 inline" />
              </div>
            )}
          </div>

          <div className="paper-cell p-5">
            <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-mono">
              {t("pages.studyPlan.todaysFocus")}
            </div>
            {todayDay ? (
              <>
                <div className="mt-2 text-sm font-medium">
                  {t("pages.studyPlan.sessionsLine", {
                    count: todaySessions.length,
                    minutes: todaySessions.reduce((a, s) => a + s.minutes, 0),
                  })}
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {Array.from(new Set(todaySessions.map((s) => s.subject))).join(", ") || "—"}
                </div>
              </>
            ) : (
              <div className="mt-2 text-xs text-muted-foreground">{t("pages.studyPlan.restDay")}</div>
            )}
          </div>
        </aside>

        {/* CENTER — daily plan */}
        <section className="lg:col-span-6 order-3 lg:order-2 space-y-3">
          {days.map((day) => {
            const isToday = day.day_date === today;
            const isPast = day.day_date < today;
            const list = sessionsByDay.get(day.id) ?? [];
            const dayMinutes = list.reduce((a, s) => a + s.minutes, 0);
            const dayDate = new Date(day.day_date + "T00:00:00");
            const label = dayDate.toLocaleDateString(i18n.language || undefined, {
              weekday: "long",
              month: "short",
              day: "numeric",
            });

            return (
              <article
                key={day.id}
                className={cn(
                  "paper-cell p-5 transition-all",
                  isToday && "ring-1 ring-foreground shadow-soft",
                  day.completed && "opacity-70",
                  isPast && !day.completed && "opacity-90",
                )}
              >
                <header className="flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-semibold tracking-tight">
                        {isToday ? t("pages.studyPlan.today") : label}
                      </h2>
                      {isToday && (
                        <span className="text-[10px] uppercase tracking-[0.14em] font-mono px-1.5 py-0.5 rounded bg-foreground text-background">
                          {t("pages.studyPlan.now")}
                        </span>
                      )}
                      {day.completed && (
                        <CheckCircle2 className="h-4 w-4 text-foreground" />
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {isToday ? label : ""} {isToday && "·"} {dayMinutes} {t("pages.studyPlan.minutesShort")}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs gap-1"
                      onClick={() => addWholeDayToCalendar(day)}
                      disabled={busyDayId === day.id}
                    >
                      <CalendarPlus className="h-3.5 w-3.5" /> {t("pages.studyPlan.calendar")}
                    </Button>
                    {!day.completed && (
                      <Button
                        size="sm"
                        className="h-8 text-xs gap-1"
                        onClick={() => completeDay(day)}
                        disabled={busyDayId === day.id}
                      >
                        {busyDayId === day.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Check className="h-3.5 w-3.5" />
                        )}
                        {t("pages.studyPlan.markComplete")}
                      </Button>
                    )}
                  </div>
                </header>

                <ul className="mt-3 space-y-2">
                  {list.map((s) => (
                    <li
                      key={s.id}
                      className={cn(
                        "rounded-xl border border-border/60 p-3 transition-all",
                        s.completed && "bg-muted/40 opacity-70 line-through",
                        s.skipped && !s.completed && "opacity-50",
                      )}
                    >
                      <div className="flex items-start gap-3">
                        <button
                          onClick={() => toggleSession(s)}
                          className={cn(
                            "h-5 w-5 mt-0.5 shrink-0 rounded-md border grid place-items-center transition-colors",
                            s.completed
                              ? "bg-foreground text-background border-foreground"
                              : "border-border hover:border-foreground",
                          )}
                          aria-label={s.completed ? t("pages.studyPlan.markIncompleteAria") : t("pages.studyPlan.markCompleteAria")}
                        >
                          {s.completed && <Check className="h-3 w-3" />}
                        </button>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-medium">{s.subject}</span>
                            {s.topic && (
                              <span className="text-xs text-muted-foreground">· {s.topic}</span>
                            )}
                            <Badge
                              variant="outline"
                              className={cn("text-[10px] font-mono uppercase tracking-wider", TECH_BADGE[s.technique])}
                            >
                              {t(`pages.studyPlan.techniques.${s.technique}`)}
                            </Badge>
                            {s.calendar_event_id && googleSyncedEventIds.has(s.calendar_event_id) && (
                              <span
                                title={t("pages.studyPlan.syncedGoogle")}
                                className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wide font-medium px-1.5 py-0.5 rounded border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                              >
                                <Check className="h-2.5 w-2.5" />
                                {t("pages.studyPlan.google")}
                              </span>
                            )}
                            {s.task_id && (
                              <span
                                title={t("pages.studyPlan.addedTask")}
                                className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wide font-medium px-1.5 py-0.5 rounded border border-border bg-muted/40 text-muted-foreground"
                              >
                                <ListPlus className="h-2.5 w-2.5" />
                                {t("pages.studyPlan.task")}
                              </span>
                            )}
                            <span className="text-xs text-muted-foreground tabular-nums ml-auto">
                              {s.minutes}m
                            </span>
                          </div>
                          {s.description && (
                            <p className="mt-1 text-xs text-muted-foreground">{s.description}</p>
                          )}
                          <div className="mt-2 flex items-center gap-1 flex-wrap">
                            {!s.completed && !s.skipped && (
                              <Button
                                size="sm"
                                className="h-7 text-[11px] gap-1 rounded-full"
                                onClick={() => doNow(s)}
                              >
                                <Play className="h-3 w-3" /> {t("pages.studyPlan.doNow")}
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 text-[11px] gap-1"
                              onClick={() => addSessionTask(s, day.day_date)}
                            >
                              <ListPlus className="h-3 w-3" /> {s.task_id ? t("pages.studyPlan.addedToTasks") : t("pages.studyPlan.addToTasks")}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 text-[11px] gap-1"
                              onClick={() => addSessionEvent(s, day.day_date)}
                            >
                              <CalendarPlus className="h-3 w-3" /> {s.calendar_event_id ? t("pages.studyPlan.onCalendar") : t("pages.studyPlan.addToCalendar")}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 text-[11px] gap-1 text-muted-foreground"
                              onClick={() => skipSession(s)}
                            >
                              <SkipForward className="h-3 w-3" /> {s.skipped ? t("pages.studyPlan.unskip") : t("pages.studyPlan.skip")}
                            </Button>
                          </div>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </section>

        {/* RIGHT — quick actions */}
        <aside className="lg:col-span-3 order-2 lg:order-3 space-y-3">
          <div className="paper-cell p-5">
            <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-mono">
              {t("pages.studyPlan.quickActions")}
            </div>
            <div className="mt-3 space-y-2">
              <Button
                variant="outline"
                className="w-full justify-start h-9 text-sm"
                onClick={handleRegenerate}
              >
                <RefreshCw className="h-3.5 w-3.5 mr-2" /> {t("pages.studyPlan.regeneratePlan")}
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start h-9 text-sm"
                onClick={handleNewPlan}
              >
                <Plus className="h-3.5 w-3.5 mr-2" /> {t("pages.studyPlan.newPlan")}
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start h-9 text-sm"
                onClick={handleSmartReschedule}
                disabled={rebalancing}
              >
                {rebalancing ? (
                  <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 mr-2" />
                )}
                {t("pages.studyPlan.smartReschedule")}
                {!isPremium && (
                  <span className="ml-auto text-[10px] uppercase tracking-wider">{t("pages.studyPlan.pro")}</span>
                )}
              </Button>
              {plan.status === "completed" && (
                <Button
                  variant="outline"
                  className="w-full justify-start h-9 text-sm"
                  onClick={handleArchive}
                >
                  <Archive className="h-3.5 w-3.5 mr-2" /> {t("pages.studyPlan.archivePlan")}
                </Button>
              )}
              <Button
                variant="ghost"
                className="w-full justify-start h-9 text-sm text-destructive hover:text-destructive"
                onClick={handleDelete}
              >
                <Trash2 className="h-3.5 w-3.5 mr-2" /> {t("pages.studyPlan.deletePlan")}
              </Button>
            </div>
          </div>

          <div className="paper-cell p-5">
            <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-mono">
              {t("pages.studyPlan.subjects")}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {plan.subjects.map((s) => (
                <Badge key={s} variant="secondary" className="text-xs">
                  {s}
                </Badge>
              ))}
            </div>
          </div>

          <div className="paper-cell p-5">
            <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-mono flex items-center gap-1.5">
              <Target className="h-3 w-3" /> {t("pages.studyPlan.weakAreas")}
            </div>
            {weakNoteCount > 0 ? (
              <>
                <p className="mt-2 text-sm">
                  {t("pages.studyPlan.weakDesc", { count: weakNoteCount })}
                </p>
                <Link
                  to="/notes"
                  className="mt-2 inline-flex text-xs underline underline-offset-2 hover:no-underline"
                >
                  {t("pages.studyPlan.reviewWeak")}
                </Link>
              </>
            ) : (
              <p className="mt-2 text-xs text-muted-foreground">
                {t("pages.studyPlan.weakEmpty")}
              </p>
            )}
          </div>

          {!isPremium && (
            <div className="paper-cell p-5">
              <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-mono">
                {t("pages.studyPlan.freePlan")}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {t("pages.studyPlan.freePlanDesc", { count: FREE_WEEKLY_GENERATIONS })}
              </p>
              <Button
                size="sm"
                className="mt-3 w-full rounded-full h-8 text-xs"
                onClick={() => showUpgradePrompt({ variant: "default", feature: "study plans" })}
              >
                {t("pages.studyPlan.upgrade")}
              </Button>
            </div>
          )}
        </aside>
      </div>

      <PlanWizard
        open={wizardOpen}
        onOpenChange={setWizardOpen}
        onCreated={() => loadPlans()}
      />
    </main>
  );
};

export default StudyPlan;
