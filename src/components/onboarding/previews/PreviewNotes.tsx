import { Mic } from "lucide-react";

const TypeLine = ({ delay, width }: { delay: number; width: string }) => (
  <div className="h-2 rounded-full bg-foreground/15 overflow-hidden" style={{ width }}>
    <div
      className="h-full bg-foreground/60"
      style={{ width: "0%", animation: `grow 900ms ease-out ${delay}ms forwards` }}
    />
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

export default PreviewNotes;
