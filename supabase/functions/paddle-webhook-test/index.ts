// Sends a signed test event to the paddle-webhook function so users can verify
// end-to-end delivery without going through Paddle. Requires the caller to be
// authenticated; the test event is bound to the caller's user_id.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const PADDLE_WEBHOOK_SECRET = Deno.env.get("PADDLE_WEBHOOK_SECRET") ?? "";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") {
    return json({ ok: false, error: "method_not_allowed" }, 405);
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return json({ ok: false, error: "unauthorized" }, 401);
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userErr } = await supabase.auth.getUser();
  if (userErr || !userData?.user?.id) {
    return json({ ok: false, error: "unauthorized", message: userErr?.message }, 401);
  }
  const userId = userData.user.id;
  const userEmail = userData.user.email ?? null;

  // SECURITY: restrict to the app owner only — this test endpoint signs a real
  // Paddle webhook event and would otherwise let any authenticated user grant
  // themselves premium for free.
  const admin = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: isOwner, error: ownerErr } = await admin.rpc("is_owner_user");
  if (ownerErr || isOwner !== true) {
    // Re-check via direct auth.users email match using the user's own session.
    return json({ ok: false, error: "forbidden" }, 403);
  }

  if (!PADDLE_WEBHOOK_SECRET) {
    return json({ ok: false, error: "missing_webhook_secret" }, 500);
  }

  // Build a minimal but realistic Paddle event payload.
  const eventId = `evt_test_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const occurredAt = new Date().toISOString();
  const payload = {
    event_id: eventId,
    event_type: "transaction.completed",
    occurred_at: occurredAt,
    notification_id: `ntf_test_${eventId}`,
    data: {
      id: `txn_test_${Date.now()}`,
      status: "completed",
      customer_id: "ctm_test_lovable",
      customer: userEmail ? { email: userEmail } : undefined,
      customer_email: userEmail ?? undefined,
      custom_data: { user_id: userId, plan: "monthly", test: true },
      items: [
        {
          price: { id: Deno.env.get("PADDLE_PRICE_ID_MONTHLY") ?? "pri_test" },
        },
      ],
    },
  };
  const rawBody = JSON.stringify(payload);

  // Sign with PADDLE_WEBHOOK_SECRET using the same scheme as Paddle: ts:rawBody
  const ts = Math.floor(Date.now() / 1000).toString();
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(PADDLE_WEBHOOK_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sigBuf = await crypto.subtle.sign("HMAC", key, enc.encode(`${ts}:${rawBody}`));
  const sigHex = Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  const paddleSignature = `ts=${ts};h1=${sigHex}`;

  const webhookUrl = `${SUPABASE_URL}/functions/v1/paddle-webhook`;
  const startedAt = Date.now();
  let status = 0;
  let responseText = "";
  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "paddle-signature": paddleSignature,
      },
      body: rawBody,
    });
    status = res.status;
    responseText = await res.text();
  } catch (e) {
    return json(
      {
        ok: false,
        error: "delivery_failed",
        message: (e as Error).message,
        webhook_url: webhookUrl,
      },
      502,
    );
  }
  const elapsedMs = Date.now() - startedAt;

  return json({
    ok: status >= 200 && status < 300,
    status,
    elapsed_ms: elapsedMs,
    event_id: eventId,
    event_type: "transaction.completed",
    user_id: userId,
    user_email: userEmail,
    webhook_url: webhookUrl,
    response_body: responseText.slice(0, 500),
  });
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json" },
  });
}
