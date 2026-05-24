import { Mic } from "lucide-react";

const PreviewNotes = () => (
  <div className="relative h-full w-full overflow-hidden rounded-2xl bg-gradient-to-br from-foreground/[0.04] to-foreground/[0.01] border border-border/60 p-5 flex flex-col">
    <div className="flex items-center gap-2 text-xs font-medium text-foreground/80">
      <span className="h-7 w-7 rounded-full bg-foreground text-background grid place-items-center">
        <Mic className="h-3.5 w-3.5" />
      </span>
      Recording lecture…
      <span className="ml-auto tabular-nums text-muted-foreground">00:12</span>
    </div>

    {/* waveform */}
    <div className="mt-5 flex items-end justify-center gap-1 h-16">
      {Array.from({ length: 28 }).map((_, i) => (
        <span
          key={i}
          className="w-1.5 rounded-full bg-foreground/70 origin-bottom"
          style={{
            height: "100%",
            animation: `wave 1.1s ease-in-out ${i * 0.04}s infinite`,
          }}
        />
      ))}
    </div>

    {/* generated chips */}
    <div className="mt-auto flex flex-wrap gap-1.5">
      {["Summary", "Key terms", "Flashcards", "Quiz"].map((t, i) => (
        <span
          key={t}
          className="text-[10px] px-2 py-1 rounded-full bg-foreground text-background"
          style={{ animation: `pop 0.4s ease-out ${0.4 + i * 0.15}s both` }}
        >
          {t}
        </span>
      ))}
    </div>
  </div>
);

export default PreviewNotes;
