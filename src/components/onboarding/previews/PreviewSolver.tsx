import { Wand2 } from "lucide-react";

const STEPS = ["Identify variables", "Apply formula", "Simplify", "Answer: 42"];

const PreviewSolver = () => (
  <div className="relative h-full w-full overflow-hidden rounded-2xl bg-gradient-to-br from-foreground/[0.04] to-foreground/[0.01] border border-border/60 p-5 flex flex-col">
    <div className="flex items-center gap-2 text-xs font-medium text-foreground/80">
      <Wand2 className="h-3.5 w-3.5" /> Solver
    </div>

    <div
      className="mt-4 rounded-lg bg-foreground/[0.05] border border-border/60 px-3 py-2 text-xs font-mono text-foreground/80"
      style={{ animation: "slide-up 0.5s ease-out both" }}
    >
      Solve: 3x + 6 = 132
    </div>

    <ol className="mt-3 space-y-1.5">
      {STEPS.map((s, i) => (
        <li
          key={s}
          className="flex items-center gap-2 text-xs text-foreground/85"
          style={{ animation: `slide-up 0.5s ease-out ${0.5 + i * 0.2}s both` }}
        >
          <span className="h-4 w-4 rounded-full bg-foreground text-background grid place-items-center text-[9px] font-semibold">
            {i + 1}
          </span>
          {s}
        </li>
      ))}
    </ol>

    <div className="mt-auto text-[10px] text-muted-foreground">Save tricky problems back to Notes</div>
  </div>
);

export default PreviewSolver;
