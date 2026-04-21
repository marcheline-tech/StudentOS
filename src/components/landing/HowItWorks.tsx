import { useTranslation } from "react-i18next";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import { cn } from "@/lib/utils";
import { HeadingVeil } from "./HeadingVeil";

const STEPS = ["1", "2", "3"] as const;

export const HowItWorks = () => {
  const { t } = useTranslation();
  const { ref, revealed } = useScrollReveal<HTMLDivElement>();
  return (
    <section id="how" className="container py-24 md:py-32 scroll-mt-24 md:scroll-mt-28">
      <div ref={ref} className={cn("reveal", revealed && "is-visible")}>
        <div className="relative text-center max-w-2xl mx-auto">
          <HeadingVeil />
          <h2 className="text-4xl md:text-5xl font-semibold tracking-tight">
            {t("how.title")}
          </h2>
        </div>
        <div className="mt-14 grid md:grid-cols-3 gap-5">
          {STEPS.map((n) => (
            <div key={n} className="glass-translucent rounded-2xl p-7">
              <div className="text-sm font-mono text-primary">0{n}</div>
              <h3 className="mt-3 text-xl font-semibold tracking-tight">
                {t(`how.steps.${n}.title`)}
              </h3>
              <p className="mt-2 text-muted-foreground">{t(`how.steps.${n}.desc`)}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
