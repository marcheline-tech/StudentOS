// Wrapper around supabase.functions.invoke that detects free-tier limit
// responses (403 with code "free_limit_reached") and rate-limits, surfacing
// the upgrade modal automatically. Returns the parsed data on success.
import { supabase } from "@/integrations/supabase/client";
import { showUpgradePrompt } from "@/components/UpgradeModal";
import { consumePremiumTrial, getTrialState } from "@/lib/trial";
import { toast } from "sonner";


type InvokeOptions = {
  body?: unknown;
  /**
   * If true, a successful call will end the user's one-time premium trial
   * right away (used for premium-gated AI generations). Has no effect for
   * paying premium users.
   */
  consumesTrial?: boolean;
};

type LimitErrorPayload = {
  error?: string;
  code?: string;
  feature?: string;
  limit?: number;
  used?: number;
};

export class AILimitError extends Error {
  feature?: string;
  limit?: number;
  constructor(payload: LimitErrorPayload) {
    super(payload.error ?? "Free daily limit reached");
    this.name = "AILimitError";
    this.feature = payload.feature;
    this.limit = payload.limit;
  }
}

/**
 * Invoke an edge function and route free-tier 403s through the upgrade modal.
 * Throws on error; returns `data` on success.
 */
export async function invokeAI<T = unknown>(
  functionName: string,
  options: InvokeOptions = {},
): Promise<T> {
  // Snapshot trial state BEFORE the call so we only consume it once and only
  // when the user was actually using their trial (not paid premium).
  let trialActiveBefore = false;
  if (options.consumesTrial) {
    try {
      const { data } = await supabase
        .from("profiles")
        .select("is_premium, premium_until, plan, trial_started_at, trial_expires_at")
        .maybeSingle();
      const trial = getTrialState(data ?? null);
      const paidActive =
        !!data?.is_premium &&
        !!data?.plan &&
        (!data?.premium_until || new Date(data.premium_until).getTime() > Date.now());
      trialActiveBefore = !paidActive && trial.isActive;
    } catch {
      // If the lookup fails we just skip the auto-consume — don't block the call.
      trialActiveBefore = false;
    }
  }

  const { data, error } = await supabase.functions.invoke<T>(functionName, {
    body: options.body,
  });

  if (error) {
    // supabase-js wraps non-2xx as FunctionsHttpError. Try to read the body.
    let parsed: LimitErrorPayload | null = null;
    const ctx = (error as unknown as { context?: Response }).context;
    if (ctx && typeof ctx.text === "function") {
      try {
        const txt = await ctx.text();
        parsed = txt ? (JSON.parse(txt) as LimitErrorPayload) : null;
      } catch {
        parsed = null;
      }
    }

    if (parsed?.code === "free_limit_reached") {
      showUpgradePrompt({
        variant: "limit",
        feature: parsed.feature,
        limit: parsed.limit,
        used: parsed.used,
        message: parsed.error,
      });
      throw new AILimitError(parsed);
    }

    const msg = parsed?.error ?? error.message ?? "Request failed";
    throw new Error(msg);
  }

  // Success: if this call consumed the trial, end it now so all gated UI
  // flips back to the free/locked state immediately.
  if (options.consumesTrial && trialActiveBefore) {
    void consumePremiumTrial(functionName).then((res) => {
      if (res.ok) {
        toast.message("Premium trial used", {
          description: "You're back on the free plan. Upgrade to keep premium access.",
        });
      }
    });
  }

  return data as T;
}

/** Helper to show the upgrade modal directly (e.g. when clicking a locked feature). */
export function promptUpgrade(feature?: string, message?: string) {
  showUpgradePrompt({ feature, message });
}
