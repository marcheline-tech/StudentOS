import { Sparkles } from "lucide-react";

const FloatChip = ({ className, label }: { className?: string; label: string }) => (
  <div
    className={`absolute px-3 py-1.5 rounded-full text-[11px] font-medium bg-background/80 backdrop-blur border border-border/60 shadow-sm animate-fade-in ${className}`}
    style={{ animation: "fade-in 600ms ease-out both, jelly-float 5s ease-in-out infinite" }}
  >
    {label}
  </div>
);

const PreviewWelcome = () => (
  <div className="relative h-full w-full overflow-hidden rounded-2xl bg-gradient-to-br from-foreground/[0.04] to-foreground/[0.02] border border-border/60 grid place-items-center">
    <div className="text-center">
      <div className="mx-auto h-20 w-20 rounded-3xl bg-foreground text-background grid place-items-center shadow-xl animate-scale-in">
        <Sparkles className="h-9 w-9" />
      </div>
      <div className="mt-5 text-2xl font-semibold tracking-tight">StudentOS</div>
      <div className="mt-1 text-sm text-muted-foreground">Your AI study system</div>
    </div>
    <FloatChip className="top-6 left-6 [animation-delay:0ms]" label="Notes" />
    <FloatChip className="top-10 right-8 [animation-delay:300ms]" label="Tasks" />
    <FloatChip className="bottom-8 left-10 [animation-delay:600ms]" label="Plan" />
    <FloatChip className="bottom-6 right-6 [animation-delay:900ms]" label="Calendar" />
  </div>
);

export default PreviewWelcome;
