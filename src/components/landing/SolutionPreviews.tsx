import { cn } from "@/lib/utils";
import { Search, Sparkles, Send, Check, X, Flame } from "lucide-react";

/**
 * Mini illustrations for the Solution carousel.
 * Each preview animates subtly when `active` is true.
 * Built from the design system — no external assets required.
 */

type Props = { active: boolean };

const Frame = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <div
    className={cn(
      "relative h-40 md:h-44 w-full rounded-2xl border border-border/60 bg-gradient-to-br from-muted/60 to-background overflow-hidden",
      className
    )}
  >
    {children}
  </div>
);

/* 1. Notes Hub — sidebar of subjects + a list of notes */
export const NotesHubPreview = ({ active }: Props) => (
  <Frame>
    <div className="absolute inset-2 grid grid-cols-[34%_1fr] gap-2">
      {/* Sidebar */}
      <div className="rounded-lg bg-card/80 border border-border/60 p-2 flex flex-col gap-1.5">
        {["📘 Biology", "🧪 Chemistry", "📐 Math", "📜 History"].map((s, i) => (
          <div
            key={s}
            className={cn(
              "text-[9px] px-1.5 py-1 rounded-md truncate transition-colors",
              i === 0 ? "bg-foreground text-background" : "text-muted-foreground"
            )}
          >
            {s}
          </div>
        ))}
      </div>
      {/* Notes list */}
      <div className="rounded-lg bg-card/80 border border-border/60 p-2 flex flex-col gap-1.5">
        <div className="flex items-center gap-1 px-1.5 py-1 rounded-md bg-muted/70">
          <Search className="h-2.5 w-2.5 text-muted-foreground" />
          <div className="h-1 flex-1 rounded bg-foreground/10" />
        </div>
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className={cn(
              "rounded-md border border-border/50 p-1.5 transition-all",
              active && "animate-fade-in"
            )}
            style={{ animationDelay: `${i * 120}ms` }}
          >
            <div className="h-1 w-3/4 rounded bg-foreground/40" />
            <div className="mt-1 h-1 w-1/2 rounded bg-foreground/15" />
          </div>
        ))}
      </div>
    </div>
  </Frame>
);

/* 2. AI Study Pack — flashcard + quiz chip + summary lines */
export const StudyPackPreview = ({ active }: Props) => (
  <Frame>
    <div className="absolute inset-3 grid grid-cols-2 gap-2">
      {/* Flashcard */}
      <div
        className={cn(
          "rounded-lg bg-card border border-border/70 p-2 flex flex-col justify-between shadow-soft transition-transform duration-700",
          active && "[transform:rotateY(0deg)]"
        )}
        style={{ perspective: "600px" }}
      >
        <div className="text-[8px] uppercase tracking-wider text-muted-foreground">Flashcard</div>
        <div className="text-[10px] font-semibold text-foreground leading-tight">
          What is photosynthesis?
        </div>
        <div className="flex gap-1">
          <div className="h-1.5 w-6 rounded-full bg-foreground/15" />
          <div className="h-1.5 w-6 rounded-full bg-foreground" />
          <div className="h-1.5 w-6 rounded-full bg-foreground/15" />
        </div>
      </div>
      {/* Quiz + summary */}
      <div className="flex flex-col gap-1.5">
        <div className="rounded-lg bg-card border border-border/70 p-1.5">
          <div className="text-[8px] text-muted-foreground mb-1">Quick quiz</div>
          {["A. Light", "B. Water", "C. Both"].map((opt, i) => (
            <div
              key={opt}
              className={cn(
                "flex items-center gap-1 text-[9px] px-1 py-0.5 rounded transition-colors",
                i === 2 && active ? "bg-foreground text-background" : "text-muted-foreground"
              )}
            >
              <div className="h-1.5 w-1.5 rounded-full border border-current" />
              {opt}
            </div>
          ))}
        </div>
        <div className="rounded-lg bg-card border border-border/70 p-1.5 flex-1 flex flex-col gap-1">
          <div className="flex items-center gap-1">
            <Sparkles className="h-2 w-2 text-foreground" />
            <div className="text-[8px] text-muted-foreground">Summary</div>
          </div>
          <div className="h-1 w-full rounded bg-foreground/15" />
          <div className="h-1 w-3/4 rounded bg-foreground/15" />
        </div>
      </div>
    </div>
  </Frame>
);

