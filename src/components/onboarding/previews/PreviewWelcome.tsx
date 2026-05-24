import { Sparkles } from "lucide-react";

const PreviewWelcome = () => (
  <div className="relative h-full w-full grid place-items-center overflow-hidden rounded-2xl bg-gradient-to-br from-foreground/[0.04] to-foreground/[0.01] border border-border/60">
    <div className="text-center" style={{ animation: "slide-up 0.6s ease-out both" }}>
      <div className="mx-auto h-16 w-16 rounded-2xl bg-foreground text-background grid place-items-center shadow-xl" style={{ animation: "jelly-float 4s ease-in-out infinite" }}>
        <Sparkles className="h-7 w-7" />
      </div>
      <div className="mt-5 text-sm font-medium tracking-wide text-foreground/80">Welcome to StudentOS</div>
      <div className="mt-1 text-xs text-muted-foreground">Let's take a quick tour</div>
    </div>
  </div>
);

export default PreviewWelcome;
