import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { ArrowRight, Sparkles } from "lucide-react";
import { useParallax } from "@/hooks/useParallax";
import { useIsMobile } from "@/hooks/use-mobile";

export const Hero = () => {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const shouldLoadDemoVideo = isMobile === false;
  const { ref: demoRef, offset: demoOffset } = useParallax<HTMLDivElement>(0.08, 36);
  const { ref: glowARef, offset: glowAOffset } = useParallax<HTMLDivElement>(0.22, 80);
  const { ref: glowBRef, offset: glowBOffset } = useParallax<HTMLDivElement>(-0.14, 60);
  return (
    <section className="relative overflow-hidden">
      <div className="container pt-10 pb-20 md:pt-24 md:pb-32 text-center relative">
        {/* Soft white-to-transparent veil behind hero copy so the headline + body
            stays crisp over the darker, busier blob backdrop. Sized to roughly
            the copy block; fades fully at the edges. Hidden in dark mode. */}
        <div
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-4 -translate-x-1/2 -z-10 dark:hidden"
          style={{
            width: "min(880px, 92%)",
            height: 460,
            background:
              "radial-gradient(ellipse 60% 55% at 50% 45%, hsl(var(--background) / 0.78), hsl(var(--background) / 0.45) 55%, transparent 80%)",
            filter: "blur(8px)",
          }}
        />
        <div className="inline-flex items-center gap-2 glass rounded-full px-3 py-1 text-xs text-muted-foreground animate-fade-in">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
          {t("hero.badge")}
        </div>

        <h1 className="mt-5 text-4xl sm:text-5xl md:text-7xl font-semibold tracking-tight leading-[1.05] animate-fade-up">
          {t("hero.titleA")} <span className="text-gradient">{t("hero.titleB")}</span>
        </h1>

        <p className="mt-6 text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto animate-fade-up [animation-delay:80ms]">
          {t("hero.subtitle")}
        </p>
        <p className="mt-3 text-base text-muted-foreground/80 max-w-xl mx-auto animate-fade-up [animation-delay:120ms]">
          {t("hero.supporting")}
        </p>

        <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 animate-fade-up [animation-delay:160ms]">
          <Button asChild size="lg" className="h-12 rounded-full px-7 shadow-elevated sm:h-11">
            <Link to="/auth?mode=signup">
              {t("hero.ctaPrimary")} <ArrowRight className="ml-1.5 h-4 w-4" />
            </Link>
          </Button>
          <Button asChild size="lg" variant="ghost" className="h-12 rounded-full px-7 sm:h-11">
            <a href="#features">{t("hero.ctaSecondary")}</a>
          </Button>
        </div>

        <div
          ref={demoRef}
          className="mt-16 md:mt-20 relative max-w-5xl mx-auto animate-fade-up [animation-delay:240ms] will-change-transform"
          style={{
            transform: isMobile ? "none" : `translate3d(0, ${demoOffset}px, 0)`,
            transition: isMobile ? "none" : "transform 120ms linear",
          }}
        >
          {/* Soft ambient backdrop (existing) */}
          <div className="absolute -inset-6 bg-gradient-to-b from-foreground/5 to-transparent blur-3xl -z-10" />

          {/* Floating glow A — top-left, drifts faster downward */}
          <div
            ref={glowARef}
            aria-hidden
            className="pointer-events-none absolute -top-16 -left-16 md:-top-24 md:-left-24 h-56 w-56 md:h-72 md:w-72 rounded-full -z-10 will-change-transform"
            style={{
              background:
                "radial-gradient(circle at 30% 30%, hsl(var(--brand-lavender) / 0.55), transparent 65%)",
              filter: "blur(40px)",
              transform: `translate3d(0, ${glowAOffset}px, 0)`,
              transition: "transform 140ms linear",
            }}
          />

          {/* Floating glow B — bottom-right, drifts opposite direction (slower) */}
          <div
            ref={glowBRef}
            aria-hidden
            className="pointer-events-none absolute -bottom-20 -right-12 md:-bottom-28 md:-right-20 h-48 w-48 md:h-64 md:w-64 rounded-full -z-10 will-change-transform"
            style={{
              background:
                "radial-gradient(circle at 70% 70%, hsl(var(--brand-mint) / 0.45), transparent 65%)",
              filter: "blur(48px)",
              transform: `translate3d(0, ${glowBOffset}px, 0)`,
              transition: "transform 140ms linear",
            }}
          />

          {/* Tiny accent dot — drifts with glow A for extra depth */}
          <div
            aria-hidden
            className="pointer-events-none absolute top-6 right-10 md:top-10 md:right-16 h-2 w-2 rounded-full bg-foreground/30 -z-10 will-change-transform"
            style={{
              transform: `translate3d(0, ${glowAOffset * 0.6}px, 0)`,
              transition: "transform 140ms linear",
              boxShadow: "0 0 24px 6px hsl(var(--foreground) / 0.15)",
            }}
          />

          <div className="glass-strong rounded-3xl p-2 md:p-3 relative">
            {shouldLoadDemoVideo ? (
              <video
                src="/hero-demo.mp4"
                poster="/hero-demo-poster-1280.webp"
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                aria-label="StudentOS note generation demo"
                className="w-full h-auto rounded-2xl object-cover aspect-video bg-foreground/5"
              />
            ) : (
              <picture>
                <source srcSet="/hero-demo-poster-640.webp" type="image/webp" media="(max-width: 767px)" />
                <source srcSet="/hero-demo-poster-1280.webp" type="image/webp" />
                <img
                  src="/hero-demo-poster.jpg"
                  alt="StudentOS note generation demo"
                  width={1280}
                  height={720}
                  loading="lazy"
                  decoding="async"
                  fetchPriority="low"
                  className="w-full h-auto rounded-2xl object-cover aspect-video bg-foreground/5"
                />
              </picture>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
