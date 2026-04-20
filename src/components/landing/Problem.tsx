import { useTranslation } from "react-i18next";
import { FileX, Compass, Clock } from "lucide-react";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import { cn } from "@/lib/utils";

const ITEMS = [
  { key: "messy", icon: FileX },
  { key: "focus", icon: Compass },
  { key: "slow", icon: Clock },
] as const;

export const Problem = () => {
  const { t } = useTranslation();
  const { ref, revealed } = useScrollReveal<HTMLDivElement>();
  return (
    <section className="container py-20 md:py-28">
      <div ref={ref} className={cn("reveal", revealed && "is-visible")}>
        <div className="text-center max-w-2xl mx-auto">
          <h2 className="text-4xl md:text-5xl font-semibold tracking-tight">
            {t("problem.title")}
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">{t("problem.subtitle")}</p>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-3 max-w-5xl mx-auto">
          {ITEMS.map(({ key, icon: Icon }) => (
          <div key={key} className="glass rounded-2xl p-6">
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
