// Reusable upgrade prompt shown at high-intent moments (limit hit, locked
// feature, post-quiz, etc.). Dispatched globally via:
//   window.dispatchEvent(new CustomEvent("studentos:upgrade", { detail }))
// or, preferably, through `maybeShowUpgrade()` in `@/lib/upgradeTriggers`
// which respects 24h throttling for soft prompts.
import { useEffect, useState } from "react";
import {
  Crown,
  Sparkles,
  Zap,
  X,
  Target,
  TrendingUp,
  Brain,
  Lock,
  Hourglass,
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
  limit?: number;
  used?: number;
  message?: string;
  /** Optional score for post_quiz variant. */
  score?: { correct: number; total: number };
};

const EVENT = "studentos:upgrade";

/**
 * Low-level dispatch. For most callsites prefer `maybeShowUpgrade()` from
 * `@/lib/upgradeTriggers` — it respects throttling.
 */
export function showUpgradePrompt(reason: UpgradeReason = {}) {
  window.dispatchEvent(new CustomEvent<UpgradeReason>(EVENT, { detail: reason }));
}

type Copy = {
  eyebrow: string;
  headline: (r: UpgradeReason) => string;
  sub: (r: UpgradeReason) => string;
  cta: string;
  perks: { icon: typeof Zap; label: string }[];
};

const VALUE_PERKS = [
  { icon: TrendingUp, label: "Better grades — more practice, more retention" },
  { icon: Hourglass, label: "Less stress — adaptive plan handles the schedule" },
  { icon: Zap, label: "Faster studying — unlimited AI + priority responses" },
];

const COPY: Record<UpgradeVariant, Copy> = {
  default: {
    eyebrow: "StudentOS Premium",
    headline: () => "Study smarter, not harder",
    sub: () =>
      "Unlock unlimited AI tools, smarter planning, and the features that actually move your grade.",
    cta: "Upgrade — $4/mo",
    perks: VALUE_PERKS,
  },
  limit: {
    eyebrow: "Daily limit reached",
    headline: (r) =>
      r.feature ? `You've used today's free ${r.feature}` : "You've reached today's free limit",
    sub: (r) =>
      r.message ??
      "Don't lose your momentum — upgrade to keep studying without interruption.",
    cta: "Keep studying — $4/mo",
    perks: [
      { icon: Zap, label: "Unlimited summaries, quizzes & solver" },
      { icon: Brain, label: "Faster, more detailed AI responses" },
      { icon: TrendingUp, label: "Weakness insights & exam predictor" },
    ],
  },
  post_quiz: {
    eyebrow: "Want better results?",
    headline: (r) =>
      r.score
        ? `You got ${r.score.correct}/${r.score.total}. Ready to level up?`
        : "Want better results next time?",
    sub: () =>
      "Premium unlocks adaptive practice, weakness insights, and an exam predictor that targets what you actually keep missing.",
    cta: "Improve faster — $4/mo",
    perks: [
      { icon: Target, label: "Weakness insights — drill what you keep missing" },
      { icon: Brain, label: "Exam predictor — practice exam-style questions" },
      { icon: TrendingUp, label: "Adaptive plan that adjusts as you improve" },
    ],
  },
  locked_feature: {
    eyebrow: "Premium feature",
    headline: (r) =>
      r.feature ? `${r.feature} is part of Premium` : "This is a Premium feature",
    sub: (r) =>
      r.message ??
      "Unlock smarter studying with the full toolkit — better grades, less stress, faster results.",
    cta: "Unlock — $4/mo",
    perks: VALUE_PERKS,
  },
  second_plan: {
    eyebrow: "Personalized study system",
    headline: () => "Get a study system that adapts to you",
    sub: () =>
      "Free includes one Smart Plan so you can try it. Upgrade to create unlimited adaptive plans for every exam.",
    cta: "Get unlimited plans — $4/mo",
    perks: [
      { icon: Brain, label: "Unlimited Smart Study Plans" },
      { icon: Sparkles, label: "Smart reschedule when you fall behind" },
      { icon: TrendingUp, label: "Plan adapts as your weak spots change" },
    ],
  },
  smart_adjust: {
    eyebrow: "Smart reschedule",
    headline: () => "Let AI rescue your plan",
    sub: () =>
      "Smart reschedule redistributes your remaining workload across the days you have left, focused on your weakest topics.",
    cta: "Unlock smart reschedule — $4/mo",
    perks: [
      { icon: Sparkles, label: "AI rebalances your plan in one click" },
      { icon: Target, label: "Prioritizes your weakest topics" },
      { icon: TrendingUp, label: "Stay on track to your exam date" },
    ],
  },
  trial_used: {
    eyebrow: "Liked your free Smart Plan?",
    headline: () => "You used your free Smart Plan ✨",
    sub: () =>
      "Upgrade to create unlimited adaptive plans, smart-reschedule when you fall behind, and lock in better grades.",
    cta: "Unlock unlimited — $4/mo",
    perks: [
      { icon: Brain, label: "Unlimited Smart Study Plans" },
      { icon: Sparkles, label: "Smart reschedule when life happens" },
      { icon: TrendingUp, label: "Better grades. Less stress." },
    ],
  },
};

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

  const copy = COPY[reason.variant ?? "default"];
  const headline = copy.headline(reason);
  const sub = copy.sub(reason);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-md p-0 overflow-hidden border-0 glass">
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
              {reason.variant === "locked_feature" ? (
                <Lock className="h-5 w-5" />
              ) : (
                <Crown className="h-5 w-5" />
              )}
            </span>
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-primary font-semibold truncate">
                {copy.eyebrow}
              </p>
              <h2 className="text-lg font-semibold tracking-tight leading-snug">
                {headline}
              </h2>
            </div>
          </div>

          <p className="mt-4 text-sm text-muted-foreground">{sub}</p>

          <ul className="mt-5 space-y-2.5">
            {copy.perks.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-2.5 text-sm">
                <span className="h-7 w-7 grid place-items-center rounded-lg bg-primary-soft text-primary shrink-0">
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <span>{label}</span>
              </li>
            ))}
          </ul>

          <div className="mt-6 flex items-center gap-2">
            <Button
              className="rounded-full shadow-soft flex-1"
              onClick={() => {
                setOpen(false);
                void openPremiumCheckout();
              }}
            >
              <Crown className="h-4 w-4 mr-1.5" />
              {copy.cta}
            </Button>
            <Button variant="ghost" className="rounded-full" onClick={() => setOpen(false)}>
              Maybe later
            </Button>
          </div>

          <p className="mt-3 text-[11px] text-center text-muted-foreground">
            Cancel anytime · 7-day refund · Tax included
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
