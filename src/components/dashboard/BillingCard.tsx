// Billing summary card on the dashboard. Shows current plan, renewal date,
// and a "Manage subscription" button that opens the Paddle customer portal.
// Falls back to an upgrade CTA when the user isn't on Premium.
import { useEffect, useState } from "react";
import { Crown, CreditCard, ExternalLink, Infinity as InfinityIcon, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { showUpgradePrompt } from "@/components/UpgradeModal";
import { toast } from "sonner";
import { WidgetHeader } from "./WidgetHeader";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

type BillingProfile = {
  is_premium: boolean;
  premium_until: string | null;
  plan: string | null;
  paddle_customer_id: string | null;
};

// Free-tier daily caps — keep in sync with supabase/functions/*.
const FREE_CAPS = {
  solver: { reason: "question_solved", max: 3, label: "Solver" },
  summary: { reason: "summary_generated", max: 3, label: "Summaries" },
  quiz: { reasonPrefix: "study_set_", max: 3, label: "Study sets" },
} as const;

export function BillingCard() {
  const { user } = useAuth();
  const [data, setData] = useState<BillingProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [opening, setOpening] = useState(false);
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

  // Fetch today's free-tier usage (only when user is on free plan).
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
    ? "Lifetime"
    : data?.plan === "yearly"
    ? "Yearly"
    : data?.plan === "monthly"
    ? "Monthly"
    : "Premium";

  const openPortal = async () => {
    if (opening) return;
    setOpening(true);
    try {
      const { data: res, error } = await supabase.functions.invoke("paddle-portal", {
        body: {},
      });
      if (error || !res?.url) {
        if ((res as { error?: string } | null)?.error === "no_customer") {
          toast.error("No active subscription on this account yet.");
        } else {
          console.error("paddle-portal error", error, res);
          toast.error("Couldn't open the billing portal. Please try again.");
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
        label="Billing"
        right={
          premiumActive ? (
            <span
              role="status"
              aria-label={
                isLifetime
                  ? "Lifetime plan — all Premium features unlocked forever"
                  : `Premium plan${renewsAt ? `, renews ${renewsAt}` : ", active subscription"}`
              }
              className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-mono uppercase tracking-[0.14em] text-foreground"
            >
              <Crown className="h-3 w-3" aria-hidden="true" />
              <span aria-hidden="true">{isLifetime ? "Lifetime" : "Premium"}</span>
            </span>
          ) : undefined
        }
      />

      {loading ? (
        <div className="mt-4 flex-1 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading…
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
                  ? "Never expires · all Premium features unlocked"
                  : renewsAt
                  ? `Renews ${renewsAt}`
                  : "Active subscription"}
              </p>
              {isLifetime && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      aria-label="Lifetime access — every Premium feature unlocked forever, no renewals or expiry, with unlimited usage subject to fair-use limits"
                      className="inline-flex items-center rounded-full bg-primary/10 text-primary px-1.5 py-0.5 text-[10px] font-mono uppercase tracking-[0.14em] cursor-help focus-ring"
                    >
                      <span aria-hidden="true">Forever</span>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="max-w-[240px] text-xs leading-relaxed">
                    <p className="font-semibold mb-1">Lifetime access</p>
                    <p className="text-muted-foreground">
                      Every Premium feature, unlocked forever — no renewals, no
                      expiry. Unlimited Solver, summaries, study sets, exam
                      predictor & priority AI models. Fair-use limits only.
                    </p>
                  </TooltipContent>
                </Tooltip>
              )}
            </div>
          </div>

          {/* Unlimited usage badge for premium / lifetime */}
          <div className="mt-3 rounded-lg border border-border/60 bg-background/40 px-3 py-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
              <InfinityIcon className="h-3.5 w-3.5 text-primary" />
              Daily AI usage
            </div>
            <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-primary">
              Unlimited
            </span>
          </div>
          {isLifetime ? (
            <div className="mt-auto pt-4 flex items-center justify-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
              <Crown className="h-3 w-3 text-primary" />
              Enjoy ✨
            </div>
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
                  <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> Opening…
                </>
              ) : (
                <>
                  Manage subscription
                  <ExternalLink className="h-3.5 w-3.5 ml-1.5" />
                </>
              )}
            </Button>
          ) : (
            <div className="mt-auto pt-4 text-center text-[11px] text-muted-foreground">
              Subscription details syncing…
            </div>
          )}
        </>
      ) : (
        <>
          <div className="mt-4">
            <div className="text-2xl font-semibold tracking-tight">Free plan</div>
            <p className="mt-1 text-xs text-muted-foreground">
              Upgrade to unlock unlimited AI, exam predictor & more.
            </p>
          </div>

          {/* Free-tier daily usage meter */}
          <div className="mt-3 rounded-lg border border-border/60 bg-background/40 px-3 py-2.5 space-y-2">
            <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
              <span>Today's free usage</span>
              <span>Resets at midnight</span>
            </div>
            <UsageBar label="Solver" used={usage?.solver ?? 0} max={FREE_CAPS.solver.max} />
            <UsageBar label="Summaries" used={usage?.summary ?? 0} max={FREE_CAPS.summary.max} />
            <UsageBar label="Study sets" used={usage?.quiz ?? 0} max={FREE_CAPS.quiz.max} />
          </div>

          <div className="mt-auto pt-4 flex gap-2">
            <Button
              variant="premium"
              size="sm"
              className="flex-1 rounded-full"
              onClick={() => showUpgradePrompt({ variant: "default" })}
            >
              <Crown className="h-3.5 w-3.5 mr-1.5" /> $4 / mo
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="flex-1 rounded-full"
              onClick={() => showUpgradePrompt({ variant: "default" })}
            >
              $36 / yr
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function UsageBar({ label, used, max }: { label: string; used: number; max: number }) {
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
          {remaining}/{max} left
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
