// Promo / referral redemption helpers.
//
// Users may receive either:
//   - a referral code (8 chars, A-Z 2-9 alphabet) — qualifies the referrer
//   - a promo code (owner-issued) — grants N days of premium directly
//
// `redeemAnyCode` tries the promo path first; if the code isn't a promo,
// it falls back to attaching it as a referral. Both sides are idempotent.

import { supabase } from "@/integrations/supabase/client";

type RedeemPromoResult = {
  ok: boolean;
  reason?: string;
  days_granted?: number;
  premium_until?: string;
};

const callRpc = supabase.rpc as unknown as (
  fn: string,
  args?: Record<string, unknown>,
) => Promise<{ data: unknown; error: unknown }>;

/** Redeems a promo code directly. */
export async function redeemPromoCode(code: string): Promise<RedeemPromoResult> {
  const { data, error } = await callRpc("redeem_promo_code", { _code: code });
  if (error) {
    return { ok: false, reason: (error as { message?: string }).message ?? "rpc_error" };
  }
  return (data as RedeemPromoResult) ?? { ok: false, reason: "no_response" };
}

/** Try promo first, then referral. Returns a friendly status. */
export async function redeemAnyCode(code: string): Promise<{
  ok: boolean;
  kind?: "promo" | "referral";
  message: string;
  daysGranted?: number;
}> {
  const trimmed = code.trim();
  if (!trimmed) return { ok: false, message: "Enter a code first." };

  const promo = await redeemPromoCode(trimmed);
  if (promo.ok) {
    return {
      ok: true,
      kind: "promo",
      daysGranted: promo.days_granted,
      message: `${promo.days_granted} day${promo.days_granted === 1 ? "" : "s"} of premium added 🎉`,
    };
  }

  // If it's a real promo code that the user already used or that's exhausted,
  // surface that exact reason rather than retrying as a referral.
  const blockingPromoReasons = new Set([
    "already_redeemed",
    "max_redemptions_reached",
    "expired",
  ]);
  if (promo.reason && blockingPromoReasons.has(promo.reason)) {
    return { ok: false, message: humanizePromoReason(promo.reason) };
  }

  // Otherwise treat as a referral attempt.
  const { data, error } = await callRpc("claim_referral", { _code: trimmed });
  if (error) {
    return { ok: false, message: "Couldn't redeem that code." };
  }
  const ref = (data ?? {}) as { ok?: boolean; reason?: string };
  if (ref.ok) {
    return { ok: true, kind: "referral", message: "Referral code applied — thanks!" };
  }
  return { ok: false, message: humanizeReferralReason(ref.reason) };
}

function humanizePromoReason(r: string): string {
  switch (r) {
    case "already_redeemed": return "You've already used this code.";
    case "max_redemptions_reached": return "This code has reached its redemption limit.";
    case "expired": return "This code has expired.";
    default: return "Invalid code.";
  }
}

function humanizeReferralReason(r?: string): string {
  switch (r) {
    case "invalid_code": return "We don't recognize that code.";
    case "self_referral": return "You can't redeem your own code.";
    case "already_referred": return "You've already used a referral code.";
    case "empty_code": return "Enter a code first.";
    default: return "Couldn't redeem that code.";
  }
}

// ====== Owner-only admin helpers ======

export type AdminPromoCode = {
  id: string;
  code: string;
  days_granted: number;
  max_redemptions: number;
  redemptions_used: number;
  expires_at: string | null;
  notes: string | null;
  created_at: string;
};

export async function adminListPromoCodes(): Promise<AdminPromoCode[]> {
  const { data, error } = await callRpc("admin_list_promo_codes");
  if (error) throw new Error((error as { message?: string }).message ?? "list_failed");
  return (data as AdminPromoCode[]) ?? [];
}

export async function adminCreatePromoCode(input: {
  code: string;
  days_granted: number;
  max_redemptions: number;
  expires_at: string | null;
  notes: string | null;
}): Promise<{ ok: boolean; reason?: string; id?: string; code?: string }> {
  const { data, error } = await callRpc("admin_create_promo_code", {
    _code: input.code,
    _days_granted: input.days_granted,
    _max_redemptions: input.max_redemptions,
    _expires_at: input.expires_at,
    _notes: input.notes,
  });
  if (error) return { ok: false, reason: (error as { message?: string }).message ?? "rpc_error" };
  return (data as { ok: boolean }) as { ok: boolean; reason?: string; id?: string; code?: string };
}

export async function adminDeletePromoCode(id: string): Promise<void> {
  const { error } = await callRpc("admin_delete_promo_code", { _id: id });
  if (error) throw new Error((error as { message?: string }).message ?? "delete_failed");
}

export type AdminPromoRedemption = {
  user_id: string;
  email: string | null;
  display_name: string | null;
  days_granted: number;
  redeemed_at: string;
};

export async function adminListPromoRedemptions(promoCodeId: string): Promise<AdminPromoRedemption[]> {
  const { data, error } = await callRpc("admin_list_promo_redemptions", { _promo_code_id: promoCodeId });
  if (error) throw new Error((error as { message?: string }).message ?? "list_failed");
  return (data as AdminPromoRedemption[]) ?? [];
}
