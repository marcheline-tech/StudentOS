import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { BookOpen, Target, Plus, ListTodo, Loader2, CalendarDays, Wand2 } from "lucide-react";
import { StreakCard } from "@/components/dashboard/StreakCard";
import { XpCard } from "@/components/dashboard/XpCard";
import { LifetimeReceiptDialog } from "@/components/billing/LifetimeReceiptDialog";

import { SandboxCheckoutButton } from "@/components/billing/SandboxCheckoutButton";
import { TodaySummaryBanner } from "@/components/dashboard/TodaySummaryBanner";
import { CustomizeDashboardSheet } from "@/components/dashboard/CustomizeDashboardSheet";
import { useTopBarActions } from "@/components/app/TopBarContext";
import { generatePredictedExam } from "@/lib/predictedExam";
import { supabase } from "@/integrations/supabase/client";
import { showUpgradePrompt } from "@/components/UpgradeModal";
import { track } from "@/lib/analytics";
import { toast } from "sonner";
import { getCachedNotes, type CachedNote } from "@/lib/offlineNotesCache";
import {
  resolveLayout,
  widgetMeta,
  type DashboardLayout,
  type WidgetId,
} from "@/components/dashboard/widgetRegistry";

const DueTodayWidget = lazy(() => import("@/components/dashboard/DueTodayWidget").then((module) => ({ default: module.DueTodayWidget })));
const TasksWidget = lazy(() => import("@/components/dashboard/TasksWidget").then((module) => ({ default: module.TasksWidget })));
const UpcomingEventsWidget = lazy(() => import("@/components/dashboard/UpcomingEventsWidget").then((module) => ({ default: module.UpcomingEventsWidget })));
const WeakestNoteWidget = lazy(() => import("@/components/dashboard/WeakestNoteWidget").then((module) => ({ default: module.WeakestNoteWidget })));
const ReferralCard = lazy(() => import("@/components/dashboard/ReferralCard").then((module) => ({ default: module.ReferralCard })));
const FeedbackCard = lazy(() => import("@/components/dashboard/FeedbackCard").then((module) => ({ default: module.FeedbackCard })));
const ChallengesWidget = lazy(() => import("@/components/dashboard/ChallengesWidget").then((module) => ({ default: module.ChallengesWidget })));
const StudyPlanWidget = lazy(() => import("@/components/dashboard/StudyPlanWidget").then((module) => ({ default: module.StudyPlanWidget })));
const BillingCard = lazy(() => import("@/components/dashboard/BillingCard").then((module) => ({ default: module.BillingCard })));
const PhilosopherQuoteCard = lazy(() => import("@/components/dashboard/PhilosopherQuoteCard").then((module) => ({ default: module.PhilosopherQuoteCard })));
const FeatureTourDialog = lazy(() => import("@/components/onboarding/FeatureTourDialog").then((module) => ({ default: module.FeatureTourDialog })));

const getSafeReturnPath = (value: string | null) => {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/dashboard";
  return value;
};

const WidgetFallback = () => (
  <div className="paper-cell min-h-[220px] animate-pulse" aria-hidden="true" />
);

const LazyWidget = ({ children }: { children: React.ReactNode }) => (
  <Suspense fallback={<WidgetFallback />}>{children}</Suspense>
);

const fireUpgradeConfetti = () => {
  const defaults = { spread: 70, ticks: 200, gravity: 0.9, decay: 0.94, startVelocity: 35, zIndex: 9999 };
  void import("canvas-confetti").then(({ default: confetti }) => {
    confetti({ ...defaults, particleCount: 80, origin: { x: 0.5, y: 0.3 } });
    setTimeout(() => {
      confetti({ ...defaults, particleCount: 50, angle: 60, origin: { x: 0, y: 0.6 } });
      confetti({ ...defaults, particleCount: 50, angle: 120, origin: { x: 1, y: 0.6 } });
    }, 200);
  });
};

