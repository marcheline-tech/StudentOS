import { useTranslation } from "react-i18next";
import { FileX, Compass, Clock } from "lucide-react";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import { cn } from "@/lib/utils";
import { HeadingVeil } from "./HeadingVeil";

const ITEMS = [
  { key: "messy", icon: FileX },
  { key: "focus", icon: Compass },
  { key: "slow", icon: Clock },
] as const;

export const Problem = () => {
  const { t } = useTranslation();
  const { ref, revealed } = useScrollReveal<HTMLDivElement>({
    threshold: 0.25,
    rootMargin: "0px 0px -10% 0px",
  });
  return (
    <section className="container py-20 md:py-28">
      <div ref={ref} className={cn("reveal", revealed && "is-visible")}>
        <div className="relative text-center max-w-2xl mx-auto">
          <HeadingVeil />
          <h2 className="text-4xl md:text-5xl font-semibold tracking-tight">
            {t("problem.title")}
          </h2>

          {/* Animated accent line — draws across before cards stagger in */}
          <div className="relative mx-auto mt-6 h-px w-24 overflow-hidden">
            <div
              className={cn(
                "absolute inset-y-0 left-0 bg-gradient-to-r from-transparent via-foreground/60 to-transparent transition-[width] ease-[cubic-bezier(0.22,1,0.36,1)]",
                revealed ? "w-full" : "w-0"
              )}
              style={{
                transitionDuration: "900ms",
                transitionDelay: revealed ? "150ms" : "0ms",
              }}
            />
          </div>

          <p className="mt-5 text-lg text-muted-foreground">{t("problem.subtitle")}</p>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-3 max-w-5xl mx-auto">
          {ITEMS.map(({ key, icon: Icon }, i) => (
            <div
              key={key}
              className={cn(
                "glass-translucent rounded-2xl p-6 transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform",
                revealed
                  ? "opacity-100 translate-y-0 blur-0 scale-100"
                  : "opacity-0 translate-y-10 blur-md scale-95"
              )}
              style={{ transitionDelay: revealed ? `${250 + i * 180}ms` : "0ms" }}
            >
              <div className="h-10 w-10 rounded-xl bg-muted text-muted-foreground grid place-items-center">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="mt-5 font-semibold tracking-tight">
                {t(`problem.items.${key}.title`)}
              </h3>
              <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">
                {t(`problem.items.${key}.desc`)}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
