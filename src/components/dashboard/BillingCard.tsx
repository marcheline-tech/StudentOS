// Billing summary card on the dashboard.
import { useEffect, useState } from "react";
import { Crown, CreditCard, ExternalLink, Infinity as InfinityIcon, Loader2, Share2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { showUpgradePrompt } from "@/components/UpgradeModal";
import { toast } from "sonner";
import { WidgetHeader } from "./WidgetHeader";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { LifetimeReceiptDialog } from "@/components/billing/LifetimeReceiptDialog";

type BillingProfile = {
  is_premium: boolean;
  premium_until: string | null;
  plan: string | null;
  paddle_customer_id: string | null;
};

const FREE_CAPS = {
  solver: { reason: "question_solved", max: 3 },
  summary: { reason: "summary_generated", max: 3 },
  quiz: { reasonPrefix: "study_set_", max: 3 },
} as const;

export function BillingCard() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const [data, setData] = useState<BillingProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [opening, setOpening] = useState(false);
  const [cardOpen, setCardOpen] = useState(false);
  const [usage, setUsage] = useState<{ solver: number; summary: number; quiz: number } | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const load = async () => {
      const { data: row } = await supabase
        .from("profiles")
        .select("is_premium, premium_until, plan, paddle_customer_id")
        .eq("user_id", user.id)
        .maybeSingle();
      if (!cancelled) {
        setData((row as BillingProfile) ?? null);
        setLoading(false);
      }
    };
    void load();
    const onRefresh = () => void load();
    window.addEventListener("studentos:billing-refresh", onRefresh);
    return () => {
      cancelled = true;
      window.removeEventListener("studentos:billing-refresh", onRefresh);
    };
  }, [user]);

  useEffect(() => {
    if (!user || loading) return;
    const isPremium =
      !!data?.is_premium ||
      (!!data?.premium_until && new Date(data.premium_until).getTime() > Date.now());
    if (isPremium) return;
    let cancelled = false;
    const load = async () => {
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      const { data: rows } = await supabase
        .from("xp_events")
        .select("reason")
        .eq("user_id", user.id)
        .gte("created_at", startOfDay.toISOString());
      if (cancelled || !rows) return;
      let solver = 0;
      let summary = 0;
      let quiz = 0;
      for (const r of rows as { reason: string }[]) {
        if (r.reason === "question_solved") solver++;
        else if (r.reason === "summary_generated") summary++;
        else if (r.reason.startsWith("study_set_")) quiz++;
      }
      setUsage({ solver, summary, quiz });
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [user, data, loading]);

  const premiumActive =
    !!data?.is_premium ||
    (!!data?.premium_until && new Date(data.premium_until).getTime() > Date.now());
  const renewsAt = data?.premium_until
    ? new Date(data.premium_until).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : null;
  const isLifetime = data?.plan === "lifetime";
  const planLabel = isLifetime
    ? t("widgets.billing.lifetime")
    : t("widgets.billing.premium");

  const openPortal = async () => {
    if (opening) return;
    setOpening(true);
    try {
      const { data: res, error } = await supabase.functions.invoke("paddle-portal", {
        body: {},
      });
      if (error || !res?.url) {
        if ((res as { error?: string } | null)?.error === "no_customer") {
          toast.error(t("widgets.billing.noSubToast"));
        } else {
          console.error("paddle-portal error", error, res);
          toast.error(t("widgets.billing.portalErrorToast"));
        }
        return;
      }
      window.open(res.url, "_blank", "noopener,noreferrer");
    } finally {
      setOpening(false);
    }
  };

  return (
    <div data-accent="peach" className="paper-cell p-5 h-full min-h-[260px] flex flex-col">
      <WidgetHeader
        icon={CreditCard}
        label={t("widgets.billing.label")}
        right={
          premiumActive ? (
            <span
              role="status"
              aria-label={
                isLifetime
                  ? t("widgets.billing.lifetimeStatusAria")
                  : t("widgets.billing.premiumStatusAria", {
                      detail: renewsAt
                        ? t("widgets.billing.premiumRenewsDetail", { date: renewsAt })
                        : t("widgets.billing.premiumActiveDetail"),
                    })
              }
              className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-mono uppercase tracking-[0.14em] text-foreground"
            >
              <Crown className="h-3 w-3" aria-hidden="true" />
              <span aria-hidden="true">{isLifetime ? t("widgets.billing.lifetime") : t("widgets.billing.premium")}</span>
            </span>
          ) : undefined
        }
      />

      {loading ? (
        <div className="mt-4 flex-1 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> {t("widgets.billing.loading")}
        </div>
      ) : premiumActive ? (
        <>
          <div className="mt-4 min-w-0">
            <div className="text-2xl font-semibold tracking-tight leading-none">
              {planLabel}
            </div>
            <div className="mt-1.5 flex items-center gap-2 flex-wrap min-h-[18px]">
              <p className="text-xs text-muted-foreground font-mono leading-snug">
                {isLifetime
                  ? t("widgets.billing.neverExpires")
                  : renewsAt
                  ? t("widgets.billing.renews", { date: renewsAt })
                  : t("widgets.billing.activeSubscription")}
              </p>
              {isLifetime && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      aria-label={t("widgets.billing.lifetimeAria")}
                      className="inline-flex items-center rounded-full bg-primary/10 text-primary px-1.5 py-0.5 text-[10px] font-mono uppercase tracking-[0.14em] cursor-help focus-ring"
                    >
                      <span aria-hidden="true">{t("widgets.billing.forever")}</span>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="max-w-[240px] text-xs leading-relaxed">
                    <p className="font-semibold mb-1">{t("widgets.billing.lifetimeAccess")}</p>
                    <p className="text-muted-foreground">
                      {t("widgets.billing.lifetimeTooltip")}
                    </p>
                  </TooltipContent>
                </Tooltip>
              )}
            </div>
          </div>

          <div className="mt-3 rounded-lg border border-border/60 bg-background/40 px-3 py-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
              <InfinityIcon className="h-3.5 w-3.5 text-primary" />
              {t("widgets.billing.dailyAiUsage")}
            </div>
            <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-primary">
              {t("widgets.billing.unlimited")}
            </span>
          </div>
          {isLifetime ? (
            <Button
              variant="outline"
              size="sm"
              className="mt-auto pt-0 w-full rounded-full"
              onClick={() => setCardOpen(true)}
            >
              <Share2 className="h-3.5 w-3.5 mr-1.5" />
              {t("widgets.billing.getLifetimeCard")}
            </Button>
          ) : data?.paddle_customer_id ? (
            <Button
              variant="outline"
              size="sm"
              className="mt-auto pt-4 w-full rounded-full"
              onClick={openPortal}
              disabled={opening}
            >
              {opening ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> {t("widgets.billing.opening")}
                </>
              ) : (
                <>
                  {t("widgets.billing.manageSubscription")}
                  <ExternalLink className="h-3.5 w-3.5 ml-1.5" />
                </>
              )}
            </Button>
          ) : (
            <div className="mt-auto pt-4 text-center text-[11px] text-muted-foreground">
              {t("widgets.billing.syncing")}
            </div>
          )}
        </>
      ) : (
        <>
          <div className="mt-4">
            <div className="text-2xl font-semibold tracking-tight">{t("widgets.billing.freePlan")}</div>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("widgets.billing.freeUpgrade")}
            </p>
          </div>

          <div className="mt-3 rounded-lg border border-border/60 bg-background/40 px-3 py-2.5 space-y-2">
            <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
              <span>{t("widgets.billing.todaysFreeUsage")}</span>
              <span>{t("widgets.billing.resetsMidnight")}</span>
            </div>
            <UsageBar label={t("widgets.billing.solver")} used={usage?.solver ?? 0} max={FREE_CAPS.solver.max} />
            <UsageBar label={t("widgets.billing.summaries")} used={usage?.summary ?? 0} max={FREE_CAPS.summary.max} />
            <UsageBar label={t("widgets.billing.studySets")} used={usage?.quiz ?? 0} max={FREE_CAPS.quiz.max} />
          </div>

          <div className="mt-auto pt-4 flex gap-2">
            <Button
              variant="premium"
              size="sm"
              className="flex-1 rounded-full"
              onClick={() => showUpgradePrompt({ variant: "default" })}
            >
              <Crown className="h-3.5 w-3.5 mr-1.5" /> {t("widgets.billing.perMonth")}
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="flex-1 rounded-full"
              onClick={() => showUpgradePrompt({ variant: "default" })}
            >
              {t("widgets.billing.perYear")}
            </Button>
          </div>
        </>
      )}

      <LifetimeReceiptDialog open={cardOpen} onOpenChange={setCardOpen} />
    </div>
  );
}

function UsageBar({ label, used, max }: { label: string; used: number; max: number }) {
  const { t } = useTranslation();
  const remaining = Math.max(0, max - used);
  const pct = Math.min(100, Math.round((used / max) * 100));
  const exhausted = remaining === 0;
  return (
    <div>
      <div className="flex items-center justify-between text-[11px] mb-1">
        <span className="text-foreground/80">{label}</span>
        <span
          className={
            exhausted
              ? "font-mono text-destructive"
              : "font-mono text-muted-foreground"
          }
        >
          {t("widgets.billing.remaining", { remaining, max })}
        </span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-secondary overflow-hidden">
        <div
          className={
            exhausted
              ? "h-full bg-destructive transition-all"
              : "h-full bg-primary transition-all"
          }
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
