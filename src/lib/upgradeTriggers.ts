// Client-side helpers for throttling upgrade prompts + tracking the
// "trial taste" (one free Smart Study Plan generation).
//
// Throttle rules ("Balanced" frequency):
//   - Hard gates (limit, locked_feature) → always fire (handled at call site).
//   - Soft prompts (post_quiz, second_plan, smart_adjust, trial_used) →
//     max once per 24h per variant key.
//
// State lives in localStorage. This is NOT a security boundary — it's a UX
// courtesy so we don't nag users. Real gating still happens server-side
// (edge functions) and via existing client-side checks.

import {
  showUpgradePrompt,
  type UpgradeReason,
  type UpgradeVariant,
} from "@/components/UpgradeModal";

const THROTTLED: UpgradeVariant[] = [
  "post_quiz",
  "second_plan",
  "smart_adjust",
  "trial_used",
];
const TWENTY_FOUR_HOURS = 24 * 60 * 60 * 1000;

const THROTTLE_KEY = (variant: string) => `studentos:upgrade-shown:${variant}`;
const TRIAL_PLAN_KEY = "studentos:trial-plan-used";
const TRIAL_PLAN_PROMPT_KEY = "studentos:trial-plan-prompt-shown";

/** Show an upgrade prompt, respecting per-variant 24h throttling for soft variants. */
export function maybeShowUpgrade(reason: UpgradeReason): boolean {
  const variant: UpgradeVariant = reason.variant ?? "default";
  if (THROTTLED.includes(variant) && wasShownRecently(variant)) return false;
  if (THROTTLED.includes(variant)) markShown(variant);
  showUpgradePrompt(reason);
  return true;
}

function wasShownRecently(variant: string): boolean {
  try {
    const raw = localStorage.getItem(THROTTLE_KEY(variant));
    if (!raw) return false;
    const ts = Number(raw);
    if (!Number.isFinite(ts)) return false;
    return Date.now() - ts < TWENTY_FOUR_HOURS;
  } catch {
    return false;
  }
}

function markShown(variant: string) {
  try {
    localStorage.setItem(THROTTLE_KEY(variant), String(Date.now()));
  } catch {
    /* ignore quota / private mode */
  }
}

// ---------- Trial taste: free Smart Study Plan ----------

export function hasUsedTrialPlan(): boolean {
  try {
    return localStorage.getItem(TRIAL_PLAN_KEY) === "1";
  } catch {
    return false;
  }
}

export function markTrialPlanUsed() {
  try {
    localStorage.setItem(TRIAL_PLAN_KEY, "1");
  } catch {
    /* ignore */
  }
}

export function trialPlanPromptShown(): boolean {
  try {
    return localStorage.getItem(TRIAL_PLAN_PROMPT_KEY) === "1";
  } catch {
    return false;
  }
}

export function markTrialPlanPromptShown() {
  try {
    localStorage.setItem(TRIAL_PLAN_PROMPT_KEY, "1");
  } catch {
    /* ignore */
  }
}