/* 3. AI Tutor — chat bubbles */
export const TutorPreview = ({ active }: Props) => (
  <Frame>
    <div className="absolute inset-3 flex flex-col justify-end gap-1.5">
      <div
        className={cn(
          "self-end max-w-[70%] rounded-xl rounded-br-sm bg-foreground text-background px-2 py-1 text-[10px] transition-all",
          active ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2"
        )}
        style={{ transitionDelay: "100ms", transitionDuration: "500ms" }}
      >
        Explain mitosis simply
      </div>
      <div
        className={cn(
          "self-start max-w-[80%] rounded-xl rounded-bl-sm bg-card border border-border/60 px-2 py-1.5 text-[10px] text-foreground transition-all",
          active ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2"
        )}
        style={{ transitionDelay: "500ms", transitionDuration: "500ms" }}
      >
        It's how one cell splits into two identical copies — like a perfect clone.
      </div>
      <div className="mt-1 flex items-center gap-1.5 rounded-xl bg-card border border-border/60 px-2 py-1.5">
        <div className="h-1 flex-1 rounded bg-foreground/10" />
        <div className="h-5 w-5 rounded-md bg-foreground grid place-items-center">
          <Send className="h-2.5 w-2.5 text-background" />
        </div>
      </div>
    </div>
  </Frame>
);

/* 4. Study Planner — week calendar with study blocks */
export const PlannerPreview = ({ active }: Props) => {
  const days = ["M", "T", "W", "T", "F", "S", "S"];
  const blocks = [
    { day: 0, top: 4, h: 18, label: "Bio" },
    { day: 1, top: 28, h: 14, label: "Math" },
    { day: 3, top: 8, h: 22, label: "Hist" },
    { day: 4, top: 36, h: 12, label: "Chem" },
    { day: 6, top: 18, h: 16, label: "Rev" },
  ];
  return (
    <Frame>
      <div className="absolute inset-2 rounded-lg bg-card/80 border border-border/60 p-2">
        <div className="grid grid-cols-7 gap-1 mb-1">
          {days.map((d, i) => (
            <div
              key={i}
              className={cn(
                "text-[8px] text-center font-medium",
                i === 2 ? "text-foreground" : "text-muted-foreground"
              )}
            >
              {d}
            </div>
          ))}
        </div>
        <div className="relative grid grid-cols-7 gap-1 h-[68%]">
          {days.map((_, i) => (
            <div key={i} className="rounded bg-muted/40 border border-border/30" />
          ))}
          {blocks.map((b, i) => (
            <div
              key={i}
              className={cn(
                "absolute rounded text-[7px] font-medium px-1 py-0.5 truncate transition-all",
                i % 2 === 0 ? "bg-foreground text-background" : "bg-foreground/20 text-foreground",
                active ? "opacity-100 scale-100" : "opacity-0 scale-95"
              )}
              style={{
                left: `calc(${(b.day / 7) * 100}% + 2px)`,
                width: `calc(${100 / 7}% - 4px)`,
                top: `${b.top}%`,
                height: `${b.h}%`,
                transitionDelay: `${i * 90}ms`,
                transitionDuration: "450ms",
              }}
            >
              {b.label}
            </div>
          ))}
        </div>
      </div>
    </Frame>
  );
};

/* 5. Test Yourself — quiz result with progress + streak */
export const TestPreview = ({ active }: Props) => (
  <Frame>
    <div className="absolute inset-3 flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <div className="text-[9px] font-semibold text-foreground">Quiz · Biology</div>
        <div className="flex items-center gap-0.5 text-[9px] text-foreground">
          <Flame className="h-2.5 w-2.5" />
          <span>7</span>
        </div>
      </div>
      <div className="rounded-lg bg-card border border-border/70 p-2 flex-1 flex flex-col gap-1.5">
        {[
          { label: "Cell structure", correct: true },
          { label: "Mitosis stages", correct: true },
          { label: "Photosynthesis", correct: false },
        ].map((q, i) => (
          <div
            key={q.label}
            className={cn(
              "flex items-center justify-between text-[9px] px-1.5 py-1 rounded-md bg-muted/60 transition-all",
              active ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-2"
            )}
            style={{ transitionDelay: `${i * 120}ms`, transitionDuration: "450ms" }}
          >
            <span className="text-foreground">{q.label}</span>
            <div
              className={cn(
                "h-3 w-3 rounded-full grid place-items-center",
                q.correct ? "bg-foreground text-background" : "bg-muted-foreground/30 text-foreground"
              )}
            >
              {q.correct ? <Check className="h-2 w-2" /> : <X className="h-2 w-2" />}
            </div>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-1.5">
        <div className="text-[9px] text-muted-foreground">Score</div>
        <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
          <div
            className="h-full bg-foreground transition-all duration-700"
            style={{ width: active ? "67%" : "0%" }}
          />
        </div>
        <div className="text-[9px] font-semibold text-foreground">67%</div>
      </div>
    </div>
  </Frame>
);
