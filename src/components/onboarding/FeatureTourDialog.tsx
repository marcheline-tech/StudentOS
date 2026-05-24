import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ComponentType, type LazyExoticComponent } from "react";
import { useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  BookOpen,
  Target,
  ListTodo,
  CalendarDays,
  Wand2,
  Trophy,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { SpotlightAppFrame, type SpotlightKey } from "./SpotlightAppFrame";

/* ----- Lazy preview chunks: each step's preview is its own bundle, ----- */
/* ----- only fetched when the slide becomes visible. ------------------- */

type PreviewLoader = () => Promise<{ default: ComponentType }>;

const previewLoaders: PreviewLoader[] = [
  () => import("./previews/PreviewWelcome"),
  () => import("./previews/PreviewNotes"),
  () => import("./previews/PreviewPlan"),
  () => import("./previews/PreviewTasks"),
  () => import("./previews/PreviewCalendar"),
  () => import("./previews/PreviewSolver"),
  () => import("./previews/PreviewChallenges"),
  () => import("./previews/PreviewDashboard"),
];

// Memoize so React.lazy doesn't recreate on every render.
const lazyPreviews: LazyExoticComponent<ComponentType>[] = previewLoaders.map((loader) => lazy(loader));

type Slide = {
  icon: ComponentType<{ className?: string }>;
  kicker: string;
  title: string;
  body: string;
  connects?: string;
  cta?: { label: string; to: string };
  /** soft tint behind preview card */
  tint: string;
  /** which sidebar item this step points to (null = no spotlight, e.g. welcome) */
  spotlight: SpotlightKey;
};

const PreviewSkeleton = () => (
  <div className="h-full w-full rounded-2xl bg-foreground/[0.03] border border-border/60 animate-pulse" />
);

/* ---------------- Slides ---------------- */

const SLIDES: Slide[] = [
  {
    icon: Sparkles,
    kicker: "Welcome",
    title: "Your AI study system, in one place.",
    body: "StudentOS turns notes, PDFs and lectures into summaries, quizzes and flashcards — then orchestrates your week around them.",
    tint: "from-brand-lavender/40 to-brand-mint/30",
    spotlight: null,
  },
  {
    icon: BookOpen,
    kicker: "1 · Capture",
    title: "Notes are the brain.",
    body: "Drop in lecture audio, a PDF or your own writing. Every note generates a summary, key terms, flashcards and quizzes you can drill.",
    connects: "Notes feed everything else — weak spots, your study plan, even tomorrow's tasks.",
    cta: { label: "Open Notes", to: "/notes" },
    tint: "from-brand-mint/40 to-brand-peach/20",
    spotlight: "notes",
  },
  {
    icon: Target,
    kicker: "2 · Plan",
    title: "Your Study Plan keeps you on track.",
    body: "Pick an exam date and StudentOS schedules spaced review across your notes — rebalancing automatically when you fall behind.",
    connects: "Pulls from your Notes, writes blocks to Tasks and Calendar.",
    cta: { label: "Open Study Plan", to: "/study-plan" },
    tint: "from-brand-peach/40 to-brand-lavender/30",
    spotlight: "plan",
  },
  {
    icon: ListTodo,
    kicker: "3 · Do",
    title: "Tasks show today's work.",
    body: "Every plan block, quiz to retake and weak topic to revisit lands here as a tickable to-do — so 'what now?' is never a question.",
    connects: "Driven by Study Plan + weakest notes. Completed work feeds your streak and XP.",
    cta: { label: "Open Tasks", to: "/tasks" },
    tint: "from-brand-lavender/40 to-brand-mint/30",
    spotlight: "tasks",
  },
  {
    icon: CalendarDays,
    kicker: "4 · Schedule",
    title: "Calendar holds the week.",
    body: "Sync Google Calendar to see classes, deadlines and study blocks together. The plan reshuffles around real life.",
    connects: "Two-way with Study Plan and Tasks.",
    cta: { label: "Open Calendar", to: "/calendar" },
    tint: "from-brand-mint/40 to-brand-lavender/30",
    spotlight: "calendar",
  },
  {
    icon: Wand2,
    kicker: "5 · Unstick",
    title: "Solver explains anything.",
    body: "Snap a photo or paste a question — get a worked solution with steps you can actually follow, not just the answer.",
    connects: "Hard problems can be saved back to Notes for review.",
    cta: { label: "Open Solver", to: "/solver" },
    tint: "from-brand-peach/40 to-brand-mint/30",
    spotlight: "solver",
  },
  {
    icon: Trophy,
    kicker: "6 · Compete",
    title: "Challenges keep momentum.",
    body: "Daily streaks, XP and head-to-head quiz leaderboards turn revision into a game worth showing up for.",
    connects: "XP comes from Notes, Tasks and Study Plan activity.",
    cta: { label: "Open Challenges", to: "/challenges" },
    tint: "from-brand-lavender/40 to-brand-peach/30",
    spotlight: "challenges",
  },
  {
    icon: LayoutDashboard,
    kicker: "Home base",
    title: "The Dashboard ties it all together.",
    body: "Your streak, today's tasks, upcoming events, weakest topic and study plan — all on one screen, every time you sign in.",
    connects: "You're already here. Let's go.",
    tint: "from-brand-mint/40 to-brand-lavender/30",
    spotlight: "dashboard",
  },
];

const STORAGE_PREFIX = "studentos.featureTour.v1.";

export const FeatureTourDialog = () => {
  const { user, profile, loading } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);

  const storageKey = useMemo(
    () => (user ? `${STORAGE_PREFIX}${user.id}` : null),
    [user],
  );

  useEffect(() => {
    if (loading || !user || !storageKey) return;
    if (!profile?.onboarded) return;
    try {
      if (localStorage.getItem(storageKey) === "done") return;
    } catch {
      return;
    }
    const id = window.setTimeout(() => setOpen(true), 350);
    return () => window.clearTimeout(id);
  }, [loading, user, profile?.onboarded, storageKey]);

  // Lock body scroll while open
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  // Keyboard navigation
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
      else if (e.key === "ArrowRight") setIndex((i) => Math.min(SLIDES.length - 1, i + 1));
      else if (e.key === "ArrowLeft") setIndex((i) => Math.max(0, i - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Prefetch the next slide's preview chunk so the user never waits.
  useEffect(() => {
    if (!open) return;
    const next = previewLoaders[index + 1];
    if (!next) return;
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number };
    const run = () => { void next(); };
    if (typeof w.requestIdleCallback === "function") {
      w.requestIdleCallback(run);
    } else {
      window.setTimeout(run, 200);
    }
  }, [open, index]);

  const finish = () => {
    if (storageKey) {
      try { localStorage.setItem(storageKey, "done"); } catch { /* ignore */ }
    }
    setOpen(false);
  };

  if (!open) return null;

  const slide = SLIDES[index];
  const Icon = slide.icon;
  const Preview = lazyPreviews[index];
  const isLast = index === SLIDES.length - 1;
  const isFirst = index === 0;

  return (
    <div
      className="fixed inset-0 z-[100] animate-fade-in"
      role="dialog"
      aria-modal="true"
    >
      {/* Jelly background — fullscreen, no click-through to app */}
      <div className="absolute inset-0 overflow-hidden bg-background">
        <div
          data-tour-jelly
          className="absolute -top-32 -left-32 h-[55vmax] w-[55vmax] rounded-full opacity-70 blur-3xl"
          style={{
            background: "radial-gradient(circle at 30% 30%, hsl(var(--brand-lavender)/0.9), transparent 60%)",
            animation: "jelly-a 18s ease-in-out infinite",
          }}
        />
        <div
          data-tour-jelly
          className="absolute top-1/3 -right-40 h-[60vmax] w-[60vmax] rounded-full opacity-70 blur-3xl"
          style={{
            background: "radial-gradient(circle at 50% 50%, hsl(var(--brand-mint)/0.9), transparent 60%)",
            animation: "jelly-b 22s ease-in-out infinite",
          }}
        />
        <div
          data-tour-jelly
          className="absolute -bottom-40 left-1/4 h-[55vmax] w-[55vmax] rounded-full opacity-60 blur-3xl"
          style={{
            background: "radial-gradient(circle at 50% 50%, hsl(var(--brand-peach)/0.9), transparent 60%)",
            animation: "jelly-c 26s ease-in-out infinite",
          }}
        />
        {/* grain veil */}
        <div className="absolute inset-0 bg-background/30 backdrop-blur-2xl" />
      </div>

      {/* Close */}
      <button
        onClick={finish}
        aria-label="Close tour"
        className="absolute top-5 right-5 z-10 h-10 w-10 rounded-full bg-background/70 backdrop-blur border border-border/60 grid place-items-center hover:bg-background transition"
      >
        <X className="h-4 w-4" />
      </button>

      {/* Top progress rail */}
      <div className="absolute top-0 left-0 right-0 h-1 bg-foreground/5 z-10">
        <div
          className="h-full bg-foreground transition-[width] duration-500 ease-out"
          style={{ width: `${((index + 1) / SLIDES.length) * 100}%` }}
        />
      </div>

      {/* Content */}
      <div className="relative h-full w-full flex flex-col">
        <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-10 px-6 md:px-16 pt-14 md:pt-16 pb-28 max-w-[1400px] w-full mx-auto items-center">
          {/* Left: copy */}
          <div key={`copy-${index}`} className="animate-fade-in">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-2xl bg-foreground text-background grid place-items-center shadow-lg">
                <Icon className="h-5 w-5" />
              </div>
              <span className="text-[11px] font-semibold tracking-[0.22em] uppercase text-muted-foreground">
                {slide.kicker}
              </span>
            </div>
            <h2 className="mt-6 text-4xl md:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.05]">
              {slide.title}
            </h2>
            <p className="mt-5 text-base md:text-lg leading-relaxed text-muted-foreground max-w-xl">
              {slide.body}
            </p>
            {slide.connects && (
              <div className="mt-6 rounded-2xl border border-border/60 bg-background/60 backdrop-blur px-5 py-4 max-w-xl">
                <div className="text-[10px] font-semibold tracking-[0.18em] uppercase text-muted-foreground/80">
                  How it connects
                </div>
                <div className="mt-1.5 text-sm text-foreground/90">{slide.connects}</div>
              </div>
            )}
            {slide.cta && (
              <button
                onClick={() => { finish(); navigate(slide.cta!.to); }}
                className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-foreground hover:underline underline-offset-4"
              >
                {slide.cta.label} <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Right: animated preview card */}
          <div key={`preview-${index}`} className="relative aspect-[4/3] md:aspect-auto md:h-[min(70vh,560px)] animate-scale-in">
            {/* tinted glow behind card */}
            <div
              className={`absolute -inset-6 rounded-[2rem] bg-gradient-to-br ${slide.tint} blur-2xl opacity-80`}
            />
            <div className="relative h-full w-full rounded-[1.75rem] bg-background/40 backdrop-blur-xl border border-border/60 shadow-2xl p-4 md:p-6">
              <Suspense fallback={<PreviewSkeleton />}>
                <Preview />
              </Suspense>
              <SpotlightAppFrame activeKey={slide.spotlight} />
            </div>
          </div>
        </div>

        {/* Bottom control bar */}
        <div className="absolute bottom-0 left-0 right-0 px-6 md:px-16 pb-6 md:pb-8">
          <div className="mx-auto max-w-[1400px] flex items-center justify-between gap-4">
            <Button variant="ghost" size="sm" onClick={finish} className="text-muted-foreground hover:text-foreground">
              Skip tour
            </Button>

            <div className="flex items-center gap-1.5">
              {SLIDES.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setIndex(i)}
                  aria-label={`Go to slide ${i + 1}`}
                  className={`h-1.5 rounded-full transition-all ${
                    i === index ? "w-8 bg-foreground" : "w-1.5 bg-foreground/25 hover:bg-foreground/50"
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIndex((i) => Math.max(0, i - 1))}
                disabled={isFirst}
                className="rounded-full bg-background/70 backdrop-blur"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
              {isLast ? (
                <Button size="sm" variant="premium" onClick={finish} className="rounded-full px-5">
                  Start studying
                </Button>
              ) : (
                <Button
                  size="sm"
                  onClick={() => setIndex((i) => Math.min(SLIDES.length - 1, i + 1))}
                  className="rounded-full px-5"
                >
                  Next
                  <ArrowRight className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Local keyframes (scoped to this component) */}
      <style>{`
        @keyframes jelly-a {
          0%, 100% { transform: translate(0,0) scale(1); }
          33% { transform: translate(8vw, 6vh) scale(1.1); }
          66% { transform: translate(-4vw, 10vh) scale(0.95); }
        }
        @keyframes jelly-b {
          0%, 100% { transform: translate(0,0) scale(1); }
          50% { transform: translate(-10vw, -6vh) scale(1.12); }
        }
        @keyframes jelly-c {
          0%, 100% { transform: translate(0,0) scale(1); }
          50% { transform: translate(6vw, -8vh) scale(1.08); }
        }
        @keyframes jelly-float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-8px); }
        }
        @keyframes wave {
          0%, 100% { transform: scaleY(0.4); }
          50% { transform: scaleY(1); }
        }
        @keyframes grow {
          from { width: 0%; }
          to { width: 100%; }
        }
        @keyframes pop {
          from { opacity: 0; transform: scale(0.6); }
          to { opacity: var(--o, 1); transform: scale(1); }
        }
        @keyframes check-pop {
          0% { transform: scale(0.4); }
          60% { transform: scale(1.2); }
          100% { transform: scale(1); }
        }
        @keyframes slide-up {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes count {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @media (prefers-reduced-motion: reduce) {
          /* Freeze the jelly blobs and any pulsing/spotlight effects;
             keep instant fades so layout still appears. */
          [data-tour-jelly] { animation: none !important; }
          .animate-fade-in,
          .animate-scale-in,
          .animate-pulse { animation: none !important; }
          *, *::before, *::after {
            transition-duration: 0.001ms !important;
            animation-duration: 0.001ms !important;
            animation-iteration-count: 1 !important;
          }
        }
      `}</style>
    </div>
  );
};
