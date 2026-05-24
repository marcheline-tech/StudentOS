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

export default PreviewCalendar;
