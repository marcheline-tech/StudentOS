// Re-checks the user's Paddle customer + subscriptions and writes the
// authoritative state back into profiles (paddle_subscription_id, plan,
// premium_until, is_premium). Useful when a webhook was missed or the user
// wants to manually force a refresh.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { cleanPaddleSecret, getPaddleApiBase, getPaddleEnvironment } from "../_shared/paddleConfig.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const PADDLE_API_KEY = cleanPaddleSecret(Deno.env.get("PADDLE_API_KEY"));
const PADDLE_SANDBOX_API_KEY = cleanPaddleSecret(Deno.env.get("PADDLE_SANDBOX_API_KEY"));
const PADDLE_ENVIRONMENT = getPaddleEnvironment("sandbox");
const PADDLE_API_BASE = getPaddleApiBase(PADDLE_ENVIRONMENT);
const PADDLE_API_KEY_ACTIVE =
  PADDLE_ENVIRONMENT === "sandbox" ? PADDLE_SANDBOX_API_KEY : PADDLE_API_KEY;

const PRICE_MONTHLY = cleanPaddleSecret(Deno.env.get("PADDLE_PRICE_ID_MONTHLY"));
const PRICE_YEARLY = cleanPaddleSecret(Deno.env.get("PADDLE_PRICE_ID_YEARLY"));
const PRICE_LIFETIME = cleanPaddleSecret(Deno.env.get("PADDLE_PRICE_ID_LIFETIME"));
const SBX_PRICE_MONTHLY = cleanPaddleSecret(Deno.env.get("PADDLE_SANDBOX_PRICE_ID_MONTHLY"));
const SBX_PRICE_YEARLY = cleanPaddleSecret(Deno.env.get("PADDLE_SANDBOX_PRICE_ID_YEARLY"));
const SBX_PRICE_LIFETIME = cleanPaddleSecret(Deno.env.get("PADDLE_SANDBOX_PRICE_ID_LIFETIME"));

function planForPriceId(priceId: string | null | undefined): string | null {
  if (!priceId) return null;
  if (priceId === PRICE_MONTHLY || priceId === SBX_PRICE_MONTHLY) return "monthly";
  if (priceId === PRICE_YEARLY || priceId === SBX_PRICE_YEARLY) return "yearly";
  if (priceId === PRICE_LIFETIME || priceId === SBX_PRICE_LIFETIME) return "lifetime";
  return null;
}

