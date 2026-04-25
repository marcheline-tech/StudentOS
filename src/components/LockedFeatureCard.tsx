// LockedFeatureCard
//
// Reusable empty-state for premium features when the user is on the free plan
// and has either never taken their one-time trial, OR has used it and it's now
// expired. Always shows a clear next step: take the trial / upgrade, plus an
// optional "what you still get on free" panel so the page never feels dead.
import { Crown, Lock, Sparkles, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { showUpgradePrompt, type UpgradeReason } from "@/components/UpgradeModal";
import { activatePremiumTrial, formatTrialRemaining } from "@/lib/trial";
import { toast } from "sonner";

type Props = {
  /** Short feature name, e.g. "Exam Predictor". */
  feature: string;
  /** One-line description of the feature. */
  description: string;
  /** Free-tier alternative bullets. */
  freeAlternatives?: string[];
  /** Headline for the free fallback panel. */
  freeAlternativesTitle?: string;
  /** Variant fed to UpgradeModal when the user clicks Upgrade. */
  upgradeReason?: UpgradeReason;
  /** Called after a successful trial activation so the parent can re-fetch / re-render. */
  onTrialActivated?: () => void;
};

export function LockedFeatureCard({
  feature,
  description,
  freeAlternatives = [],
  freeAlternativesTitle = "Still available on Free",
  upgradeReason,
  onTrialActivated,
}: Props) {
  const { trial, refreshProfile, user } = useAuth();
  const trialUsed = trial.hasUsed;
  const tryCopy = trialUsed ? "Free trial used" : "Try Premium once";

  const startTrial = async () => {
    if (!user) {
      window.dispatchEvent(
        new CustomEvent("studentos:auth-required", {
          detail: { next: window.location.pathname + window.location.search },
        }),
      );
      return;
    }
    const res = await activatePremiumTrial();
    if (res.ok) {
      toast.success("Premium unlocked for this try", {
        description: `${formatTrialRemaining(
          new Date(res.expiresAt).getTime() - Date.now(),
        )} of full access. After that, Premium features return to the paywall.`,
      });
      await refreshProfile();
      onTrialActivated?.();
      return;
    }
    // res is now the failure variant.
    const failure = res as { ok: false; reason: string };
    if (failure.reason === "trial_already_used") {
      toast.message("Trial already used", {
        description: "Upgrade to keep premium access.",
      });
      await refreshProfile();
      return;
    }
    if (failure.reason === "already_premium") {
      await refreshProfile();
      return;
    }
    toast.error("Couldn't start trial", { description: failure.reason });
  };

  return (
    <div className="rounded-2xl border border-border bg-card/60 backdrop-blur p-6 md:p-8">
      <div className="flex items-start gap-4">
        <span className="h-10 w-10 grid place-items-center rounded-2xl bg-primary text-primary-foreground shadow-soft shrink-0">
          <Lock className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] uppercase tracking-wider text-primary font-semibold">
            {trialUsed ? "Free trial used" : "Premium feature"}
          </p>
          <h3 className="mt-0.5 text-lg font-semibold tracking-tight">{feature}</h3>
          <p className="mt-1 text-sm text-muted-foreground leading-snug">
            {description}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              onClick={() =>
                showUpgradePrompt({
                  variant: trialUsed ? "trial_used" : "locked_feature",
                  feature,
                  ...upgradeReason,
                })
              }
              className="rounded-full"
            >
              <Crown className="h-3.5 w-3.5 mr-1.5" />
              {trialUsed ? "Upgrade — from $4/mo" : "View plans"}
            </Button>
            {!trialUsed && (
              <Button
                size="sm"
                variant="outline"
                onClick={startTrial}
                className="rounded-full"
              >
                <Sparkles className="h-3.5 w-3.5 mr-1.5" />
                {tryCopy}
              </Button>
            )}
            {trialUsed && (
              <span className="text-[11px] text-muted-foreground">
                You've already used your one-time trial.
              </span>
            )}
          </div>
        </div>
      </div>

      {freeAlternatives.length > 0 && (
        <div className="mt-6 rounded-xl border border-border bg-background/40 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {freeAlternativesTitle}
          </p>
          <ul className="mt-2 space-y-1.5">
            {freeAlternatives.map((alt) => (
              <li key={alt} className="flex items-start gap-2 text-sm">
                <Check className="h-3.5 w-3.5 text-primary mt-0.5 shrink-0" />
                <span>{alt}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
