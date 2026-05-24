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
  Check,
  Mic,
  FileText,
  Flame,
  Camera,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";

type Slide = {
  icon: React.ComponentType<{ className?: string }>;
  kicker: string;
  title: string;
  body: string;
  connects?: string;
  cta?: { label: string; to: string };
  Preview: React.ComponentType;
  /** soft tint behind preview card */
  tint: string;
};

/* ---------------- Animated mini-previews (CSS only) ---------------- */

const PreviewWelcome = () => (
  <div className="relative h-full w-full overflow-hidden rounded-2xl bg-gradient-to-br from-foreground/[0.04] to-foreground/[0.02] border border-border/60 grid place-items-center">
    <div className="text-center">
      <div className="mx-auto h-20 w-20 rounded-3xl bg-foreground text-background grid place-items-center shadow-xl animate-scale-in">
        <Sparkles className="h-9 w-9" />
      </div>
      <div className="mt-5 text-2xl font-semibold tracking-tight">StudentOS</div>
      <div className="mt-1 text-sm text-muted-foreground">Your AI study system</div>
    </div>
    {/* floating chips */}
    <FloatChip className="top-6 left-6 [animation-delay:0ms]" label="Notes" />
    <FloatChip className="top-10 right-8 [animation-delay:300ms]" label="Tasks" />
    <FloatChip className="bottom-8 left-10 [animation-delay:600ms]" label="Plan" />
    <FloatChip className="bottom-6 right-6 [animation-delay:900ms]" label="Calendar" />
  </div>
);

const FloatChip = ({ className, label }: { className?: string; label: string }) => (
  <div
    className={`absolute px-3 py-1.5 rounded-full text-[11px] font-medium bg-background/80 backdrop-blur border border-border/60 shadow-sm animate-fade-in ${className}`}
    style={{ animation: "fade-in 600ms ease-out both, jelly-float 5s ease-in-out infinite" }}
  >
    {label}
  </div>
);

const PreviewNotes = () => (
  <div className="relative h-full w-full overflow-hidden rounded-2xl bg-background/60 border border-border/60 p-5 backdrop-blur">
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <Mic className="h-3.5 w-3.5" /> Recording lecture…
      <span className="ml-auto inline-flex items-center gap-1">
        <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-pulse" /> 02:14
      </span>
    </div>
    <div className="mt-3 flex items-end gap-1 h-12">
      {Array.from({ length: 28 }).map((_, i) => (
        <div
          key={i}
          className="flex-1 rounded-full bg-foreground/70"
          style={{
            height: `${20 + Math.abs(Math.sin(i * 0.7)) * 80}%`,
            animation: `wave 1.2s ease-in-out ${i * 60}ms infinite`,
          }}
        />
      ))}
    </div>
    <div className="mt-4 space-y-2">
      <TypeLine delay={0} width="92%" />
      <TypeLine delay={250} width="78%" />
      <TypeLine delay={500} width="85%" />
    </div>
    <div className="mt-4 flex flex-wrap gap-2">
      {["Summary", "Flashcards", "Quiz", "Key terms"].map((t, i) => (
        <span
          key={t}
          className="text-[10px] font-medium px-2 py-1 rounded-full bg-foreground text-background animate-fade-in"
          style={{ animationDelay: `${600 + i * 120}ms` }}
        >
          ✓ {t}
        </span>
      ))}
    </div>
  </div>
);

const TypeLine = ({ delay, width }: { delay: number; width: string }) => (
  <div
    className="h-2 rounded-full bg-foreground/15 overflow-hidden"
    style={{ width }}
  >
    <div
      className="h-full bg-foreground/60"
      style={{ width: "0%", animation: `grow 900ms ease-out ${delay}ms forwards` }}
    />
  </div>
);

