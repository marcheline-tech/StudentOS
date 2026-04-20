import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { ArrowRight, Sparkles } from "lucide-react";
import { useParallax } from "@/hooks/useParallax";

export const Hero = () => {
  const { t } = useTranslation();
  const { ref: demoRef, offset: demoOffset } = useParallax<HTMLDivElement>(0.08, 36);
  return (
    <section className="relative overflow-hidden">
      <div className="container pt-16 pb-24 md:pt-24 md:pb-32 text-center">
        <div className="inline-flex items-center gap-2 glass rounded-full px-3 py-1 text-xs text-muted-foreground animate-fade-in">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
          {t("hero.badge")}
        </div>

        <h1 className="mt-6 text-5xl md:text-7xl font-semibold tracking-tight leading-[1.05] animate-fade-up">
          {t("hero.titleA")} <span className="text-gradient">{t("hero.titleB")}</span>
        </h1>

        <p className="mt-6 text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto animate-fade-up [animation-delay:80ms]">
          {t("hero.subtitle")}
        </p>
        <p className="mt-3 text-base text-muted-foreground/80 max-w-xl mx-auto animate-fade-up [animation-delay:120ms]">
          {t("hero.supporting")}
        </p>

        <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-3 animate-fade-up [animation-delay:160ms]">
          <Button asChild size="lg" className="rounded-full px-7 shadow-elevated">
            <Link to="/auth?mode=signup">
              {t("hero.ctaPrimary")} <ArrowRight className="ml-1.5 h-4 w-4" />
            </Link>
          </Button>
          <Button asChild size="lg" variant="ghost" className="rounded-full px-7">
            <a href="#features">{t("hero.ctaSecondary")}</a>
          </Button>
        </div>

        <div
          ref={demoRef}
          className="mt-16 md:mt-20 relative max-w-5xl mx-auto animate-fade-up [animation-delay:240ms] will-change-transform"
          style={{
            transform: `translate3d(0, ${demoOffset}px, 0)`,
            transition: "transform 120ms linear",
          }}
        >
          <div className="absolute -inset-6 bg-gradient-to-b from-foreground/5 to-transparent blur-3xl -z-10" />
          <div className="glass-strong rounded-3xl p-2 md:p-3">
            <video
              src="/hero-demo.mp4"
              poster="/hero-demo-poster.jpg"
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              aria-label="StudentOS note generation demo"
              className="w-full h-auto rounded-2xl object-cover aspect-video bg-foreground/5"
            />
          </div>
        </div>
      </div>
    </section>
  );
};