async function paddleFetch(path: string) {
  const res = await fetch(`${PADDLE_API_BASE}${path}`, {
    headers: {
      Authorization: `Bearer ${PADDLE_API_KEY_ACTIVE}`,
      "Content-Type": "application/json",
    },
  });
  const payload = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, payload };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "missing_auth" }, 401);
    if (!PADDLE_API_KEY_ACTIVE) return json({ error: "paddle_not_configured" }, 500);

    const supabaseUser = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: { user }, error: userErr } = await supabaseUser.auth.getUser();
    if (userErr || !user) return json({ error: "unauthorized" }, 401);

    // Optional payer email override — useful when the Paddle checkout was
    // completed with a different email than the user's account email.
    let payerEmail: string | null = null;
    try {
      const body = await req.json().catch(() => ({}));
      const raw = (body?.payer_email ?? body?.email ?? "").toString().trim().toLowerCase();
      if (raw && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw) && raw.length <= 255) {
        payerEmail = raw;
      }
    } catch (_) { /* ignore */ }

    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("paddle_customer_id, paddle_subscription_id, email, plan, premium_until, is_premium")
      .eq("user_id", user.id)
      .maybeSingle();

    // If a payer email was supplied, ALWAYS resolve via that email and ignore
    // the stored customer id (the stored one might belong to a different payer).
    let customerId = payerEmail ? null : (profile?.paddle_customer_id ?? null);

    if (!customerId) {
      const email = payerEmail ?? user.email ?? profile?.email;
      if (!email) {
        return json({ ok: false, reason: "no_customer_and_no_email" }, 200);
      }
      const search = await paddleFetch(
        `/customers?email=${encodeURIComponent(email)}&status=active&per_page=10`,
      );
      if (!search.ok) {
        console.error("Paddle customer search failed", search.payload);
        return json({ ok: false, reason: "customer_lookup_failed", detail: search.payload }, 200);
      }
      const matches = (search.payload?.data ?? []) as Array<{ id: string; email: string }>;
      const match = matches.find((c) => c.email?.toLowerCase() === email.toLowerCase()) ?? matches[0];
      if (!match) {
        return json({ ok: false, reason: "no_paddle_customer_for_email", email }, 200);
      }
      customerId = match.id;
    }

    // List subscriptions for this customer.
    const subs = await paddleFetch(
      `/subscriptions?customer_id=${encodeURIComponent(customerId)}&per_page=50`,
    );
    if (!subs.ok) {
      console.error("Paddle subscriptions list failed", subs.payload);
      return json({ ok: false, reason: "subscriptions_lookup_failed", detail: subs.payload }, 200);
    }

    type Sub = {
      id: string;
      status: string;
      current_billing_period?: { ends_at?: string };
      next_billed_at?: string;
      canceled_at?: string | null;
      items?: Array<{ price?: { id?: string } }>;
    };
    const allSubs = (subs.payload?.data ?? []) as Sub[];

    // Pick the "best" subscription: active > trialing > past_due > paused > canceled.
    const rank: Record<string, number> = {
      active: 5, trialing: 4, past_due: 3, paused: 2, canceled: 1,
    };
    const sorted = [...allSubs].sort((a, b) => (rank[b.status] ?? 0) - (rank[a.status] ?? 0));
    const best = sorted[0];

    const update: Record<string, unknown> = {
      paddle_customer_id: customerId,
      updated_at: new Date().toISOString(),
    };

    let result: Record<string, unknown> = {
      ok: true,
      customer_id: customerId,
      subscription_count: allSubs.length,
    };

    if (best) {
      const priceId = best.items?.[0]?.price?.id ?? null;
      const plan = planForPriceId(priceId);
      const endsAt = best.current_billing_period?.ends_at ?? best.next_billed_at ?? null;
      const isActive = best.status === "active" || best.status === "trialing" || best.status === "past_due";

      update.paddle_subscription_id = best.id;
      if (plan) update.plan = plan;
      if (endsAt) update.premium_until = endsAt;
      update.is_premium = isActive;

      result = {
        ...result,
        subscription_id: best.id,
        status: best.status,
        plan,
        premium_until: endsAt,
        is_premium: isActive,
      };
    } else {
      // No subscription — fall back to the most recent COMPLETED transaction
      // for this customer (covers lifetime / one-off purchases).
      const txs = await paddleFetch(
        `/transactions?customer_id=${encodeURIComponent(customerId)}&status=completed&per_page=20&order_by=billed_at[DESC]`,
      );
      type Tx = {
        id: string;
        status: string;
        billed_at?: string;
        items?: Array<{ price?: { id?: string } }>;
        subscription_id?: string | null;
      };
      const txList = (txs.payload?.data ?? []) as Tx[];
      const latestTx = txList[0];

      if (latestTx) {
        const priceId = latestTx.items?.[0]?.price?.id ?? null;
        const plan = planForPriceId(priceId);
        if (plan === "lifetime") {
          update.plan = "lifetime";
          update.is_premium = true;
          update.premium_until = null;
        } else if (plan) {
          // Treat the latest paid txn as a 1-month / 1-year grant.
          const months = plan === "yearly" ? 12 : 1;
          const ends = new Date();
          ends.setMonth(ends.getMonth() + months);
          update.plan = plan;
          update.is_premium = true;
          update.premium_until = ends.toISOString();
        }
        if (latestTx.subscription_id) update.paddle_subscription_id = latestTx.subscription_id;
        result = {
          ...result,
          status: "linked_via_transaction",
          transaction_id: latestTx.id,
          plan,
          premium_until: update.premium_until ?? null,
          is_premium: update.is_premium ?? false,
        };
      } else if (profile?.plan !== "lifetime") {
        update.is_premium = false;
        update.paddle_subscription_id = null;
        result = { ...result, status: "no_subscription_or_transaction" };
      } else {
        result = { ...result, status: "no_subscription_lifetime_kept" };
      }
    }

    const { error: updErr } = await supabaseAdmin
      .from("profiles")
      .update(update)
      .eq("user_id", user.id);
    if (updErr) {
      console.error("profile update failed", updErr);
      return json({ ok: false, reason: "profile_update_failed", detail: updErr.message }, 500);
    }

    return json(result);
  } catch (e) {
    console.error("paddle-sync-subscription error", e);
    return json({ ok: false, reason: "internal", message: String(e) }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
