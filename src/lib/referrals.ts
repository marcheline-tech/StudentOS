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

/** Attach the pending referral code (if any) to the current user. Idempotent. */
export async function claimPendingReferral(): Promise<void> {
  const code = getPendingReferral();
  if (!code) return;
  try {
    // Cast: claim_referral isn't in the generated types yet (no codegen run after migration).
    // Using rpc with `as never` lets us call it without breaking the strict types.
    const { data, error } = await (supabase.rpc as unknown as (
      fn: string,
      args: Record<string, unknown>,
    ) => Promise<{ data: RpcResult<Record<string, unknown>> | null; error: unknown }>)(
      "claim_referral",
      { _code: code },
    );
    if (error) {
      console.warn("claim_referral failed", error);
      return;
    }
    // Always clear after the call so we don't keep retrying a bad code.
    clearPendingReferral();
    if (data && data.ok === false) {
      console.info("referral not applied:", data.reason);
    }
  } catch (e) {
    console.warn("claim_referral threw", e);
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
