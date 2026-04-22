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

// Aggressively clean a secret value: strip surrounding quotes and ALL
// whitespace (incl. newlines/tabs) anywhere inside. Paddle rejects keys with
// any extra characters with `authentication_malformed`.
function cleanSecret(raw: string | undefined): string {
  if (!raw) return "";
  let v = raw.trim();
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
    v = v.slice(1, -1);
  }
  return v.replace(/\s+/g, "");
}

// Live config
const PADDLE_API_KEY = cleanSecret(Deno.env.get("PADDLE_API_KEY"));
const PADDLE_CLIENT_TOKEN = cleanSecret(Deno.env.get("PADDLE_CLIENT_TOKEN"));
const PADDLE_PRICE_ID_MONTHLY = cleanSecret(Deno.env.get("PADDLE_PRICE_ID_MONTHLY"));
const PADDLE_PRICE_ID_YEARLY = cleanSecret(Deno.env.get("PADDLE_PRICE_ID_YEARLY"));
const PADDLE_PRICE_ID_LIFETIME = cleanSecret(Deno.env.get("PADDLE_PRICE_ID_LIFETIME"));

// Sandbox config
const PADDLE_SANDBOX_API_KEY = cleanSecret(Deno.env.get("PADDLE_SANDBOX_API_KEY"));
const PADDLE_SANDBOX_CLIENT_TOKEN = cleanSecret(Deno.env.get("PADDLE_SANDBOX_CLIENT_TOKEN"));
const PADDLE_SANDBOX_PRICE_ID_MONTHLY = cleanSecret(Deno.env.get("PADDLE_SANDBOX_PRICE_ID_MONTHLY"));
const PADDLE_SANDBOX_PRICE_ID_YEARLY = cleanSecret(Deno.env.get("PADDLE_SANDBOX_PRICE_ID_YEARLY"));
const PADDLE_SANDBOX_PRICE_ID_LIFETIME = cleanSecret(Deno.env.get("PADDLE_SANDBOX_PRICE_ID_LIFETIME"));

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

    const diagnostics = {
      requested_sandbox: useSandbox,
      resolved_env: envName,
      api_base: apiBase,
      api_key_prefix: apiKey ? apiKey.slice(0, 10) + "…" : null,
      client_token_prefix: clientToken ? clientToken.slice(0, 10) + "…" : null,
      has_api_key: !!apiKey,
      has_client_token: !!clientToken,
      has_price_monthly: !!priceMonthly,
      has_price_yearly: !!priceYearly,
      has_price_lifetime: !!priceLifetime,
    };

    if (!apiKey || !clientToken || !priceMonthly) {
      console.error("Missing Paddle config", diagnostics);
      return json({
        ok: false,
        error: "paddle_not_configured",
        environment: envName,
        diagnostics,
      });
    }

    // Catch the #1 cause of `authentication_malformed`: someone pasted the
    // *client-side* token (live_…/test_…) into PADDLE_API_KEY. Paddle server
    // API keys always start with `apikey_` or `pdl_…_apikey_`.
    const apiKeyLooksLikeClientToken = /^(live_|test_)/i.test(apiKey);
    const apiKeyLooksLikeServerKey = /apikey_/i.test(apiKey);
    if (apiKeyLooksLikeClientToken || !apiKeyLooksLikeServerKey) {
      const reason = apiKeyLooksLikeClientToken
        ? `${useSandbox ? "PADDLE_SANDBOX_API_KEY" : "PADDLE_API_KEY"} contains a CLIENT-side token (live_…/test_…). It must be a server API key (apikey_…). Update the secret in Cloud → Connectors.`
        : `${useSandbox ? "PADDLE_SANDBOX_API_KEY" : "PADDLE_API_KEY"} doesn't look like a Paddle server API key (expected to contain "apikey_").`;
      console.error("Malformed Paddle API key:", reason, diagnostics);
      return json({
        ok: false,
        error: "api_key_malformed",
        environment: envName,
        env_mismatch: reason,
        mismatch_field: "api_key",
        diagnostics,
      });
    }

    //   live:    apikey_live_… / pdl_live_…   client token: live_…
    //   sandbox: apikey_test_… / pdl_sdbx_…   client token: test_…
    // A live key paired with sandbox-api.paddle.com (or vice-versa) is the
    // single most common cause of silent checkout failures, so we hard-block
    // it here with a clear error rather than letting Paddle reject opaquely.
    const apiKeyLooksSandbox = /^(apikey_test_|pdl_sdbx_|sdbx_|test_)/i.test(apiKey);
    const apiKeyLooksLive = /^(apikey_live_|pdl_live_|live_)/i.test(apiKey);
    const clientTokenLooksLive = /^live_/i.test(clientToken);
    const clientTokenLooksSandbox = /^test_/i.test(clientToken);

    let envMismatch: string | null = null;
    let mismatchField: "api_key" | "client_token" | null = null;
    if (envName === "live" && apiKeyLooksSandbox) {
      envMismatch = "API key looks like a SANDBOX key but env is LIVE";
      mismatchField = "api_key";
    } else if (envName === "sandbox" && apiKeyLooksLive) {
      envMismatch = "API key looks like a LIVE key but env is SANDBOX";
      mismatchField = "api_key";
    } else if (envName === "live" && clientTokenLooksSandbox) {
      envMismatch = "Client token looks like a SANDBOX token but env is LIVE";
      mismatchField = "client_token";
    } else if (envName === "sandbox" && clientTokenLooksLive) {
      envMismatch = "Client token looks like a LIVE token but env is SANDBOX";
      mismatchField = "client_token";
    }
    if (envMismatch) {
      console.error("Env mismatch — blocking checkout:", envMismatch, diagnostics);
      return json({
        ok: false,
        error: "env_mismatch",
        environment: envName,
        env_mismatch: envMismatch,
        mismatch_field: mismatchField,
        api_base: apiBase,
        diagnostics,
      });
    }

    // Pick the right price.
    let priceId = priceMonthly;
    if (plan === "yearly" && priceYearly) priceId = priceYearly;
    else if (plan === "lifetime") {
      if (!priceLifetime) {
        console.error("Missing lifetime price id", { useSandbox });
        return json({
          ok: false,
          error: "lifetime_not_configured",
          environment: envName,
          diagnostics,
        });
      }
      priceId = priceLifetime;
    }

    console.log("paddle-checkout config", { ...diagnostics, plan, price_id_prefix: priceId.slice(0, 8) + "…", user_id: user.id });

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

    const txJson = await txRes.json().catch(() => ({}));
    if (!txRes.ok) {
      console.error("Paddle tx create failed", { useSandbox, envName, status: txRes.status, txJson });
      const paddleErr = (txJson as any)?.error ?? null;
      return json({
        ok: false,
        error: "paddle_error",
        environment: envName,
        http_status: txRes.status,
        paddle_code: paddleErr?.code ?? null,
        paddle_type: paddleErr?.type ?? null,
        paddle_detail: paddleErr?.detail ?? null,
        env_mismatch: envMismatch,
        diagnostics,
      });
    }

    return json({
      ok: true,
      transactionId: (txJson as any)?.data?.id,
      clientToken,
      environment: envName,
      apiBase,
      plan,
      priceId,
    });
  } catch (e) {
    console.error("paddle-checkout error", e);
    return json({ ok: false, error: "internal", message: String(e) });
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
