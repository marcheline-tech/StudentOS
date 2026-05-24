import { Target } from "lucide-react";

const PreviewPlan = () => (
  <div className="relative h-full w-full overflow-hidden rounded-2xl bg-gradient-to-br from-foreground/[0.04] to-foreground/[0.01] border border-border/60 p-5 flex flex-col">
    <div className="flex items-center gap-2 text-xs font-medium text-foreground/80">
      <Target className="h-3.5 w-3.5" /> Study Plan · 14 days to exam
    </div>

    <div className="mt-4 space-y-2">
      {["Topic 1 · Intro", "Topic 2 · Cell biology", "Topic 3 · Genetics", "Review · Quiz"].map((t, i) => (
        <div
          key={t}
          className="flex items-center gap-3"
          style={{ animation: `slide-up 0.5s ease-out ${i * 0.12}s both` }}
        >
          <div className="text-[10px] tabular-nums text-muted-foreground w-10">Day {i + 1}</div>
          <div className="flex-1 h-2 rounded-full bg-foreground/10 overflow-hidden">
            <div
              className="h-full bg-foreground rounded-full"
              style={{ animation: `grow 1.2s ease-out ${0.4 + i * 0.15}s both`, width: `${30 + i * 18}%` }}
            />
          </div>
        </div>
      ))}
    </div>

    <div className="mt-auto text-[10px] text-muted-foreground">Auto-rebalances if you fall behind</div>
  </div>
);

export default PreviewPlan;
