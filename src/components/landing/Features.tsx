import { useTranslation } from "react-i18next";
import { BookOpen, Brain, FileText, Sparkles, Target, Trophy } from "lucide-react";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import { cn } from "@/lib/utils";
import { HeadingVeil } from "./HeadingVeil";

const FEATURE_KEYS = [
  { key: "notes", icon: FileText },
  { key: "smart", icon: Brain },
  { key: "test", icon: Target },
  { key: "hub", icon: BookOpen },
  { key: "streaks", icon: Trophy },
  { key: "personal", icon: Sparkles },
] as const;

export const Features = () => {
  const { t } = useTranslation();
  const { ref, revealed } = useScrollReveal<HTMLDivElement>({
    threshold: 0.2,
    rootMargin: "0px 0px -10% 0px",
  });
  return (
    <section id="features" className="container py-24 md:py-32 scroll-mt-24 md:scroll-mt-28">
      <div ref={ref} className={cn("reveal", revealed && "is-visible")}>
        <div className="relative text-center max-w-2xl mx-auto">
          <HeadingVeil />
          <h2 className="text-4xl md:text-5xl font-semibold tracking-tight">
            {t("features.title")}{" "}
            <span className="text-gradient">{t("features.titleAccent")}</span>
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">{t("features.subtitle")}</p>
        </div>

        <div className="mt-14 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {FEATURE_KEYS.map(({ key, icon: Icon }, i) => (
            <div
              key={key}
              className={cn(
                "glass-translucent rounded-2xl p-6 transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] hover:shadow-elevated hover:-translate-y-0.5 will-change-transform",
                revealed
                  ? "opacity-100 translate-y-0 blur-0 scale-100"
                  : "opacity-0 translate-y-10 blur-md scale-95"
              )}
              style={{ transitionDelay: revealed ? `${250 + i * 110}ms` : "0ms" }}
            >
              <div className="h-10 w-10 rounded-xl bg-primary-soft text-primary grid place-items-center">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="mt-5 font-semibold tracking-tight">
                {t(`features.items.${key}.title`)}
              </h3>
              <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">
                {t(`features.items.${key}.desc`)}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