const PreviewPlan = () => (
  <div className="h-full w-full rounded-2xl bg-background/60 border border-border/60 p-5 backdrop-blur">
    <div className="flex items-center justify-between text-xs">
      <span className="font-semibold">Calculus midterm</span>
      <span className="text-muted-foreground">in 12 days</span>
    </div>
    <div className="mt-3 grid grid-cols-7 gap-1.5">
      {Array.from({ length: 14 }).map((_, i) => {
        const intensity = [0.15, 0.35, 0.6, 0.85, 0.45, 0.7, 1, 0.55, 0.3, 0.8, 0.9, 0.5, 0.65, 1][i];
        return (
          <div
            key={i}
            className="aspect-square rounded-md bg-foreground"
            style={{
              opacity: 0,
              animation: `pop 500ms ease-out ${i * 60}ms forwards`,
              ['--o' as never]: intensity,
            } as React.CSSProperties}
          />
        );
      })}
    </div>
    <div className="mt-4 space-y-2">
      {["Limits & continuity", "Derivatives drill", "Integrals quiz"].map((t, i) => (
        <div
          key={t}
          className="flex items-center gap-2 text-xs animate-fade-in"
          style={{ animationDelay: `${800 + i * 150}ms` }}
        >
          <div className="h-1.5 w-1.5 rounded-full bg-foreground" />
          <span>{t}</span>
          <span className="ml-auto text-muted-foreground">{30 + i * 10}m</span>
        </div>
      ))}
    </div>
  </div>
);

const PreviewTasks = () => (
  <div className="h-full w-full rounded-2xl bg-background/60 border border-border/60 p-5 backdrop-blur space-y-2">
    {[
      { t: "Review weak topic: Vectors", done: true },
      { t: "Flashcards · Biology unit 3", done: true },
      { t: "Retake quiz: Kinematics", done: false },
      { t: "Read Chapter 7", done: false },
      { t: "Plan block · 45 min", done: false },
    ].map((task, i) => (
      <div
        key={task.t}
        className="flex items-center gap-3 px-3 py-2.5 rounded-xl border border-border/60 bg-background/50 animate-fade-in"
        style={{ animationDelay: `${i * 120}ms` }}
      >
        <div
          className={`h-5 w-5 rounded-md border grid place-items-center transition-all ${
            task.done ? "bg-foreground border-foreground" : "border-foreground/30"
          }`}
          style={task.done ? { animation: `check-pop 400ms ease-out ${i * 120 + 400}ms both` } : undefined}
        >
          {task.done && <Check className="h-3 w-3 text-background" strokeWidth={3} />}
        </div>
        <span className={`text-xs ${task.done ? "line-through text-muted-foreground" : ""}`}>
          {task.t}
        </span>
      </div>
    ))}
  </div>
);

const PreviewCalendar = () => (
  <div className="h-full w-full rounded-2xl bg-background/60 border border-border/60 p-5 backdrop-blur">
    <div className="grid grid-cols-5 gap-2 text-[10px] text-muted-foreground font-medium">
      {["MON", "TUE", "WED", "THU", "FRI"].map((d) => (
        <div key={d} className="text-center">{d}</div>
      ))}
    </div>
    <div className="mt-2 grid grid-cols-5 gap-2 h-56">
      {Array.from({ length: 5 }).map((_, col) => (
        <div key={col} className="relative rounded-lg bg-foreground/[0.03] border border-border/40">
          {col === 0 && <Block top="10%" h="22%" delay={0} label="Lecture" />}
          {col === 0 && <Block top="55%" h="18%" delay={150} label="Study" solid />}
          {col === 1 && <Block top="30%" h="28%" delay={250} label="Study" solid />}
          {col === 2 && <Block top="5%" h="20%" delay={350} label="Lab" />}
          {col === 2 && <Block top="60%" h="25%" delay={450} label="Study" solid />}
          {col === 3 && <Block top="20%" h="18%" delay={550} label="Quiz" solid />}
          {col === 4 && <Block top="15%" h="32%" delay={650} label="Exam prep" solid />}
        </div>
      ))}
    </div>
  </div>
);

const Block = ({
  top, h, delay, label, solid,
}: { top: string; h: string; delay: number; label: string; solid?: boolean }) => (
  <div
    className={`absolute left-1 right-1 rounded-md text-[9px] font-medium px-1.5 py-1 ${
      solid ? "bg-foreground text-background" : "bg-foreground/15 text-foreground"
    }`}
    style={{
      top, height: h, opacity: 0,
      animation: `slide-up 500ms ease-out ${delay}ms forwards`,
    }}
  >
    {label}
  </div>
);

