import { useTranslation } from "react-i18next";
import { BookOpen, Brain, FileText, Sparkles, Target, Trophy } from "lucide-react";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import { cn } from "@/lib/utils";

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
  const { ref, revealed } = useScrollReveal<HTMLDivElement>();
  return (
    <section id="features" className="container py-24 md:py-32">
      <div ref={ref} className={cn("reveal", revealed && "is-visible")}>
      <div className="text-center max-w-2xl mx-auto">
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
            className="glass rounded-2xl p-6 transition hover:shadow-elevated hover:-translate-y-0.5"
            style={{ animationDelay: `${i * 60}ms` }}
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
