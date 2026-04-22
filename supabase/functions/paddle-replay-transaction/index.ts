// Re-polls Paddle for the user's latest transaction and forwards it to the
// paddle-webhook function as if Paddle had just delivered it. Useful when a
// webhook delivery was missed / failed.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const PADDLE_API_KEY = (Deno.env.get("PADDLE_API_KEY") ?? "").trim();
const PADDLE_SANDBOX_API_KEY = (Deno.env.get("PADDLE_SANDBOX_API_KEY") ?? "").trim();
const PADDLE_ENVIRONMENT =
  (Deno.env.get("PADDLE_ENVIRONMENT") ?? "live").toLowerCase() === "sandbox"
    ? "sandbox"
    : "live";
const PADDLE_API_BASE =
  PADDLE_ENVIRONMENT === "sandbox"
    ? "https://sandbox-api.paddle.com"
    : "https://api.paddle.com";
const PADDLE_API_KEY_ACTIVE =
  PADDLE_ENVIRONMENT === "sandbox" ? PADDLE_SANDBOX_API_KEY : PADDLE_API_KEY;

const PADDLE_WEBHOOK_SECRET = Deno.env.get("PADDLE_WEBHOOK_SECRET") ?? "";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;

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

async function signPayload(ts: string, body: string, secret: string) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(`${ts}:${body}`));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "missing_auth" }, 401);
    if (!PADDLE_API_KEY_ACTIVE) return json({ error: "paddle_not_configured" }, 500);
    if (!PADDLE_WEBHOOK_SECRET) return json({ error: "webhook_secret_missing" }, 500);

    const supabaseUser = createClient(
      SUPABASE_URL,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const supabaseAdmin = createClient(
      SUPABASE_URL,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: { user }, error: userErr } = await supabaseUser.auth.getUser();
    if (userErr || !user) return json({ error: "unauthorized" }, 401);

    let payerEmail: string | null = null;
    try {
      const body = await req.json().catch(() => ({}));
      const raw = (body?.payer_email ?? "").toString().trim().toLowerCase();
      if (raw && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw) && raw.length <= 255) {
        payerEmail = raw;
      }
    } catch (_) { /* ignore */ }

    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("paddle_customer_id, email")
      .eq("user_id", user.id)
      .maybeSingle();

    // Resolve Paddle customer ID.
    let customerId = payerEmail ? null : (profile?.paddle_customer_id ?? null);
    if (!customerId) {
      const email = payerEmail ?? user.email ?? profile?.email;
      if (!email) return json({ ok: false, reason: "no_customer_and_no_email" });
      const search = await paddleFetch(
        `/customers?email=${encodeURIComponent(email)}&per_page=10`,
      );
      if (!search.ok) {
        return json({ ok: false, reason: "customer_lookup_failed", detail: search.payload });
      }
      const matches = (search.payload?.data ?? []) as Array<{ id: string; email: string }>;
      const match = matches.find((c) => c.email?.toLowerCase() === email.toLowerCase()) ?? matches[0];
      if (!match) return json({ ok: false, reason: "no_paddle_customer_for_email", email });
      customerId = match.id;
    }

    // Fetch latest completed transaction for this customer.
    const txs = await paddleFetch(
      `/transactions?customer_id=${encodeURIComponent(customerId)}&status=completed&per_page=5&order_by=billed_at[DESC]`,
    );
    if (!txs.ok) {
      return json({ ok: false, reason: "transactions_lookup_failed", detail: txs.payload });
    }
    const txList = (txs.payload?.data ?? []) as Array<Record<string, unknown>>;
    const latest = txList[0];
    if (!latest) {
      return json({ ok: false, reason: "no_completed_transactions", customer_id: customerId });
    }

    // Inject our user_id into custom_data so the webhook reconciler matches.
    const enriched = {
      ...latest,
      custom_data: {
        ...((latest as { custom_data?: Record<string, unknown> }).custom_data ?? {}),
        user_id: user.id,
      },
    };

    const replayEvent = {
      event_id: `replay_${user.id}_${(latest as { id: string }).id}_${Date.now()}`,
      event_type: "transaction.completed",
      occurred_at: new Date().toISOString(),
      data: enriched,
    };

    const rawBody = JSON.stringify(replayEvent);
    const ts = Math.floor(Date.now() / 1000).toString();
    const h1 = await signPayload(ts, rawBody, PADDLE_WEBHOOK_SECRET);

    const webhookUrl = `${SUPABASE_URL}/functions/v1/paddle-webhook`;
    const startedAt = Date.now();
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "paddle-signature": `ts=${ts};h1=${h1}`,
      },
      body: rawBody,
    });
    const elapsed = Date.now() - startedAt;
    const respText = await res.text().catch(() => "");

    return json({
      ok: res.ok,
      customer_id: customerId,
      transaction_id: (latest as { id: string }).id,
      webhook_status: res.status,
      elapsed_ms: elapsed,
      webhook_response: respText.slice(0, 200),
    });
  } catch (e) {
    console.error("paddle-replay-transaction error", e);
    return json({ ok: false, reason: "internal", message: String(e) }, 500);
  }
});