const PreviewSolver = () => (
  <div className="h-full w-full rounded-2xl bg-background/60 border border-border/60 p-5 backdrop-blur">
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <Camera className="h-3.5 w-3.5" /> Snap or paste
    </div>
    <div className="mt-3 rounded-xl bg-foreground/[0.04] border border-border/60 p-3 font-mono text-sm">
      <span className="text-foreground">∫ 3x² dx = </span>
      <span className="inline-block w-2 h-4 align-middle bg-foreground animate-pulse ml-1" />
    </div>
    <div className="mt-3 space-y-2">
      {[
        "Apply power rule: ∫xⁿ dx = xⁿ⁺¹/(n+1)",
        "n = 2 → x³/3",
        "Multiply by 3 → x³",
        "Answer: x³ + C",
      ].map((step, i) => (
        <div
          key={step}
          className="flex items-start gap-2 text-xs animate-fade-in"
          style={{ animationDelay: `${400 + i * 250}ms` }}
        >
          <span className="mt-0.5 h-4 w-4 shrink-0 rounded-full bg-foreground text-background grid place-items-center text-[9px] font-bold">
            {i + 1}
          </span>
          <span>{step}</span>
        </div>
      ))}
    </div>
  </div>
);

const PreviewChallenges = () => (
  <div className="h-full w-full rounded-2xl bg-background/60 border border-border/60 p-5 backdrop-blur">
    <div className="flex items-center gap-3">
      <div className="h-14 w-14 rounded-2xl bg-foreground text-background grid place-items-center">
        <Flame className="h-7 w-7" />
      </div>
      <div>
        <div className="text-2xl font-bold tabular-nums">
          <span style={{ animation: "count 1.5s ease-out" }}>12</span> day streak
        </div>
        <div className="text-xs text-muted-foreground">+340 XP this week</div>
      </div>
    </div>
    <div className="mt-4 space-y-2">
      {[
        { name: "You", xp: 2840, you: true },
        { name: "Alex", xp: 2510 },
        { name: "Sam", xp: 2190 },
      ].map((p, i) => (
        <div
          key={p.name}
          className={`flex items-center gap-3 px-3 py-2 rounded-lg animate-fade-in ${
            p.you ? "bg-foreground text-background" : "bg-foreground/[0.04]"
          }`}
          style={{ animationDelay: `${i * 150}ms` }}
        >
          <span className="text-xs font-bold w-4">{i + 1}</span>
          <span className="text-xs font-medium">{p.name}</span>
          <span className="ml-auto text-xs tabular-nums">{p.xp} XP</span>
        </div>
      ))}
    </div>
  </div>
);

const PreviewDashboard = () => (
  <div className="h-full w-full rounded-2xl bg-background/60 border border-border/60 p-4 backdrop-blur grid grid-cols-3 gap-2">
    {[
      { label: "Streak", value: "12d", big: true },
      { label: "XP", value: "2840" },
      { label: "Tasks", value: "3/5" },
      { label: "Weakest", value: "Vectors", wide: true },
      { label: "Next", value: "Lab · 2pm", wide: true },
    ].map((w, i) => (
      <div
        key={w.label}
        className={`rounded-xl border border-border/60 bg-background/50 p-3 animate-fade-in ${
          w.wide ? "col-span-3" : w.big ? "col-span-1 row-span-1" : ""
        }`}
        style={{ animationDelay: `${i * 100}ms` }}
      >
        <div className="text-[10px] font-semibold tracking-widest uppercase text-muted-foreground">
          {w.label}
        </div>
        <div className="mt-1 text-lg font-semibold tracking-tight">{w.value}</div>
      </div>
    ))}
  </div>
);

/* ---------------- Slides ---------------- */

