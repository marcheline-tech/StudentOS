import { useEffect, useState, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { formatDistanceToNow } from "date-fns";
import {
  Loader2,
  Star,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Bug,
  Lightbulb,
  HelpCircle,
  Heart,
  MessageSquare,
  Inbox,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type FeedbackCategory = "bug" | "idea" | "question" | "praise" | "other";

interface FeedbackRow {
  id: string;
  subject: string | null;
  message: string;
  rating: number | null;
  category: FeedbackCategory;
  email_status: string;
  created_at: string;
}

const CATEGORY_ICON: Record<FeedbackCategory, typeof Bug> = {
  bug: Bug,
  idea: Lightbulb,
  question: HelpCircle,
  praise: Heart,
  other: MessageSquare,
};

function StatusBadge({ status }: { status: string }) {
  const { t } = useTranslation();
  if (status === "sent") {
    return (
      <Badge variant="secondary" className="gap-1 bg-primary-soft text-primary border-0">
        <CheckCircle2 className="h-3 w-3" /> {t("pages.feedback.history.delivered")}
      </Badge>
    );
  }
  if (status === "failed") {
    return (
      <Badge variant="secondary" className="gap-1 bg-destructive/10 text-destructive border-0">
        <AlertTriangle className="h-3 w-3" /> {t("pages.feedback.history.deliveryFailed")}
      </Badge>
    );
  }
  return (
    <Badge variant="secondary" className="gap-1">
      <Clock className="h-3 w-3" /> {t("pages.feedback.history.pending")}
    </Badge>
  );
}

function excerpt(text: string, max = 180) {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > max ? clean.slice(0, max).trimEnd() + "…" : clean;
}

export function FeedbackHistory({ refreshKey }: { refreshKey?: number }) {
  const { t } = useTranslation();
  const [items, setItems] = useState<FeedbackRow[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error } = await supabase
      .from("feedback")
      .select("id, subject, message, rating, category, email_status, created_at")
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) {
      setError(error.message);
      setItems([]);
    } else {
      setItems((data ?? []) as FeedbackRow[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  return (
    <section className="mt-10 animate-fade-up">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-semibold tracking-tight">{t("pages.feedback.history.title")}</h2>
        {items && items.length > 0 && (
          <span className="text-xs text-muted-foreground">
            {t("pages.feedback.history.showing", { count: items.length })}
          </span>
        )}
      </div>

      {loading && (
        <div className="glass rounded-2xl p-8 flex items-center justify-center text-muted-foreground">
          <Loader2 className="h-4 w-4 mr-2 animate-spin" /> {t("pages.feedback.history.loading")}
        </div>
      )}

      {!loading && error && (
        <div className="glass rounded-2xl p-6 text-sm text-destructive">
          {t("pages.feedback.history.loadError", { error })}
        </div>
      )}

      {!loading && !error && items && items.length === 0 && (
        <div className="glass rounded-2xl p-8 text-center">
          <div className="mx-auto h-10 w-10 grid place-items-center rounded-xl bg-muted text-muted-foreground mb-3">
            <Inbox className="h-5 w-5" />
          </div>
          <p className="text-sm text-muted-foreground">
            {t("pages.feedback.history.empty")}
          </p>
        </div>
      )}

      {!loading && !error && items && items.length > 0 && (
        <ul className="space-y-3">
          {items.map((row) => {
            const Icon = CATEGORY_ICON[row.category] ?? CATEGORY_ICON.other;
            return (
              <li
                key={row.id}
                className="glass rounded-2xl p-4 md:p-5 hover:shadow-sm transition-shadow"
              >
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="h-7 w-7 grid place-items-center rounded-lg bg-primary-soft text-primary shrink-0">
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-medium truncate">
                        {row.subject?.trim() || (
                          <span className="text-muted-foreground italic">{t("pages.feedback.history.noSubject")}</span>
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {t(`pages.feedback.categories.${row.category}`)} ·{" "}
                        {formatDistanceToNow(new Date(row.created_at), { addSuffix: true })}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {row.rating !== null && (
                      <span className="inline-flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            className={cn(
                              "h-3.5 w-3.5",
                              n <= (row.rating ?? 0)
                                ? "fill-primary text-primary"
                                : "text-muted-foreground/30",
                            )}
                          />
                        ))}
                      </span>
                    )}
                    <StatusBadge status={row.email_status} />
                  </div>
                </div>

                <p className="mt-3 text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">
                  {excerpt(row.message)}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
