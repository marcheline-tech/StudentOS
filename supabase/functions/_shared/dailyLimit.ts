// Shared free-tier daily-usage gate for AI edge functions.
//
// Counts how many xp_events with the given `reason` the user has logged today
// (UTC) and returns a 403 JSON response if they've hit `freeMax` while not
// premium. We piggyback on xp_events because it already has per-user RLS and
// timestamps, and writing to it doesn't require a new table — the calling
// function should also log a normal XP event as it already does.
//
// Premium check: profiles.is_premium === true AND (premium_until is null OR in future).

import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

export type LimitResult =
  | { allowed: true; isPremium: boolean; usedToday: number; limit: number | null }
  | { allowed: false; response: Response };

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

export async function checkDailyLimit(
  supabase: SupabaseClient,
  userId: string,
  opts: { reason: string; freeMax: number; featureLabel: string },
): Promise<LimitResult> {
  // Premium check
  const { data: profile } = await supabase
    .from("profiles")
    .select("is_premium, premium_until")
    .eq("user_id", userId)
    .maybeSingle();
  const premiumUntilOk =
    !profile?.premium_until ||
    new Date(profile.premium_until as string).getTime() > Date.now();
  const isPremium = !!profile?.is_premium && premiumUntilOk;

  if (isPremium) {
    return { allowed: true, isPremium: true, usedToday: 0, limit: null };
  }

  // Count today's usage of this reason (UTC day window)
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);

  const { count, error } = await supabase
    .from("xp_events")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("reason", opts.reason)
    .gte("created_at", startOfDay.toISOString());

  // Fail-open on infra errors so users aren't blocked by our bug.
  if (error) {
    console.error("checkDailyLimit count error", error);
    return { allowed: true, isPremium: false, usedToday: 0, limit: opts.freeMax };
  }

  const used = count ?? 0;
  if (used >= opts.freeMax) {
    return {
      allowed: false,
      response: new Response(
        JSON.stringify({
          error: `Free daily limit reached for ${opts.featureLabel}.`,
          code: "free_limit_reached",
          feature: opts.featureLabel,
          limit: opts.freeMax,
          used,
        }),
        {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      ),
    };
  }

  return { allowed: true, isPremium: false, usedToday: used, limit: opts.freeMax };
}

/** Convenience: log an xp_events row for usage tracking. Fire-and-forget. */
export async function logUsage(
  supabase: SupabaseClient,
  userId: string,
  reason: string,
  delta = 0,
): Promise<void> {
  const { error } = await supabase
    .from("xp_events")
    .insert({ user_id: userId, reason, delta });
  if (error) console.error("logUsage failed", reason, error);
}