const SLIDES: Slide[] = [
  {
    icon: Sparkles,
    kicker: "Welcome",
    title: "Your AI study system, in one place.",
    body: "StudentOS turns notes, PDFs and lectures into summaries, quizzes and flashcards — then orchestrates your week around them.",
    Preview: PreviewWelcome,
    tint: "from-brand-lavender/40 to-brand-mint/30",
  },
  {
    icon: BookOpen,
    kicker: "1 · Capture",
    title: "Notes are the brain.",
    body: "Drop in lecture audio, a PDF or your own writing. Every note generates a summary, key terms, flashcards and quizzes you can drill.",
    connects: "Notes feed everything else — weak spots, your study plan, even tomorrow's tasks.",
    cta: { label: "Open Notes", to: "/notes" },
    Preview: PreviewNotes,
    tint: "from-brand-mint/40 to-brand-peach/20",
  },
  {
    icon: Target,
    kicker: "2 · Plan",
    title: "Your Study Plan keeps you on track.",
    body: "Pick an exam date and StudentOS schedules spaced review across your notes — rebalancing automatically when you fall behind.",
    connects: "Pulls from your Notes, writes blocks to Tasks and Calendar.",
    cta: { label: "Open Study Plan", to: "/study-plan" },
    Preview: PreviewPlan,
    tint: "from-brand-peach/40 to-brand-lavender/30",
  },
  {
    icon: ListTodo,
    kicker: "3 · Do",
    title: "Tasks show today's work.",
    body: "Every plan block, quiz to retake and weak topic to revisit lands here as a tickable to-do — so 'what now?' is never a question.",
    connects: "Driven by Study Plan + weakest notes. Completed work feeds your streak and XP.",
    cta: { label: "Open Tasks", to: "/tasks" },
    Preview: PreviewTasks,
    tint: "from-brand-lavender/40 to-brand-mint/30",
  },
  {
    icon: CalendarDays,
    kicker: "4 · Schedule",
    title: "Calendar holds the week.",
    body: "Sync Google Calendar to see classes, deadlines and study blocks together. The plan reshuffles around real life.",
    connects: "Two-way with Study Plan and Tasks.",
    cta: { label: "Open Calendar", to: "/calendar" },
    Preview: PreviewCalendar,
    tint: "from-brand-mint/40 to-brand-lavender/30",
  },
  {
    icon: Wand2,
    kicker: "5 · Unstick",
    title: "Solver explains anything.",
    body: "Snap a photo or paste a question — get a worked solution with steps you can actually follow, not just the answer.",
    connects: "Hard problems can be saved back to Notes for review.",
    cta: { label: "Open Solver", to: "/solver" },
    Preview: PreviewSolver,
    tint: "from-brand-peach/40 to-brand-mint/30",
  },
  {
    icon: Trophy,
    kicker: "6 · Compete",
    title: "Challenges keep momentum.",
    body: "Daily streaks, XP and head-to-head quiz leaderboards turn revision into a game worth showing up for.",
    connects: "XP comes from Notes, Tasks and Study Plan activity.",
    cta: { label: "Open Challenges", to: "/challenges" },
    Preview: PreviewChallenges,
    tint: "from-brand-lavender/40 to-brand-peach/30",
  },
  {
    icon: LayoutDashboard,
    kicker: "Home base",
    title: "The Dashboard ties it all together.",
    body: "Your streak, today's tasks, upcoming events, weakest topic and study plan — all on one screen, every time you sign in.",
    connects: "You're already here. Let's go.",
    Preview: PreviewDashboard,
    tint: "from-brand-mint/40 to-brand-lavender/30",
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

  const finish = () => {
    if (storageKey) {
      try { localStorage.setItem(storageKey, "done"); } catch { /* ignore */ }
    }
    setOpen(false);
  };

  if (!open) return null;

  const slide = SLIDES[index];
  const Icon = slide.icon;
  const Preview = slide.Preview;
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
          className="absolute -top-32 -left-32 h-[55vmax] w-[55vmax] rounded-full opacity-70 blur-3xl"
          style={{
            background: "radial-gradient(circle at 30% 30%, hsl(var(--brand-lavender)/0.9), transparent 60%)",
            animation: "jelly-a 18s ease-in-out infinite",
          }}
        />
        <div
          className="absolute top-1/3 -right-40 h-[60vmax] w-[60vmax] rounded-full opacity-70 blur-3xl"
          style={{
            background: "radial-gradient(circle at 50% 50%, hsl(var(--brand-mint)/0.9), transparent 60%)",
            animation: "jelly-b 22s ease-in-out infinite",
          }}
        />
        <div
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
              <Preview />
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
      `}</style>
    </div>
  );
};
