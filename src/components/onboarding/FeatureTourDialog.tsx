import { useEffect, useMemo, useState } from "react";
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
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

type Slide = {
  icon: React.ComponentType<{ className?: string }>;
  kicker: string;
  title: string;
  body: string;
  connects?: string;
  cta?: { label: string; to: string };
};

const SLIDES: Slide[] = [
  {
    icon: Sparkles,
    kicker: "Welcome",
    title: "Your AI study system, in one place.",
    body: "StudentOS turns notes, PDFs and lectures into summaries, quizzes and flashcards — then orchestrates your week around them.",
  },
  {
    icon: BookOpen,
    kicker: "1 · Capture",
    title: "Notes are the brain.",
    body: "Drop in lecture audio, a PDF or your own writing. Every note generates a summary, key terms, flashcards and quizzes you can drill.",
    connects: "Notes feed everything else — weak spots, your study plan, even tomorrow's tasks.",
    cta: { label: "Open Notes", to: "/notes" },
  },
  {
    icon: Target,
    kicker: "2 · Plan",
    title: "Your Study Plan keeps you on track.",
    body: "Pick an exam date and StudentOS schedules spaced review across your notes — rebalancing automatically when you fall behind.",
    connects: "Pulls from your Notes, writes blocks to Tasks and Calendar.",
    cta: { label: "Open Study Plan", to: "/study-plan" },
  },
  {
    icon: ListTodo,
    kicker: "3 · Do",
    title: "Tasks show today's work.",
    body: "Every plan block, quiz to retake and weak topic to revisit lands here as a tickable to-do — so 'what now?' is never a question.",
    connects: "Driven by Study Plan + weakest notes. Completed work feeds your streak and XP.",
    cta: { label: "Open Tasks", to: "/tasks" },
  },
  {
    icon: CalendarDays,
    kicker: "4 · Schedule",
    title: "Calendar holds the week.",
    body: "Sync Google Calendar to see classes, deadlines and study blocks together. The plan reshuffles around real life.",
    connects: "Two-way with Study Plan and Tasks.",
    cta: { label: "Open Calendar", to: "/calendar" },
  },
  {
    icon: Wand2,
    kicker: "5 · Unstick",
    title: "Solver explains anything.",
    body: "Snap a photo or paste a question — get a worked solution with steps you can actually follow, not just the answer.",
    connects: "Hard problems can be saved back to Notes for review.",
    cta: { label: "Open Solver", to: "/solver" },
  },
  {
    icon: Trophy,
    kicker: "6 · Compete",
    title: "Challenges keep momentum.",
    body: "Daily streaks, XP and head-to-head quiz leaderboards turn revision into a game worth showing up for.",
    connects: "XP comes from Notes, Tasks and Study Plan activity.",
    cta: { label: "Open Challenges", to: "/challenges" },
  },
  {
    icon: LayoutDashboard,
    kicker: "Home base",
    title: "The Dashboard ties it all together.",
    body: "Your streak, today's tasks, upcoming events, weakest topic and study plan — all on one screen, every time you sign in.",
    connects: "You're already here. Let's go.",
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
    // Defer a beat so the dashboard paints first.
    const id = window.setTimeout(() => setOpen(true), 350);
    return () => window.clearTimeout(id);
  }, [loading, user, profile?.onboarded, storageKey]);

  const finish = () => {
    if (storageKey) {
      try {
        localStorage.setItem(storageKey, "done");
      } catch {
        /* ignore */
      }
    }
    setOpen(false);
  };

  const slide = SLIDES[index];
  const Icon = slide.icon;
  const isLast = index === SLIDES.length - 1;
  const isFirst = index === 0;

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) finish();
      }}
    >
      <DialogContent
        className="max-w-2xl p-0 overflow-hidden border-border/60 bg-background/95 backdrop-blur-xl"
        showCloseButton={false}
      >
        <button
          onClick={finish}
          aria-label="Skip tour"
          className="absolute right-4 top-4 z-10 rounded-full p-1.5 text-muted-foreground hover:bg-foreground/5 hover:text-foreground transition-colors"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Progress rail */}
        <div className="h-1 w-full bg-foreground/5">
          <div
            className="h-full bg-foreground transition-[width] duration-500 ease-out"
            style={{ width: `${((index + 1) / SLIDES.length) * 100}%` }}
          />
        </div>

        <div key={index} className="px-8 pt-10 pb-6 animate-fade-in">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-foreground text-background grid place-items-center">
              <Icon className="h-5 w-5" />
            </div>
            <span className="text-[11px] font-semibold tracking-[0.18em] uppercase text-muted-foreground">
              {slide.kicker}
            </span>
          </div>

          <h2 className="mt-6 text-2xl md:text-3xl font-semibold tracking-tight leading-tight">
            {slide.title}
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
            {slide.body}
          </p>

          {slide.connects && (
            <div className="mt-5 rounded-xl border border-border/60 bg-foreground/[0.03] px-4 py-3">
              <div className="text-[10px] font-semibold tracking-[0.16em] uppercase text-muted-foreground/80">
                How it connects
              </div>
              <div className="mt-1 text-sm text-foreground/90">{slide.connects}</div>
            </div>
          )}

          {slide.cta && (
            <button
              onClick={() => {
                finish();
                navigate(slide.cta!.to);
              }}
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-foreground hover:underline underline-offset-4"
            >
              {slide.cta.label} <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Dots */}
        <div className="px-8 pb-2 flex items-center justify-center gap-1.5">
          {SLIDES.map((_, i) => (
            <button
              key={i}
              onClick={() => setIndex(i)}
              aria-label={`Go to slide ${i + 1}`}
              className={`h-1.5 rounded-full transition-all ${
                i === index ? "w-6 bg-foreground" : "w-1.5 bg-foreground/20 hover:bg-foreground/40"
              }`}
            />
          ))}
        </div>

        <div className="px-6 pb-6 pt-3 flex items-center justify-between gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={finish}
            className="text-muted-foreground hover:text-foreground"
          >
            Skip tour
          </Button>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIndex((i) => Math.max(0, i - 1))}
              disabled={isFirst}
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
            {isLast ? (
              <Button size="sm" variant="premium" onClick={finish} className="rounded-full px-5">
                Start studying
              </Button>
            ) : (
              <Button
                size="sm"
                onClick={() => setIndex((i) => Math.min(SLIDES.length - 1, i + 1))}
              >
                Next
                <ArrowRight className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
