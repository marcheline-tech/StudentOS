import { Camera } from "lucide-react";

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

export default PreviewSolver;
