import { CalendarDays } from "lucide-react";

const BLOCKS = [
  { day: 0, top: 10, h: 22, label: "Bio" },
  { day: 1, top: 35, h: 18, label: "Study" },
  { day: 2, top: 18, h: 26, label: "Lect." },
  { day: 3, top: 50, h: 16, label: "Quiz" },
  { day: 4, top: 28, h: 22, label: "Read" },
];

const PreviewCalendar = () => (
  <div className="relative h-full w-full overflow-hidden rounded-2xl bg-gradient-to-br from-foreground/[0.04] to-foreground/[0.01] border border-border/60 p-5 flex flex-col">
    <div className="flex items-center gap-2 text-xs font-medium text-foreground/80">
      <CalendarDays className="h-3.5 w-3.5" /> This week
    </div>

    <div className="mt-4 grid grid-cols-5 gap-2 flex-1">
      {["Mon", "Tue", "Wed", "Thu", "Fri"].map((d, i) => (
        <div key={d} className="relative rounded-lg bg-foreground/[0.04] border border-border/50">
          <div className="absolute top-1 left-0 right-0 text-center text-[9px] font-medium text-muted-foreground">{d}</div>
          {BLOCKS.filter((b) => b.day === i).map((b, k) => (
            <div
              key={k}
              className="absolute left-1 right-1 rounded-md bg-foreground text-background text-[8px] font-medium grid place-items-center px-1"
              style={{
                top: `${b.top}%`,
                height: `${b.h}%`,
                animation: `pop 0.4s ease-out ${0.3 + i * 0.12}s both`,
              }}
            >
              {b.label}
            </div>
          ))}
        </div>
      ))}
    </div>

    <div className="mt-3 text-[10px] text-muted-foreground">Synced with Google Calendar</div>
  </div>
);

export default PreviewCalendar;
