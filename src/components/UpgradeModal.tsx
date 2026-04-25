// Reusable, variant-aware upgrade prompt. Dispatch via showUpgradePrompt() or
// the throttled maybeShowUpgrade() helper in src/lib/upgradeTriggers.ts.
//
// Variants tune copy + iconography to the moment the prompt fires:
//   limit          — user just hit a daily free-tier cap
//   post_quiz      — shown after submitting a quiz (soft, throttled)
//   locked_feature — clicked on a Premium-only feature (e.g. exam predictor)
//   second_plan    — tried to create a 2nd active study plan
//   smart_adjust   — tried to use Smart Reschedule
//   trial_used     — used their one free Smart Plan trial
//   default        — generic upgrade nudge
import { useEffect, useState } from "react";
import {
  Crown,
  Sparkles,
  Zap,
  X,
  ShieldCheck,
  Trophy,
  Lock,
  CalendarClock,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { openPremiumCheckout } from "@/lib/paddle";
import { LifetimeTermsDialog } from "@/components/LifetimeTermsDialog";
import { useAuth } from "@/hooks/useAuth";
import { activatePremiumTrial, formatTrialRemaining } from "@/lib/trial";
import { toast } from "sonner";

export type UpgradeVariant =
  | "default"
  | "limit"
  | "post_quiz"
  | "locked_feature"
  | "second_plan"
  | "smart_adjust"
  | "trial_used";

export type UpgradeReason = {
  variant?: UpgradeVariant;
  feature?: string;
  /** Daily free-tier cap (for "limit"). */
  limit?: number;
  /** How many of the cap have been used (for "limit"). */
  used?: number;
  /** Custom override copy. */
  message?: string;
  /** Quiz score, used by "post_quiz" to personalize copy. */
  score?: { correct: number; total: number };
};

const EVENT = "studentos:upgrade";

export function showUpgradePrompt(reason: UpgradeReason = {}) {
  window.dispatchEvent(new CustomEvent<UpgradeReason>(EVENT, { detail: reason }));
}

const PERKS = [
  { icon: Zap, label: "Unlimited summaries, quizzes & solver" },
  { icon: Sparkles, label: "Smart, adaptive study plans" },
  { icon: Trophy, label: "Exam predictor & weakness insights" },
];

type Copy = {
  Icon: typeof Crown;
  eyebrow: string;
  headline: string;
  sub: string;
  cta: string;
};

const trialHintFor = (feature?: string) =>
  feature
    ? `Try ${feature} once with full Premium access. No card needed.`
    : "Try Premium once with full access. No card needed.";

function copyFor(reason: UpgradeReason): Copy {
  const v: UpgradeVariant = reason.variant ?? "default";

  switch (v) {
    case "limit": {
      const feat = reason.feature ?? "free actions";
      return {
        Icon: Zap,
        eyebrow: "Daily limit reached",
        headline: `You've used today's free ${feat}`,
        sub:
          reason.message ??
          (reason.limit
            ? `Free plan includes ${reason.limit} ${feat} per day. Go Premium to remove caps — from $4/mo, or $75 once for Lifetime.`
            : "Don't lose your momentum — go Premium from $4/mo, or unlock it forever for $75."),
        cta: "Remove limits — from $4/mo",
      };
    }
    case "post_quiz": {
      const s = reason.score;
      const scoreLine = s ? `You scored ${s.correct}/${s.total}. ` : "";
      return {
        Icon: Trophy,
        eyebrow: "Keep improving",
        headline: "Master what you missed faster",
        sub:
          reason.message ??
          `${scoreLine}Premium spots your weak topics, generates targeted practice, and predicts what's likely on your exam. From $4/mo or $75 lifetime.`,
        cta: "Upgrade — from $4/mo",
      };
    }
    case "locked_feature":
      return {
        Icon: Lock,
        eyebrow: "Premium feature",
        headline: reason.feature ? `${reason.feature} is a Premium tool` : "This is a Premium tool",
        sub:
          reason.message ??
          "Unlock the full StudentOS toolkit — exam predictor, weakness analysis, advanced outputs, and more. From $4/mo or $75 lifetime.",
        cta: "Unlock Premium — from $4/mo",
      };
    case "second_plan":
      return {
        Icon: CalendarClock,
        eyebrow: "More study plans",
        headline: "Run multiple plans at once",
        sub:
          reason.message ??
          "Free includes 1 active study plan. Upgrade for unlimited plans — $4/mo, $39/yr, or $75 once forever.",
        cta: "Upgrade — from $4/mo",
      };
    case "smart_adjust":
      return {
        Icon: Wand2,
        eyebrow: "Smart Reschedule",
        headline: "Let AI re-balance your plan",
        sub:
          reason.message ??
          "Premium re-schedules your remaining days around what you've already done — no manual fiddling. From $4/mo or $75 once.",
        cta: "Upgrade — from $4/mo",
      };
    case "trial_used":
      return {
        Icon: Sparkles,
        eyebrow: "Free trial used",
        headline: "Loved your Smart Plan?",
        sub:
          reason.message ??
          "You've used your one free Smart Study Plan. Go Premium for unlimited plans and smart rescheduling — $4/mo, $39/yr, or $75 lifetime.",
        cta: "Upgrade — from $4/mo",
      };
    default:
      return {
        Icon: Crown,
        eyebrow: "StudentOS Premium",
        headline: "Unlock your full study potential",
        sub:
          reason.message ??
          "Better grades. Less stress. Faster studying. Go Premium from $4/mo, or pay once ($75) and own it forever.",
        cta: "Upgrade — from $4/mo",
      };
  }
}

export function UpgradeModal() {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<UpgradeReason>({});
  const [plan, setPlan] = useState<"monthly" | "yearly" | "lifetime">("yearly");
  const [launching, setLaunching] = useState(false);
  const [activatingTrial, setActivatingTrial] = useState(false);
  const [lifetimeTermsOpen, setLifetimeTermsOpen] = useState(false);
  const { user, trial, refreshProfile } = useAuth();

  useEffect(() => {
    const onShow = (e: Event) => {
      const detail = (e as CustomEvent<UpgradeReason>).detail ?? {};
      setReason(detail);
      // Pick the best default plan for the moment:
      //  - trial_used: they've tasted Smart Plans → lifetime is the strongest pitch
      //  - limit / locked_feature: hard gate, lifetime removes it forever
      //  - everything else: yearly (best $/value for most users)
      const v = detail.variant ?? "default";
      const lifetimeDefaults: UpgradeVariant[] = ["trial_used", "limit", "locked_feature"];
      setPlan(lifetimeDefaults.includes(v) ? "lifetime" : "yearly");
      setOpen(true);
    };
    window.addEventListener(EVENT, onShow);
    return () => window.removeEventListener(EVENT, onShow);
  }, []);

  const { Icon, eyebrow, headline, sub } = copyFor(reason);
  const canStartTrial = !!user && !trial.hasUsed;
  const isTrialFirstGate = canStartTrial && ["locked_feature", "second_plan", "smart_adjust", "limit"].includes(reason.variant ?? "default");

  const launchCheckout = async (which: "monthly" | "yearly" | "lifetime") => {
    if (launching) return;
    setLaunching(true);
    try {
      await openPremiumCheckout(which);
      setOpen(false);
    } finally {
      setLaunching(false);
    }
  };

  const startCheckout = async () => {
    if (plan === "lifetime") {
      setLifetimeTermsOpen(true);
      return;
    }
    await launchCheckout(plan);
  };

  const confirmLifetime = async () => {
    setLifetimeTermsOpen(false);
    await launchCheckout("lifetime");
  };

  const startFreeTrial = async () => {
    if (activatingTrial) return;
    if (!user) {
      window.dispatchEvent(
        new CustomEvent("studentos:auth-required", {
          detail: { next: window.location.pathname + window.location.search },
        }),
      );
      return;
    }
    setActivatingTrial(true);
    try {
      const res = await activatePremiumTrial();
      if (res.ok) {
        toast.success(isTrialFirstGate ? "Premium unlocked for this try" : "Premium trial unlocked", {
          description: `${formatTrialRemaining(
            new Date(res.expiresAt).getTime() - Date.now(),
          )} of full access. After that, Premium features return to the paywall.`,
        });
        await refreshProfile();
        setOpen(false);
        return;
      }
      const failure = res as { ok: false; reason: string };
      if (failure.reason === "trial_already_used") {
        toast.message("You've already used your one-time trial.");
        await refreshProfile();
      } else if (failure.reason === "already_premium") {
        await refreshProfile();
        setOpen(false);
      } else {
        toast.error("Couldn't start trial", { description: failure.reason });
      }
    } finally {
      setActivatingTrial(false);
    }
  };

  const priceLabel =
    plan === "lifetime"
      ? "$75 once"
      : plan === "yearly"
        ? "$39 / year"
        : "$4 / month";

  return (
    <>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-md p-0 overflow-hidden border-0 glass">
        <div className="relative bg-gradient-to-br from-foreground/10 via-transparent to-foreground/5 p-6 pt-7">
          {/* Header — right-padded so text never slides under the built-in close (X) button */}
          <div className="flex items-center gap-3 pr-8">
            <span className="h-10 w-10 shrink-0 grid place-items-center rounded-2xl bg-primary text-primary-foreground shadow-glass">
              <Icon className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-wider text-primary font-semibold truncate">
                {eyebrow}
              </p>
              <h2 className="text-base font-semibold tracking-tight leading-snug">
                {headline}
              </h2>
            </div>
          </div>

          <p className="mt-3 text-sm text-muted-foreground leading-snug">{sub}</p>

          {isTrialFirstGate && (
            <div className="mt-5 rounded-2xl border border-primary/30 bg-primary/5 p-4">
              <p className="text-sm font-medium">Try it once first</p>
              <p className="mt-1 text-xs leading-snug text-muted-foreground">{trialHintFor(reason.feature)}</p>
              <Button
                type="button"
                size="lg"
                onClick={startFreeTrial}
                disabled={activatingTrial || launching}
                className="mt-3 w-full rounded-full shadow-soft"
              >
                <Sparkles className="h-4 w-4 mr-1.5" />
                {activatingTrial ? "Unlocking…" : "Try Premium once"}
              </Button>
            </div>
          )}

          {/* Plan toggle */}
          <div className="mt-5 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Billing period">
            <PlanOption
              selected={plan === "monthly"}
              onClick={() => setPlan("monthly")}
              title="Monthly"
              price="$4"
              suffix="/mo"
            />
            <PlanOption
              selected={plan === "yearly"}
              onClick={() => setPlan("yearly")}
              title="Yearly"
              price="$39"
              suffix="/yr"
              badge="Save 19%"
            />
            <PlanOption
              selected={plan === "lifetime"}
              onClick={() => setPlan("lifetime")}
              title="Lifetime"
              price="$75"
              suffix="once"
              badge="Best value"
            />
          </div>

          {/* Compact perks */}
          <ul className="mt-4 space-y-2">
            {PERKS.map(({ icon: PerkIcon, label }) => (
              <li key={label} className="flex items-center gap-2 text-sm">
                <PerkIcon className="h-3.5 w-3.5 text-primary shrink-0" />
                <span>{label}</span>
              </li>
            ))}
            <li className="flex items-center gap-2 text-sm">
              <Crown className="h-3.5 w-3.5 text-primary shrink-0" />
              <span>
                <span className="font-medium">GPT-5</span>{" "}
                <span className="text-muted-foreground">for Solver · uncapped Gemini 2.5 Flash everywhere else</span>
              </span>
            </li>
          </ul>

          {/* Primary CTA */}
          <Button
            className="mt-5 w-full rounded-full shadow-soft"
            size="lg"
            onClick={startCheckout}
            disabled={launching}
          >
            <Crown className="h-4 w-4 mr-1.5" />
            Continue · {priceLabel}
          </Button>

          {canStartTrial && !isTrialFirstGate && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={startFreeTrial}
              disabled={activatingTrial || launching}
              className="mt-2 w-full rounded-full text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              <Sparkles className="h-3.5 w-3.5 mr-1.5" />
              {activatingTrial ? "Starting trial…" : "Try once free for 24h — no card needed"}
            </Button>
          )}

          <p className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
            <ShieldCheck className="h-3 w-3" />
            7-day money-back · Cancel anytime
          </p>
        </div>
      </DialogContent>
    </Dialog>
    <LifetimeTermsDialog
      open={lifetimeTermsOpen}
      onOpenChange={setLifetimeTermsOpen}
      onConfirm={confirmLifetime}
      launching={launching}
    />
    </>
  );
}

function PlanOption({
  selected,
  onClick,
  title,
  price,
  suffix,
  badge,
}: {
  selected: boolean;
  onClick: () => void;
  title: string;
  price: string;
  suffix: string;
  badge?: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={
        "relative rounded-2xl border px-2.5 py-2.5 text-left transition-all " +
        (selected
          ? "border-primary bg-primary/5 ring-2 ring-primary/30"
          : "border-border hover:border-foreground/30 hover:bg-secondary/40")
      }
    >
      {badge && (
        <span className="absolute -top-2 right-1.5 rounded-full bg-primary text-primary-foreground text-[8px] font-semibold uppercase tracking-wider px-1.5 py-0.5 whitespace-nowrap">
          {badge}
        </span>
      )}
      <p className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">
        {title}
      </p>
      <p className="mt-1 flex items-baseline gap-0.5">
        <span className="text-lg font-semibold tabular-nums">{price}</span>
        <span className="text-xs text-muted-foreground">{suffix}</span>
      </p>
    </button>
  );
}
