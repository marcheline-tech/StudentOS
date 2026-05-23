// Read-only preview: looks up the Paddle customer by payer email and returns
// the matched customer + best subscription / latest transaction so the user
// can confirm the match before activating premium. Does NOT write to profiles.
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

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ ok: false, reason: "missing_auth" }, 401);
    if (!PADDLE_API_KEY_ACTIVE) return json({ ok: false, reason: "paddle_not_configured" }, 500);

    const supabaseUser = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: { user }, error: userErr } = await supabaseUser.auth.getUser();
    if (userErr || !user) return json({ ok: false, reason: "unauthorized" }, 401);

    // Owner-only: this is an admin diagnostic that returns Paddle PII for arbitrary emails.
    const { data: isOwner } = await supabaseUser.rpc("is_owner_user");
    if (isOwner !== true) return json({ ok: false, reason: "forbidden" }, 403);

    const body = await req.json().catch(() => ({}));
    const raw = (body?.payer_email ?? body?.email ?? "").toString().trim().toLowerCase();
    if (!raw || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw) || raw.length > 255) {
      return json({ ok: false, reason: "invalid_email" }, 400);
    }

    // 1. Find the Paddle customer for this email.
    const search = await paddleFetch(
      `/customers?email=${encodeURIComponent(raw)}&status=active&per_page=10`,
    );
    if (!search.ok) {
      return json({ ok: false, reason: "customer_lookup_failed", detail: search.payload }, 200);
    }
    const matches = (search.payload?.data ?? []) as Array<{
      id: string;
      email: string;
      name?: string | null;
      created_at?: string;
      status?: string;
    }>;
    const match =
      matches.find((c) => c.email?.toLowerCase() === raw) ?? matches[0] ?? null;

    if (!match) {
      return json({
        ok: true,
        environment: PADDLE_ENVIRONMENT,
        email: raw,
        found: false,
        reason: "no_paddle_customer_for_email",
      });
    }

    // 2. Subscriptions for that customer.
    const subs = await paddleFetch(
      `/subscriptions?customer_id=${encodeURIComponent(match.id)}&per_page=50`,
    );
    type Sub = {
      id: string;
      status: string;
      current_billing_period?: { ends_at?: string };
      next_billed_at?: string;
      canceled_at?: string | null;
      items?: Array<{ price?: { id?: string; name?: string } }>;
    };
    const allSubs = subs.ok ? ((subs.payload?.data ?? []) as Sub[]) : [];
    const rank: Record<string, number> = {
      active: 5, trialing: 4, past_due: 3, paused: 2, canceled: 1,
    };
    const sorted = [...allSubs].sort((a, b) => (rank[b.status] ?? 0) - (rank[a.status] ?? 0));
    const best = sorted[0] ?? null;

    let bestSummary: Record<string, unknown> | null = null;
    if (best) {
      const priceId = best.items?.[0]?.price?.id ?? null;
      bestSummary = {
        id: best.id,
        status: best.status,
        plan: planForPriceId(priceId),
        price_id: priceId,
        price_name: best.items?.[0]?.price?.name ?? null,
        ends_at: best.current_billing_period?.ends_at ?? best.next_billed_at ?? null,
        canceled_at: best.canceled_at ?? null,
      };
    }

    // 3. Latest completed transaction (covers lifetime / one-off).
    const txs = await paddleFetch(
      `/transactions?customer_id=${encodeURIComponent(match.id)}&status=completed&per_page=5&order_by=billed_at[DESC]`,
    );
    type Tx = {
      id: string;
      status: string;
      billed_at?: string;
      items?: Array<{ price?: { id?: string; name?: string } }>;
      subscription_id?: string | null;
    };
    const txList = txs.ok ? ((txs.payload?.data ?? []) as Tx[]) : [];
    const latestTx = txList[0] ?? null;
    let latestTxSummary: Record<string, unknown> | null = null;
    if (latestTx) {
      const priceId = latestTx.items?.[0]?.price?.id ?? null;
      latestTxSummary = {
        id: latestTx.id,
        status: latestTx.status,
        billed_at: latestTx.billed_at ?? null,
        plan: planForPriceId(priceId),
        price_id: priceId,
        price_name: latestTx.items?.[0]?.price?.name ?? null,
        subscription_id: latestTx.subscription_id ?? null,
      };
    }

    // Whether activating would produce premium.
    const wouldActivate =
      !!best && (best.status === "active" || best.status === "trialing" || best.status === "past_due")
        ? true
        : (latestTxSummary?.plan ? true : false);

    // Email-match correctness
    const emailExactMatch = match.email?.toLowerCase() === raw;

    return json({
      ok: true,
      environment: PADDLE_ENVIRONMENT,
      email: raw,
      found: true,
      account_user_id: user.id,
      account_email: user.email ?? null,
      customer: {
        id: match.id,
        email: match.email,
        name: match.name ?? null,
        status: match.status ?? null,
        created_at: match.created_at ?? null,
      },
      email_exact_match: emailExactMatch,
      subscription_count: allSubs.length,
      best_subscription: bestSummary,
      latest_transaction: latestTxSummary,
      transaction_count: txList.length,
      would_activate: wouldActivate,
    });
  } catch (e) {
    console.error("paddle-verify-payer error", e);
    return json({ ok: false, reason: "internal", message: String(e) }, 500);
  }
});
