import { LayoutDashboard } from "lucide-react";

const PreviewDashboard = () => (
  <div className="relative h-full w-full overflow-hidden rounded-2xl bg-gradient-to-br from-foreground/[0.04] to-foreground/[0.01] border border-border/60 p-5 flex flex-col">
    <div className="flex items-center gap-2 text-xs font-medium text-foreground/80">
      <LayoutDashboard className="h-3.5 w-3.5" /> Dashboard
    </div>

    <div className="mt-4 grid grid-cols-2 gap-2 flex-1">
      {[
        { k: "Streak", v: "12d" },
        { k: "Today", v: "4 tasks" },
        { k: "Next", v: "Bio 14:00" },
        { k: "Weak", v: "Genetics" },
      ].map((c, i) => (
        <div
          key={c.k}
          className="rounded-xl bg-foreground/[0.05] border border-border/60 p-3 flex flex-col justify-between"
          style={{ animation: `pop 0.5s ease-out ${i * 0.1}s both` }}
        >
          <div className="text-[9px] uppercase tracking-wider text-muted-foreground">{c.k}</div>
          <div className="text-base font-semibold text-foreground/90">{c.v}</div>
        </div>
      ))}
    </div>

    <div className="mt-3 text-[10px] text-muted-foreground">Everything, every time you sign in</div>
  </div>
);

export default PreviewDashboard;
