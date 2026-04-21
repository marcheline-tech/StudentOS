import { useState } from "react";
import { useTranslation } from "react-i18next";
import { MessageSquareHeart } from "lucide-react";
import { FeedbackForm } from "@/components/feedback/FeedbackForm";
import { FeedbackHistory } from "@/components/feedback/FeedbackHistory";

export default function Feedback() {
  const { t } = useTranslation();
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <main className="min-h-screen">
      <section className="container max-w-2xl pt-8 pb-12 animate-fade-up">
        <div className="flex items-center gap-3 mb-3">
          <span className="h-10 w-10 grid place-items-center rounded-xl bg-secondary text-foreground">
            <MessageSquareHeart className="h-5 w-5" />
          </span>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">
            {t("pages.feedback.title")}
          </h1>
        </div>
        <p className="text-sm text-muted-foreground">
          {t("pages.feedback.intro")}
        </p>

        <div className="glass rounded-2xl p-6 md:p-8 mt-6">
          <FeedbackForm onSent={() => setRefreshKey((k) => k + 1)} />
        </div>

        <FeedbackHistory refreshKey={refreshKey} />
      </section>
    </main>
  );
}
