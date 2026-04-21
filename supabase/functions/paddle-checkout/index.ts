// Creates a Paddle transaction for the authenticated user and returns the
// transaction id + client token + environment so the frontend can open
// Paddle.js Checkout in overlay mode.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const PADDLE_API_KEY = (Deno.env.get("PADDLE_API_KEY") ?? "").trim();
const PADDLE_CLIENT_TOKEN = (Deno.env.get("PADDLE_CLIENT_TOKEN") ?? "").trim();
const PADDLE_PRICE_ID_MONTHLY = (Deno.env.get("PADDLE_PRICE_ID_MONTHLY") ?? "").trim();
const PADDLE_PRICE_ID_YEARLY = (Deno.env.get("PADDLE_PRICE_ID_YEARLY") ?? "").trim();
const PADDLE_PRICE_ID_LIFETIME = (Deno.env.get("PADDLE_PRICE_ID_LIFETIME") ?? "").trim();
const PADDLE_ENVIRONMENT =
  (Deno.env.get("PADDLE_ENVIRONMENT") ?? "sandbox").toLowerCase() === "live"
    ? "live"
    : "sandbox";

const PADDLE_API_BASE =
  PADDLE_ENVIRONMENT === "live"
    ? "https://api.paddle.com"
    : "https://sandbox-api.paddle.com";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return json({ error: "missing_auth" }, 401);
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const {
      data: { user },
      error: userErr,
    } = await supabase.auth.getUser();
    if (userErr || !user) {
      return json({ error: "unauthorized" }, 401);
    }

    if (!PADDLE_API_KEY || !PADDLE_PRICE_ID_MONTHLY || !PADDLE_CLIENT_TOKEN) {
      console.error("Missing Paddle config");
      return json({ error: "paddle_not_configured" }, 500);
    }

    // Pick price based on requested plan.
    let plan: "monthly" | "yearly" | "lifetime" = "monthly";
    try {
      const body = await req.json().catch(() => ({}));
      if (body?.plan === "yearly") plan = "yearly";
      else if (body?.plan === "lifetime") plan = "lifetime";
    } catch {
      // body optional
    }

    let priceId = PADDLE_PRICE_ID_MONTHLY;
    if (plan === "yearly" && PADDLE_PRICE_ID_YEARLY) priceId = PADDLE_PRICE_ID_YEARLY;
    else if (plan === "lifetime") {
      if (!PADDLE_PRICE_ID_LIFETIME) {
        console.error("Missing PADDLE_PRICE_ID_LIFETIME");
        return json({ error: "lifetime_not_configured" }, 500);
      }
      priceId = PADDLE_PRICE_ID_LIFETIME;
    }

    // Lifetime is a one-time purchase; subscriptions for monthly/yearly.
    const collectionMode = "automatic";

    // Create a transaction tied to this user via custom_data so the webhook
    // can map it back to the right profile.
    const txRes = await fetch(`${PADDLE_API_BASE}/transactions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${PADDLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        items: [{ price_id: priceId, quantity: 1 }],
        customer_email: user.email ?? undefined,
        custom_data: { user_id: user.id, plan },
        collection_mode: collectionMode,
      }),
    });

    const txJson = await txRes.json();
    if (!txRes.ok) {
      console.error("Paddle tx create failed", txJson);
      return json({ error: "paddle_error", detail: txJson }, 500);
    }

    return json({
      transactionId: txJson?.data?.id,
      clientToken: PADDLE_CLIENT_TOKEN,
      environment: PADDLE_ENVIRONMENT,
    });
  } catch (e) {
    console.error("paddle-checkout error", e);
    return json({ error: "internal", message: String(e) }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
