import { useTranslation } from "react-i18next";

export const Solution = () => {
  const { t } = useTranslation();
  return (
    <section className="container py-16 md:py-20">
      <div className="text-center max-w-3xl mx-auto">
        <h2 className="text-4xl md:text-5xl font-semibold tracking-tight">
          {t("solution.title")}
        </h2>
        <p className="mt-4 text-lg text-muted-foreground">{t("solution.subtitle")}</p>
      </div>
    </section>
  );
};
