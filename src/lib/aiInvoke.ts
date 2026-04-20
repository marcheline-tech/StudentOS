// Wrapper around supabase.functions.invoke that detects free-tier limit
// responses (403 with code "free_limit_reached") and rate-limits, surfacing
// the upgrade modal automatically. Returns the parsed data on success.
import { supabase } from "@/integrations/supabase/client";
import { showUpgradePrompt } from "@/components/UpgradeModal";
import { toast } from "sonner";

type InvokeOptions = { body?: unknown };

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
  const { data, error } = await supabase.functions.invoke<T>(functionName, options);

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
        message: parsed.error
          ? `${parsed.error} Don't lose your momentum — upgrade to keep studying without interruption.`
          : undefined,
      });
      throw new AILimitError(parsed);
    }

    const msg = parsed?.error ?? error.message ?? "Request failed";
    throw new Error(msg);
  }

  return data as T;
}

/** Helper to show the upgrade modal directly (e.g. when clicking a locked feature). */
export function promptUpgrade(feature?: string, message?: string) {
  showUpgradePrompt({ feature, message });
}