const Dashboard = () => {
  const { t } = useTranslation();
  const { profile, user, signOut, refreshProfile, isPremiumActive, trial } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [predicting, setPredicting] = useState(false);
  const [lifetimeCardOpen, setLifetimeCardOpen] = useState(false);
  const [recentOfflineNotes, setRecentOfflineNotes] = useState<CachedNote[]>([]);
  const [layout, setLayout] = useState<DashboardLayout>(
    (profile as unknown as { dashboard_layout?: DashboardLayout })?.dashboard_layout ?? {},
  );

  // Keep local layout in sync with the profile (e.g. after refreshProfile)
  useEffect(() => {
    const next = (profile as unknown as { dashboard_layout?: DashboardLayout })?.dashboard_layout;
    if (next) setLayout(next);
  }, [profile]);

  useEffect(() => {
    if (!user) return;
    setRecentOfflineNotes(getCachedNotes(user.id).slice(0, 4));
  }, [user]);

  const name = profile?.display_name || user?.email?.split("@")[0] || "there";
  const greet = (() => {
    const h = new Date().getHours();
    if (h < 12) return t("dashboard.greetingMorning");
    if (h < 18) return t("dashboard.greetingAfternoon");
    return t("dashboard.greetingEvening");
  })();

  // ?paddle=cancelled
  useEffect(() => {
    if (searchParams.get("paddle") !== "cancelled") return;
    track("checkout.cancelled", { source: "redirect" });
    toast.message("No charge made", {
      description: "You closed the checkout — your card wasn't billed.",
    });
    const next = new URLSearchParams(searchParams);
    next.delete("paddle");
    setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ?paddle=success polling
  useEffect(() => {
    if (searchParams.get("paddle") !== "success" || !user) return;
    const returnTo = getSafeReturnPath(searchParams.get("return_to"));

    let cancelled = false;
    const toastId = toast.loading("Activating your Premium…");
    const start = Date.now();
    const TIMEOUT_MS = 15_000;
    const INTERVAL_MS = 1_500;

    const poll = async () => {
      while (!cancelled && Date.now() - start < TIMEOUT_MS) {
        const { data } = await supabase
          .from("profiles")
          .select("is_premium, premium_until")
          .eq("user_id", user.id)
          .maybeSingle();
        const active =
          data?.is_premium ||
          (data?.premium_until && new Date(data.premium_until).getTime() > Date.now());
        if (active) {
          if (cancelled) return;
          await refreshProfile();
          window.dispatchEvent(new CustomEvent("studentos:billing-refresh"));
          fireUpgradeConfetti();
          // Re-read the plan to know whether to surface the Lifetime card.
          const { data: planRow } = await supabase
            .from("profiles")
            .select("plan")
            .eq("user_id", user.id)
            .maybeSingle();
          const isLifetime = planRow?.plan === "lifetime";
          track("subscription.activated", {
            plan: planRow?.plan ?? null,
            lifetime: isLifetime,
            premium_until: data?.premium_until ?? null,
          });
          toast.success(
            isLifetime ? "Welcome to Lifetime! 👑" : "Welcome to Premium! 🎉",
            {
              id: toastId,
              description: isLifetime
                ? "Premium unlocked forever. Generating your member card…"
                : "All features are unlocked.",
            }
          );
          if (isLifetime) {
            // Slight delay so the confetti & toast land first.
            setTimeout(() => setLifetimeCardOpen(true), 700);
          }
          if (returnTo !== "/dashboard") {
            setTimeout(() => navigate(returnTo, { replace: true }), 450);
          }
          return;
        }
        await new Promise((r) => setTimeout(r, INTERVAL_MS));
      }
      if (cancelled) return;
      track("payment.failed", { reason: "activation_timeout" });
      toast.message("Payment received", {
        id: toastId,
        description: "Premium will unlock in a moment — refresh if it doesn't appear.",
      });
    };

    void poll();

    const next = new URLSearchParams(searchParams);
    next.delete("paddle");
    next.delete("env");
    next.delete("return_to");
    setSearchParams(next, { replace: true });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const isPremium = isPremiumActive;

  const startPredictedExam = async () => {
    if (predicting) return;
    if (!isPremium) {
      showUpgradePrompt({
        variant: "locked_feature",
        feature: "Exam Predictor",
        message:
          "The Exam Predictor uses your past quiz attempts to generate the questions most likely to show up on your real exam.",
      });
      return;
    }
    setPredicting(true);
    try {
      const result = await generatePredictedExam(10);
      if (!result) {
        toast.error("Take a few MCQ quizzes first — we need attempts to predict from.");
        return;
      }
      toast.success(`Predicted exam ready · ${result.questions.length} question${result.questions.length === 1 ? "" : "s"}`);
      navigate(`/notes?note=${result.noteId}`);
    } catch (e) {
      console.error(e);
      toast.error("Couldn't build the predicted exam.");
    } finally {
      setPredicting(false);
    }
  };

  // ----- Render registry -----
  const renderWidget = (id: WidgetId): React.ReactNode => {
    switch (id) {
      case "today_summary":
        return <TodaySummaryBanner />;
      case "stats":
        return (
          <div className="paper-grid grid md:grid-cols-3">
            <StreakCard />
            <XpCard />
            <StatCard icon={<Target className="h-5 w-5" />} label={t("dashboard.stats.mastery")} value="—" hint={t("dashboard.stats.masteryHint")} />
          </div>
        );
      case "actions":
        return (
          <div className="paper-cell rounded-[var(--radius)] border border-border/70 p-6">
            <h2 className="text-sm font-semibold tracking-tight uppercase font-mono text-muted-foreground/80 [letter-spacing:0.14em]">
              {t("dashboard.actions.title")}
            </h2>
              <div className="paper-grid mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
              <Action icon={<Plus className="h-4 w-4" />} label={t("dashboard.actions.newNote")} to="/notes" />
              <Action icon={<Wand2 className="h-4 w-4" />} label={t("dashboard.actions.solve")} to="/solver" />
              <Action icon={<ListTodo className="h-4 w-4" />} label={t("dashboard.actions.tasks")} to="/tasks" />
              <Action icon={<CalendarDays className="h-4 w-4" />} label={t("dashboard.actions.calendar")} to="/calendar" />
              <Action
                icon={predicting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Target className="h-4 w-4" />}
                label={predicting ? "Building exam…" : "Predicted exam"}
                onClick={startPredictedExam}
                disabled={predicting}
              />
            </div>
          </div>
        );
      case "recent_notes":
        return (
          <div className="paper-cell p-6 h-full min-h-[260px] flex flex-col">
            <div className="flex items-center gap-2 text-sm font-medium">
              <BookOpen className="h-4 w-4 text-primary" /> {t("dashboard.recentNotes")}
            </div>
            {recentOfflineNotes.length > 0 ? (
              <div className="mt-4 space-y-2">
                {recentOfflineNotes.map((note) => (
                  <Link
                    key={note.id}
                    to={`/notes?note=${note.id}`}
                    className="block rounded-xl border border-border/70 bg-background p-3 transition-colors hover:bg-card/60 active:bg-card/60"
                  >
                    <div className="line-clamp-1 text-sm font-medium">{note.title}</div>
                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                      {note.summary || note.content || "Saved for offline review"}
                    </p>
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState text={t("dashboard.recentNotesEmpty")} />
            )}
          </div>
        );
      case "study_plan":
        return <LazyWidget><StudyPlanWidget /></LazyWidget>;
      case "upcoming_events":
        return <LazyWidget><UpcomingEventsWidget /></LazyWidget>;
      case "tasks":
        return <LazyWidget><TasksWidget /></LazyWidget>;
      case "due_today":
        return <LazyWidget><DueTodayWidget /></LazyWidget>;
      case "weakest_note":
        return <LazyWidget><WeakestNoteWidget /></LazyWidget>;
      case "challenges":
        return <LazyWidget><ChallengesWidget /></LazyWidget>;
      case "philosopher_quote":
        return <LazyWidget><PhilosopherQuoteCard /></LazyWidget>;
      case "referral":
        return <LazyWidget><ReferralCard /></LazyWidget>;
      case "billing":
        return <LazyWidget><BillingCard /></LazyWidget>;
      case "feedback":
        return <LazyWidget><FeedbackCard /></LazyWidget>;
      default:
        return null;
    }
  };

  // Group consecutive grid-cell widgets together so they share a paper-grid
  // wrapper and the right column spans. Full-width sections (today_summary,
  // stats, actions, challenges) render outside the grid.
  const sections = useMemo(() => {
    const { order, hidden } = resolveLayout(layout);
    const visible = order.filter((id) => !hidden.has(id));
    const FULL_WIDTH: WidgetId[] = ["today_summary", "stats", "actions", "challenges"];
    const result: Array<
      | { kind: "full"; id: WidgetId }
      | { kind: "grid"; ids: WidgetId[] }
    > = [];
    let buffer: WidgetId[] = [];
    const flush = () => {
      if (buffer.length) {
        result.push({ kind: "grid", ids: buffer });
        buffer = [];
      }
    };
    for (const id of visible) {
      if (FULL_WIDTH.includes(id)) {
        flush();
        result.push({ kind: "full", id });
      } else {
        buffer.push(id);
      }
    }
    flush();
    return result;
  }, [layout]);

  const spanClass = (id: WidgetId) => {
    const span = widgetMeta(id).span;
    return span === 4
      ? "lg:col-span-4 contents lg:block"
      : span === 3
        ? "lg:col-span-3 contents lg:block"
        : span === 6
          ? "lg:col-span-6 contents lg:block"
          : "lg:col-span-2 contents lg:block";
  };

  // Inject the Customize button (and owner-only sandbox button) into the global top bar.
  useTopBarActions(
    <>
      <SandboxCheckoutButton />
      <CustomizeDashboardSheet
        layout={layout}
        onChange={(next) => {
          setLayout(next);
          void refreshProfile();
        }}
      />
    </>,
    [layout],
  );

  return (
    <main className="min-h-screen">
      <Suspense fallback={null}>
        <FeatureTourDialog />
      </Suspense>
      <section className="container pt-3 md:pt-10 pb-5 md:pb-8 animate-fade-up">
        <h1 className="text-2xl leading-tight md:text-4xl font-semibold tracking-tight flex flex-wrap items-center gap-x-3 gap-y-2">
          <span>
            {greet}, <span className="text-foreground">{name}</span>.
          </span>
          {profile?.user_type && (
            <span className="inline-flex items-center rounded-full border border-border/60 bg-foreground/5 px-2.5 py-0.5 text-xs font-medium text-muted-foreground capitalize">
              {profile.user_type.replace(/_/g, " ")}
            </span>
          )}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("dashboard.tagline")}</p>
      </section>


      {sections.map((section, idx) => {
        const delay = `[animation-delay:${Math.min(idx * 60, 240)}ms]`;
        const wrapperBase = `container animate-fade-up ${delay}`;
        if (section.kind === "full") {
          // Bottom-padding only on the last section
          const isLast = idx === sections.length - 1;
          return (
            <section
              key={`full-${section.id}-${idx}`}
              className={`${wrapperBase} ${idx === 0 ? "" : "mt-5 md:mt-6"} ${isLast ? "pb-20 md:pb-16" : ""}`}
            >
              {renderWidget(section.id)}
            </section>
          );
        }
        const isLast = idx === sections.length - 1;
        return (
          <section
            key={`grid-${idx}`}
            className={`${wrapperBase} ${idx === 0 ? "" : "mt-5 md:mt-6"} ${isLast ? "pb-20 md:pb-16" : ""}`}
          >
            <div className="paper-grid grid lg:grid-cols-6">
              {section.ids.map((id) => (
                <div key={id} className={spanClass(id)}>
                  {renderWidget(id)}
                </div>
              ))}
            </div>
          </section>
        );
      })}

      {sections.length === 0 && (
        <section className="container pb-16">
          <div className="paper-cell p-10 text-center text-sm text-muted-foreground">
            All widgets are hidden. Use Customize to bring some back.
          </div>
        </section>
      )}

      <LifetimeReceiptDialog
        open={lifetimeCardOpen}
        onOpenChange={setLifetimeCardOpen}
      />
      
    </main>
  );
};

const StatCard = ({ icon, label, value, hint }: { icon: React.ReactNode; label: string; value: string; hint: string }) => (
  <div className="paper-cell p-5 min-h-[136px] flex flex-col justify-between">
    <div className="flex items-center gap-2 text-muted-foreground text-xs font-medium uppercase tracking-[0.1em] font-mono">
      <span className="h-8 w-8 grid place-items-center rounded-lg bg-primary-soft text-primary">{icon}</span>
      {label}
    </div>
    <div>
      <div className="text-3xl font-semibold tracking-tight">{value}</div>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </div>
  </div>
);

const Action = ({ icon, label, to, onClick, disabled }: { icon: React.ReactNode; label: string; to?: string; onClick?: () => void; disabled?: boolean }) => {
  const inner = (
    <>
      <div className="h-8 w-8 rounded-lg bg-secondary text-foreground grid place-items-center transition-all group-hover:bg-foreground group-hover:text-background group-hover:scale-105">
        {icon}
      </div>
      <div className="mt-3 text-sm font-medium leading-tight">{label}</div>
    </>
  );
  const cls =
    "group bg-background p-4 text-left text-sm hover:bg-card/60 transition-colors duration-200 block w-full min-h-[112px] active:bg-card/60 sm:min-h-[104px]";
  if (to) return <Link to={to} className={cls}>{inner}</Link>;
  if (onClick) return (
    <button onClick={onClick} disabled={disabled} className={`${cls} ${disabled ? "opacity-70 cursor-not-allowed hover:bg-background" : ""}`}>{inner}</button>
  );
  return (
    <button disabled className={`${cls} opacity-70 cursor-not-allowed hover:bg-background`}>{inner}</button>
  );
};

const EmptyState = ({ text, compact }: { text: string; compact?: boolean }) => (
  <div className={`mt-4 rounded-xl border border-dashed border-border ${compact ? "py-8" : "py-14"} grid place-items-center text-center`}>
    <p className="text-sm text-muted-foreground max-w-xs px-4">{text}</p>
  </div>
);

export default Dashboard;
