import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { BookOpen, Target, Plus, LogOut, ListTodo, Loader2, CalendarDays, Wand2 } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { DueTodayWidget } from "@/components/dashboard/DueTodayWidget";
import { StreakCard } from "@/components/dashboard/StreakCard";
import { TasksWidget } from "@/components/dashboard/TasksWidget";
import { UpcomingEventsWidget } from "@/components/dashboard/UpcomingEventsWidget";
import { WeakestNoteWidget } from "@/components/dashboard/WeakestNoteWidget";
import { XpCard } from "@/components/dashboard/XpCard";
import { ReferralCard } from "@/components/dashboard/ReferralCard";
import { FeedbackCard } from "@/components/dashboard/FeedbackCard";
import { ChallengesWidget } from "@/components/dashboard/ChallengesWidget";
import { StudyPlanWidget } from "@/components/dashboard/StudyPlanWidget";
import { BillingCard } from "@/components/dashboard/BillingCard";
import { PhilosopherQuoteCard } from "@/components/dashboard/PhilosopherQuoteCard";
import { TodaySummaryBanner } from "@/components/dashboard/TodaySummaryBanner";
import { GlobalSearch } from "@/components/GlobalSearch";
import { generatePredictedExam } from "@/lib/predictedExam";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import confetti from "canvas-confetti";

const fireUpgradeConfetti = () => {
  const defaults = { spread: 70, ticks: 200, gravity: 0.9, decay: 0.94, startVelocity: 35, zIndex: 9999 };
  // Center burst
  confetti({ ...defaults, particleCount: 80, origin: { x: 0.5, y: 0.3 } });
  // Side bursts shortly after
  setTimeout(() => {
    confetti({ ...defaults, particleCount: 50, angle: 60, origin: { x: 0, y: 0.6 } });
    confetti({ ...defaults, particleCount: 50, angle: 120, origin: { x: 1, y: 0.6 } });
  }, 200);
};

const Dashboard = () => {
  const { t } = useTranslation();
  const { profile, user, signOut, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [predicting, setPredicting] = useState(false);
  const name = profile?.display_name || user?.email?.split("@")[0] || "there";
  const greet = (() => {
    const h = new Date().getHours();
    if (h < 12) return t("dashboard.greetingMorning");
    if (h < 18) return t("dashboard.greetingAfternoon");
    return t("dashboard.greetingEvening");
  })();

  // Handle ?paddle=cancelled
  useEffect(() => {
    if (searchParams.get("paddle") !== "cancelled") return;
    toast.message("No charge made", {
      description: "You closed the checkout — your card wasn't billed.",
    });
    const next = new URLSearchParams(searchParams);
    next.delete("paddle");
    setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Handle ?paddle=success after checkout: poll until the webhook flips
  // the profile to premium, then toast and clean the URL.
  useEffect(() => {
    if (searchParams.get("paddle") !== "success" || !user) return;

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
          toast.success("Welcome to Premium! 🎉", {
            id: toastId,
            description: "All features are unlocked.",
          });
          return;
        }
        await new Promise((r) => setTimeout(r, INTERVAL_MS));
      }
      if (cancelled) return;
      toast.message("Payment received", {
        id: toastId,
        description: "Premium will unlock in a moment — refresh if it doesn't appear.",
      });
    };

    void poll();

    // Strip ?paddle=success from the URL right away so this effect doesn't re-run.
    const next = new URLSearchParams(searchParams);
    next.delete("paddle");
    setSearchParams(next, { replace: true });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const startPredictedExam = async () => {
    if (predicting) return;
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

  return (
    <main className="min-h-screen hero-bg">
      <header className="container pt-6">
        <nav className="glass rounded-2xl px-4 py-2.5 flex items-center justify-between">
          <Logo />
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline text-xs text-muted-foreground capitalize">
              {profile?.user_type === "high_school"
                ? t("dashboard.highSchool")
                : profile?.user_type === "college"
                  ? t("dashboard.college")
                  : ""}
            </span>
            <GlobalSearch />
            <LanguageSwitcher />
            <ThemeToggle />
            <Button variant="ghost" size="sm" onClick={signOut}>
              <LogOut className="h-4 w-4 mr-1.5" /> {t("common.signOut")}
            </Button>
          </div>
        </nav>
      </header>

      <section className="container pt-10 pb-8 animate-fade-up">
        <h1 className="text-3xl md:text-4xl font-semibold tracking-tight">
          {greet}, <span className="text-foreground">{name}</span>.
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("dashboard.tagline")}</p>
      </section>

      {/* Today summary — single-glance banner */}
      <section className="container animate-fade-up [animation-delay:40ms]">
        <TodaySummaryBanner />
      </section>

      {/* Stats row — equal-size cells in one paper sheet */}
      <section className="container mt-6 animate-fade-up [animation-delay:80ms]">
        <div className="paper-grid grid md:grid-cols-3">
          <StreakCard />
          <XpCard />
          <StatCard icon={<Target className="h-5 w-5" />} label={t("dashboard.stats.mastery")} value="—" hint={t("dashboard.stats.masteryHint")} />
        </div>
      </section>

      {/* Quick actions — single sheet, action cells inside */}
      <section className="container mt-6 animate-fade-up [animation-delay:160ms]">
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
      </section>

      {/* Widgets — one continuous sheet of paper, divided into cells */}
      <section className="container mt-6 pb-16 animate-fade-up [animation-delay:240ms]">
        <div className="paper-grid grid lg:grid-cols-6">
          {/* Top priority row — what the user needs to act on today */}
          <div className="lg:col-span-2 contents lg:block">
            <StudyPlanWidget />
          </div>
          <div className="lg:col-span-2 contents lg:block">
            <DueTodayWidget />
          </div>
          <div className="lg:col-span-2 contents lg:block">
            <TasksWidget />
          </div>
          {/* Secondary row — context & planning */}
          <div className="paper-cell p-6 lg:col-span-4 h-full min-h-[260px] flex flex-col">
            <div className="flex items-center gap-2 text-sm font-medium">
              <BookOpen className="h-4 w-4 text-primary" /> {t("dashboard.recentNotes")}
            </div>
            <EmptyState text={t("dashboard.recentNotesEmpty")} />
          </div>
          <div className="lg:col-span-2 contents lg:block">
            <UpcomingEventsWidget />
          </div>
          <div className="lg:col-span-2 contents lg:block">
            <WeakestNoteWidget />
          </div>
          <div className="lg:col-span-6 contents lg:block">
            <ChallengesWidget />
          </div>
          {/* Daily wisdom + Invite friends share a row 50/50 */}
          <div className="lg:col-span-3 contents lg:block">
            <PhilosopherQuoteCard />
          </div>
          <div className="lg:col-span-3 contents lg:block">
            <ReferralCard />
          </div>
          {/* Billing takes the long rectangle next to Feedback */}
          <div className="lg:col-span-4 contents lg:block">
            <BillingCard />
          </div>
          <div className="lg:col-span-2 contents lg:block">
            <FeedbackCard />
          </div>
        </div>
      </section>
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
    "group bg-background p-4 text-left text-sm hover:bg-card/60 transition-colors duration-200 block w-full min-h-[104px]";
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
