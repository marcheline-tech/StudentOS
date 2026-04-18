// Referral system client helpers
//
// Flow:
// 1. Anywhere we see ?ref=CODE in the URL, we stash it in localStorage
//    (`pendingReferral`) so it survives the OAuth round-trip / email confirmation.
// 2. On the first authenticated session after signup, we call claim_referral()
//    which writes a pending row in public.referrals via SECURITY DEFINER RPC.
// 3. When the user finishes onboarding (profiles.onboarded -> true), we call
//    qualify_referral() which promotes the row to "qualified" and grants
//    the referrer 1 day of premium per 3 qualified referrals.
//
// All multi-table writes happen server-side in the RPCs so RLS stays strict.

import { supabase } from "@/integrations/supabase/client";

const STORAGE_KEY = "pendingReferral";

/** Stash an inbound ?ref= code so it survives the auth round-trip. */
export function capturePendingReferralFromUrl(): void {
  if (typeof window === "undefined") return;
  try {
    const url = new URL(window.location.href);
    const code = url.searchParams.get("ref");
    if (code && code.trim().length > 0) {
      localStorage.setItem(STORAGE_KEY, code.trim().toUpperCase());
    }
  } catch {
    // ignore — bad URL parsing shouldn't break the page
  }
}

export function getPendingReferral(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(STORAGE_KEY);
}

export function clearPendingReferral(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(STORAGE_KEY);
}

type RpcResult<T> = T & { ok: boolean; reason?: string };

type ClaimResult = { ok: boolean; reason?: string };

/** Low-level call to claim_referral RPC. Returns the RPC result (or a thrown reason). */
export async function claimReferralCode(code: string): Promise<ClaimResult> {
  const trimmed = code.trim().toUpperCase();
  if (!trimmed) return { ok: false, reason: "empty_code" };
  try {
    const { data, error } = await (supabase.rpc as unknown as (
      fn: string,
      args: Record<string, unknown>,
    ) => Promise<{ data: ClaimResult | null; error: unknown }>)(
      "claim_referral",
      { _code: trimmed },
    );
    if (error) {
      console.warn("claim_referral failed", error);
      return { ok: false, reason: "rpc_error" };
    }
    return data ?? { ok: false, reason: "no_result" };
  } catch (e) {
    console.warn("claim_referral threw", e);
    return { ok: false, reason: "threw" };
  }
}

/** Attach the pending referral code (if any) to the current user. Idempotent. */
export async function claimPendingReferral(): Promise<void> {
  const code = getPendingReferral();
  if (!code) return;
  const result = await claimReferralCode(code);
  // Always clear after the call so we don't keep retrying a bad code.
  clearPendingReferral();
  if (!result.ok) {
    console.info("referral not applied:", result.reason);
  }
}

/** Mark the current user's referral as qualified (called after onboarding). */
export async function qualifyMyReferral(): Promise<void> {
  try {
    const { error } = await (supabase.rpc as unknown as (
      fn: string,
    ) => Promise<{ error: unknown }>)("qualify_referral");
    if (error) console.warn("qualify_referral failed", error);
  } catch (e) {
    console.warn("qualify_referral threw", e);
  }
}

export type ReferralStats = {
  ok: boolean;
  code: string | null;
  qualified: number;
  pending: number;
  premium_until: string | null;
  until_next_reward: number;
};

export async function getMyReferralStats(): Promise<ReferralStats | null> {
  try {
    const { data, error } = await (supabase.rpc as unknown as (
      fn: string,
    ) => Promise<{ data: ReferralStats | null; error: unknown }>)(
      "get_my_referral_stats",
    );
    if (error) {
      console.warn("get_my_referral_stats failed", error);
      return null;
    }
    return data;
  } catch (e) {
    console.warn("get_my_referral_stats threw", e);
    return null;
  }
}

export function buildReferralLink(code: string): string {
  if (typeof window === "undefined") return `?ref=${code}`;
  return `${window.location.origin}/auth?mode=signup&ref=${code}`;
}
