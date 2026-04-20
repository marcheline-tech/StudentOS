import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import { useParallax } from "@/hooks/useParallax";
import { cn } from "@/lib/utils";

export const FinalCta = () => {
  const { t } = useTranslation();
  const { ref, revealed } = useScrollReveal<HTMLDivElement>();
  const { ref: bannerRef, offset: bannerOffset } = useParallax<HTMLDivElement>(0.06, 28);
  const { ref: glowRef, offset: glowOffset } = useParallax<HTMLDivElement>(0.18, 60);
  return (
    <section ref={ref} className={cn("container py-20 md:py-28 reveal", revealed && "is-visible")}>
      <div
        ref={bannerRef}
        className="relative overflow-hidden rounded-3xl bg-primary text-primary-foreground p-10 md:p-16 text-center shadow-elevated will-change-transform"
        style={{
          transform: `translate3d(0, ${bannerOffset}px, 0)`,
          transition: "transform 120ms linear",
        }}
      >
        <div
          ref={glowRef}
          className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_top,hsl(var(--primary-foreground)),transparent_60%)] will-change-transform"
          style={{
            transform: `translate3d(0, ${glowOffset}px, 0)`,
            transition: "transform 120ms linear",
          }}
        />
        <div className="relative max-w-2xl mx-auto">
          <h2 className="text-4xl md:text-5xl font-semibold tracking-tight">
            {t("finalCta.title")}
          </h2>
          <p className="mt-4 text-lg opacity-85">{t("finalCta.subtitle")}</p>
          <Button
            asChild
            size="lg"
            variant="secondary"
            className="mt-8 rounded-full px-7 bg-white text-neutral-900 hover:bg-white hover:text-neutral-900"
          >
            <Link to="/auth?mode=signup">
              {t("finalCta.button")} <ArrowRight className="ml-1.5 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
};
