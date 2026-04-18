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

const callRpc = (
  fn: string,
  args?: Record<string, unknown>,
): Promise<{ data: unknown; error: unknown }> =>
  (supabase.rpc as unknown as (
    fn: string,
    args?: Record<string, unknown>,
  ) => Promise<{ data: unknown; error: unknown }>)(fn, args);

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

/**
 * Aggregates redemption counts per day for the last `days` days across every
 * promo code. Returns an array of length `days`, oldest first, with zero-filled
 * gaps so charts render evenly.
 */
export async function adminRedemptionsPerDay(days = 30): Promise<{ date: string; count: number }[]> {
  const codes = await adminListPromoCodes();

  // Build empty buckets for the last N days (UTC dates, oldest first).
  const buckets = new Map<string, number>();
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setUTCDate(d.getUTCDate() - i);
    buckets.set(d.toISOString().slice(0, 10), 0);
  }

  // Fetch redeemers in parallel (skip codes with zero usage).
  const lists = await Promise.all(
    codes
      .filter((c) => c.redemptions_used > 0)
      .map((c) => adminListPromoRedemptions(c.id).catch(() => [] as AdminPromoRedemption[])),
  );

  for (const list of lists) {
    for (const r of list) {
      const day = r.redeemed_at.slice(0, 10); // YYYY-MM-DD (UTC from Postgres)
      if (buckets.has(day)) buckets.set(day, (buckets.get(day) ?? 0) + 1);
    }
  }

  return Array.from(buckets.entries()).map(([date, count]) => ({ date, count }));
}

// ====== CSV export ======

const csvEscape = (v: unknown): string => {
  if (v === null || v === undefined) return "";
  const s = String(v);
  // Quote if contains comma, quote, newline, or leading/trailing whitespace.
  if (/[",\n\r]/.test(s) || s !== s.trim()) return `"${s.replace(/"/g, '""')}"`;
  return s;
};

const toCsvRow = (cells: unknown[]): string => cells.map(csvEscape).join(",");

/**
 * Builds a CSV of every code and its redeemers. Codes with zero redemptions
 * still appear as a single row so you can see them in the export.
 */
export async function adminExportPromoCodesCsv(): Promise<string> {
  const codes = await adminListPromoCodes();
  const header = [
    "code", "days_granted", "max_redemptions", "redemptions_used",
    "expires_at", "code_created_at", "notes",
    "redeemer_email", "redeemer_display_name", "redeemed_at", "premium_days_granted",
  ];
  const rows: string[] = [toCsvRow(header)];

  // Fetch redeemers for codes that have any. Sequential to keep it simple.
  for (const c of codes) {
    const base = [
      c.code, c.days_granted, c.max_redemptions, c.redemptions_used,
      c.expires_at ?? "", c.created_at, c.notes ?? "",
    ];
    if (c.redemptions_used === 0) {
      rows.push(toCsvRow([...base, "", "", "", ""]));
      continue;
    }
    let redeemers: AdminPromoRedemption[] = [];
    try {
      redeemers = await adminListPromoRedemptions(c.id);
    } catch {
      // Skip silently — the code itself is still in the export.
    }
    if (redeemers.length === 0) {
      rows.push(toCsvRow([...base, "", "", "", ""]));
      continue;
    }
    for (const r of redeemers) {
      rows.push(toCsvRow([...base, r.email ?? "", r.display_name ?? "", r.redeemed_at, r.days_granted]));
    }
  }

  return rows.join("\r\n");
}
