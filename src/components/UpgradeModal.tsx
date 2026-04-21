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
  Check,
  Minus,
  Cpu,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { openPremiumCheckout } from "@/lib/paddle";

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
            ? `Free plan includes ${reason.limit} ${feat} per day. Upgrade to keep your momentum — no caps, faster AI, and richer outputs.`
            : "Don't lose your momentum — upgrade to keep studying without interruption."),
        cta: "Remove limits — $4/mo",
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
          `${scoreLine}Premium spots your weak topics, generates targeted practice, and predicts what's likely on your exam.`,
        cta: "Upgrade — $4/mo",
      };
    }
    case "locked_feature":
      return {
        Icon: Lock,
        eyebrow: "Premium feature",
        headline: reason.feature ? `${reason.feature} is a Premium tool` : "This is a Premium tool",
        sub:
          reason.message ??
          "Unlock the full StudentOS toolkit — exam predictor, weakness analysis, advanced outputs, and more.",
        cta: "Unlock Premium — $4/mo",
      };
    case "second_plan":
      return {
        Icon: CalendarClock,
        eyebrow: "More study plans",
        headline: "Run multiple plans at once",
        sub:
          reason.message ??
          "Free includes 1 active study plan. Upgrade for unlimited plans — perfect when you're juggling several exams.",
        cta: "Upgrade — $4/mo",
      };
    case "smart_adjust":
      return {
        Icon: Wand2,
        eyebrow: "Smart Reschedule",
        headline: "Let AI re-balance your plan",
        sub:
          reason.message ??
          "Premium re-schedules your remaining days around what you've already done — no manual fiddling.",
        cta: "Upgrade — $4/mo",
      };
    case "trial_used":
      return {
        Icon: Sparkles,
        eyebrow: "Free trial used",
        headline: "Loved your Smart Plan?",
        sub:
          reason.message ??
          "You've used your one free Smart Study Plan. Upgrade to create unlimited plans and unlock smart rescheduling.",
        cta: "Upgrade — $4/mo",
      };
    default:
      return {
        Icon: Crown,
        eyebrow: "StudentOS Premium",
        headline: "Unlock your full study potential",
        sub:
          reason.message ??
          "Better grades. Less stress. Faster studying. Upgrade to remove limits and unlock premium tools.",
        cta: "Upgrade — $4/mo",
      };
  }
}

export function UpgradeModal() {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<UpgradeReason>({});

  useEffect(() => {
    const onShow = (e: Event) => {
      const detail = (e as CustomEvent<UpgradeReason>).detail ?? {};
      setReason(detail);
      setOpen(true);
    };
    window.addEventListener(EVENT, onShow);
    return () => window.removeEventListener(EVENT, onShow);
  }, []);

  const { Icon, eyebrow, headline, sub, cta } = copyFor(reason);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-lg p-0 overflow-hidden border-0 glass">
        <div className="relative bg-gradient-to-br from-foreground/10 via-transparent to-foreground/5 p-6 pt-8">
          <button
            onClick={() => setOpen(false)}
            className="absolute right-3 top-3 h-8 w-8 grid place-items-center rounded-full hover:bg-secondary text-muted-foreground"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-3">
            <span className="h-11 w-11 grid place-items-center rounded-2xl bg-primary text-primary-foreground shadow-glass">
              <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-primary font-semibold truncate">
                {eyebrow}
              </p>
              <h2 className="text-lg font-semibold tracking-tight leading-snug">{headline}</h2>
            </div>
          </div>

          <p className="mt-4 text-sm text-muted-foreground">{sub}</p>

          {/* Free vs Premium comparison */}
          <div className="mt-5 grid grid-cols-2 gap-2 rounded-2xl border border-border/60 bg-background/40 p-3">
            <div className="rounded-xl px-3 py-2.5">
              <div className="flex items-center justify-between">
                <p className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">
                  Free
                </p>
                <span className="text-[10px] font-mono text-muted-foreground">$0</span>
              </div>
              <ul className="mt-2 space-y-1.5 text-xs">
                <ComparisonRow
                  icon={Cpu}
                  label="Gemini 2.5 Flash"
                  hint="all features"
                  tone="muted"
                />
                <ComparisonRow icon={Minus} label="Daily caps on AI" tone="muted" />
                <ComparisonRow icon={Minus} label="No exam predictor" tone="muted" />
                <ComparisonRow icon={Minus} label="1 active study plan" tone="muted" />
              </ul>
            </div>
            <div className="rounded-xl px-3 py-2.5 bg-primary/5 ring-1 ring-primary/20">
              <div className="flex items-center justify-between">
                <p className="text-[11px] uppercase tracking-wider font-semibold text-primary inline-flex items-center gap-1">
                  <Crown className="h-3 w-3" /> Premium
                </p>
                <span className="text-[10px] font-mono text-primary">$4/mo</span>
              </div>
              <ul className="mt-2 space-y-1.5 text-xs">
                <ComparisonRow
                  icon={Cpu}
                  label="GPT-5 (reasoning)"
                  hint="Solver"
                  tone="primary"
                />
                <ComparisonRow
                  icon={Cpu}
                  label="Gemini 2.5 Flash"
                  hint="uncapped, everything else"
                  tone="primary"
                />
                <ComparisonRow icon={Check} label="Exam predictor & weak spots" tone="primary" />
                <ComparisonRow icon={Check} label="Unlimited study plans" tone="primary" />
              </ul>
            </div>
          </div>

          <div className="mt-6 flex items-center gap-2">
            <Button
              className="rounded-full shadow-soft flex-1"
              onClick={() => {
                setOpen(false);
                void openPremiumCheckout();
              }}
            >
              <Crown className="h-4 w-4 mr-1.5" />
              {cta}
            </Button>
            <Button variant="ghost" className="rounded-full" onClick={() => setOpen(false)}>
              Maybe later
            </Button>
          </div>

          <p className="mt-3 inline-flex w-full items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
            <ShieldCheck className="h-3 w-3" />
            7-day money-back guarantee · Cancel anytime
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ComparisonRow({
  icon: RowIcon,
  label,
  hint,
  tone,
}: {
  icon: typeof Check;
  label: string;
  hint?: string;
  tone: "primary" | "muted";
}) {
  const iconClass = tone === "primary" ? "text-primary" : "text-muted-foreground";
  return (
    <li className="flex items-start gap-1.5 leading-snug">
      <RowIcon className={`h-3.5 w-3.5 mt-0.5 shrink-0 ${iconClass}`} />
      <span className="min-w-0">
        <span className="font-medium">{label}</span>
        {hint && <span className="text-muted-foreground"> · {hint}</span>}
      </span>
    </li>
  );
}
