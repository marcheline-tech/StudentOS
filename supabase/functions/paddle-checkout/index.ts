// Creates a Paddle transaction for the authenticated user and returns the
// transaction id + client token + environment so the frontend can open
// Paddle.js Checkout in overlay mode.
//
// Pass { sandbox: true } in the body to force the sandbox environment using
// the PADDLE_SANDBOX_* secrets (used by the dev-only test checkout flow).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

// Live config
const PADDLE_API_KEY = (Deno.env.get("PADDLE_API_KEY") ?? "").trim();
const PADDLE_CLIENT_TOKEN = (Deno.env.get("PADDLE_CLIENT_TOKEN") ?? "").trim();
const PADDLE_PRICE_ID_MONTHLY = (Deno.env.get("PADDLE_PRICE_ID_MONTHLY") ?? "").trim();
const PADDLE_PRICE_ID_YEARLY = (Deno.env.get("PADDLE_PRICE_ID_YEARLY") ?? "").trim();
const PADDLE_PRICE_ID_LIFETIME = (Deno.env.get("PADDLE_PRICE_ID_LIFETIME") ?? "").trim();

// Sandbox config
const PADDLE_SANDBOX_API_KEY = (Deno.env.get("PADDLE_SANDBOX_API_KEY") ?? "").trim();
const PADDLE_SANDBOX_CLIENT_TOKEN = (Deno.env.get("PADDLE_SANDBOX_CLIENT_TOKEN") ?? "").trim();
const PADDLE_SANDBOX_PRICE_ID_MONTHLY = (Deno.env.get("PADDLE_SANDBOX_PRICE_ID_MONTHLY") ?? "").trim();
const PADDLE_SANDBOX_PRICE_ID_YEARLY = (Deno.env.get("PADDLE_SANDBOX_PRICE_ID_YEARLY") ?? "").trim();
const PADDLE_SANDBOX_PRICE_ID_LIFETIME = (Deno.env.get("PADDLE_SANDBOX_PRICE_ID_LIFETIME") ?? "").trim();

const PADDLE_ENVIRONMENT =
  (Deno.env.get("PADDLE_ENVIRONMENT") ?? "sandbox").toLowerCase() === "live"
    ? "live"
    : "sandbox";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return json({ ok: false, error: "missing_auth" });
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
      return json({ ok: false, error: "unauthorized" });
    }

    // Parse body once.
    let plan: "monthly" | "yearly" | "lifetime" = "monthly";
    let useSandbox = false;
    try {
      const body = await req.json().catch(() => ({}));
      if (body?.plan === "yearly") plan = "yearly";
      else if (body?.plan === "lifetime") plan = "lifetime";
      useSandbox = body?.sandbox === true;
    } catch {
      // body optional
    }

    // Pick environment + credentials.
    const envName = useSandbox ? "sandbox" : PADDLE_ENVIRONMENT;
    const apiBase =
      envName === "live"
        ? "https://api.paddle.com"
        : "https://sandbox-api.paddle.com";
    const apiKey = useSandbox ? PADDLE_SANDBOX_API_KEY : PADDLE_API_KEY;
    const clientToken = useSandbox ? PADDLE_SANDBOX_CLIENT_TOKEN : PADDLE_CLIENT_TOKEN;
    const priceMonthly = useSandbox ? PADDLE_SANDBOX_PRICE_ID_MONTHLY : PADDLE_PRICE_ID_MONTHLY;
    const priceYearly = useSandbox ? PADDLE_SANDBOX_PRICE_ID_YEARLY : PADDLE_PRICE_ID_YEARLY;
    const priceLifetime = useSandbox ? PADDLE_SANDBOX_PRICE_ID_LIFETIME : PADDLE_PRICE_ID_LIFETIME;

    // Diagnostic log so we can spot env/key mismatches in the function logs.
    // (Tokens are masked — we only print the prefix to confirm sandbox vs live.)
    console.log("paddle-checkout config", {
      requested_plan: plan,
      requested_sandbox: useSandbox,
      resolved_env: envName,
      api_base: apiBase,
      api_key_prefix: apiKey ? apiKey.slice(0, 12) + "…" : null,
      client_token_prefix: clientToken ? clientToken.slice(0, 12) + "…" : null,
      price_monthly_present: !!priceMonthly,
      price_yearly_present: !!priceYearly,
      price_lifetime_present: !!priceLifetime,
      user_id: user.id,
    });

    if (!apiKey || !clientToken || !priceMonthly) {
      console.error("Missing Paddle config", {
        useSandbox,
        envName,
        has_api_key: !!apiKey,
        has_client_token: !!clientToken,
        has_price_monthly: !!priceMonthly,
      });
      return json({ error: "paddle_not_configured", environment: envName }, 500);
    }

    // Common Paddle key shapes:
    //   live:    apikey_live_…  /  client token: live_…
    //   sandbox: apikey_test_…  /  client token: test_…
    // A live API key paired with sandbox-api.paddle.com (or vice-versa) is the
    // single most common cause of silent checkout failures, so warn loudly.
    const apiKeyLooksSandbox = /^(apikey_test_|pdl_sdbx_|sdbx_)/i.test(apiKey);
    const apiKeyLooksLive = /^(apikey_live_|pdl_live_|live_)/i.test(apiKey);
    if (envName === "live" && apiKeyLooksSandbox) {
      console.error("Env mismatch: PADDLE_API_KEY looks like a SANDBOX key but envName=live");
    }
    if (envName === "sandbox" && apiKeyLooksLive) {
      console.error("Env mismatch: sandbox requested but PADDLE_SANDBOX_API_KEY looks like a LIVE key");
    }

    // Pick the right price.
    let priceId = priceMonthly;
    if (plan === "yearly" && priceYearly) priceId = priceYearly;
    else if (plan === "lifetime") {
      if (!priceLifetime) {
        console.error("Missing lifetime price id", { useSandbox });
        return json({ error: "lifetime_not_configured", environment: envName }, 500);
      }
      priceId = priceLifetime;
    }

    // Lifetime is one-time; subscriptions for monthly/yearly. Both use automatic.
    const collectionMode = "automatic";

    const txRes = await fetch(`${apiBase}/transactions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        items: [{ price_id: priceId, quantity: 1 }],
        customer_email: user.email ?? undefined,
        custom_data: { user_id: user.id, plan, sandbox: useSandbox },
        collection_mode: collectionMode,
      }),
    });

    const txJson = await txRes.json();
    if (!txRes.ok) {
      console.error("Paddle tx create failed", { useSandbox, envName, txJson });
      return json({ error: "paddle_error", environment: envName, detail: txJson }, 500);
    }

    return json({
      transactionId: txJson?.data?.id,
      clientToken,
      environment: envName,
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
