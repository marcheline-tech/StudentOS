// One-time premium trial helpers.
//
// A user can activate a single time-limited "Premium Trial" that unlocks the
// premium feature set for a short window. After it expires (or if it was never
// activated), gated features fall back to their free behavior.
//
// Truth lives in `profiles.trial_started_at` / `profiles.trial_expires_at`,
// activated server-side via the `activate_premium_trial` RPC.

import { supabase } from "@/integrations/supabase/client";

export type TrialState = {
  /** Whether this user has ever activated their one-time trial. */
  hasUsed: boolean;
  /** Whether the trial is currently within its active window. */
  isActive: boolean;
  /** ISO timestamp when the trial started (null if never activated). */
  startedAt: string | null;
  /** ISO timestamp when the trial expires (null if never activated). */
  expiresAt: string | null;
  /** Milliseconds remaining (0 if expired or never started). */
  remainingMs: number;
};

type TrialFields = {
  trial_started_at: string | null;
  trial_expires_at: string | null;
};

/** Compute a TrialState from the raw trial fields on a profile row. */
export function getTrialState(p: TrialFields | null | undefined): TrialState {
  const startedAt = p?.trial_started_at ?? null;
  const expiresAt = p?.trial_expires_at ?? null;
  const hasUsed = !!startedAt;
  const expiresMs = expiresAt ? new Date(expiresAt).getTime() : 0;
  const remainingMs = Math.max(0, expiresMs - Date.now());
  const isActive = hasUsed && remainingMs > 0;
  return { hasUsed, isActive, startedAt, expiresAt, remainingMs };
}

/**
 * Returns true if the user currently has effective premium access from any
 * source (paid plan, lifetime, or active trial).
 */
export function hasEffectivePremium(profile: {
  is_premium?: boolean | null;
  premium_until?: string | null;
  trial_started_at?: string | null;
  trial_expires_at?: string | null;
} | null | undefined): boolean {
  if (!profile) return false;
  const paidActive =
    !!profile.is_premium &&
    (!profile.premium_until || new Date(profile.premium_until).getTime() > Date.now());
  if (paidActive) return true;
  return getTrialState({
    trial_started_at: profile.trial_started_at ?? null,
    trial_expires_at: profile.trial_expires_at ?? null,
  }).isActive;
}

/** Friendly remaining time, e.g. "23h 12m" or "4m". */
export function formatTrialRemaining(remainingMs: number): string {
  if (remainingMs <= 0) return "expired";
  const totalMin = Math.floor(remainingMs / 60_000);
  const days = Math.floor(totalMin / (60 * 24));
  const hours = Math.floor((totalMin % (60 * 24)) / 60);
  const mins = totalMin % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${Math.max(1, mins)}m`;
}

/**
 * Activate the one-time premium trial for the current user.
 * Returns the new trial window on success, or an error reason.
 */
export async function activatePremiumTrial(durationMinutes = 24 * 60): Promise<
  | { ok: true; startedAt: string; expiresAt: string }
  | { ok: false; reason: string; startedAt?: string; expiresAt?: string }
> {
  const { data, error } = await supabase.rpc("activate_premium_trial", {
    _duration_minutes: durationMinutes,
  });
  if (error) {
    return { ok: false, reason: error.message };
  }
  const payload = (data ?? {}) as Record<string, unknown>;
  if (payload.ok === true) {
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("studentos:trial-activated", {
          detail: {
            startedAt: payload.trial_started_at,
            expiresAt: payload.trial_expires_at,
          },
        }),
      );
    }
    return {
      ok: true,
      startedAt: String(payload.trial_started_at),
      expiresAt: String(payload.trial_expires_at),
    };
  }
  return {
    ok: false,
    reason: String(payload.reason ?? "unknown_error"),
    startedAt: payload.trial_started_at ? String(payload.trial_started_at) : undefined,
    expiresAt: payload.trial_expires_at ? String(payload.trial_expires_at) : undefined,
  };
}

/**
 * Convenience: end the trial only if the user is *currently* on an active
 * trial (and not a paying premium user). Safe to call after any premium-gated
 * action — does nothing for free or paid-premium users.
 */
export async function consumeTrialIfActive(reason?: string): Promise<boolean> {
  try {
    const { data } = await supabase
      .from("profiles")
      .select("is_premium, premium_until, plan, trial_started_at, trial_expires_at")
      .maybeSingle();
    if (!data) return false;
    const paidActive =
      !!data.is_premium &&
      !!data.plan &&
      (!data.premium_until || new Date(data.premium_until).getTime() > Date.now());
    if (paidActive) return false;
    const trial = getTrialState(data);
    if (!trial.isActive) return false;
    const res = await consumePremiumTrial(reason);
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * End the user's active premium trial right now (e.g. immediately after the
 * first premium-gated action completes). Paying premium users are unaffected.
 *
 * Also dispatches a `studentos:trial-consumed` window event so the auth
 * context can refresh and the UI flips to the free/locked state instantly.
 */
export async function consumePremiumTrial(reason?: string): Promise<
  | { ok: true; reason: string; expiresAt?: string }
  | { ok: false; reason: string }
> {
  const { data, error } = await supabase.rpc("consume_premium_trial", {
    _reason: reason ?? null,
  });
  if (error) {
    return { ok: false, reason: error.message };
  }
  const payload = (data ?? {}) as Record<string, unknown>;
  if (payload.ok === true) {
    // Notify listeners so the UI re-gates without waiting for a manual reload.
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("studentos:trial-consumed", {
          detail: {
            reason: payload.reason,
            expiresAt: payload.trial_expires_at,
          },
        }),
      );
    }
    return {
      ok: true,
      reason: String(payload.reason ?? "consumed"),
      expiresAt: payload.trial_expires_at ? String(payload.trial_expires_at) : undefined,
    };
  }
  return { ok: false, reason: String(payload.reason ?? "unknown_error") };
}
