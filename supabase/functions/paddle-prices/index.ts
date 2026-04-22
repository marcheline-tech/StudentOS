// Returns Paddle price IDs for frontend direct checkout.
// Pass { sandbox: true } in the body to get sandbox price IDs + sandbox client token.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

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

    let sandbox = false;
    try {
      const body = await req.json().catch(() => ({}));
      sandbox = body?.sandbox === true;
    } catch {
      // body optional
    }

    if (sandbox) {
      return json({
        environment: "sandbox",
        clientToken: Deno.env.get("PADDLE_SANDBOX_CLIENT_TOKEN") ?? null,
        monthly: Deno.env.get("PADDLE_SANDBOX_PRICE_ID_MONTHLY") ?? null,
        yearly: Deno.env.get("PADDLE_SANDBOX_PRICE_ID_YEARLY") ?? null,
        lifetime: Deno.env.get("PADDLE_SANDBOX_PRICE_ID_LIFETIME") ?? null,
      });
    }

    return json({
      environment: "live",
      monthly: Deno.env.get("PADDLE_PRICE_ID_MONTHLY") ?? null,
      yearly: Deno.env.get("PADDLE_PRICE_ID_YEARLY") ?? null,
      lifetime: Deno.env.get("PADDLE_PRICE_ID_LIFETIME") ?? null,
    });
  } catch (e) {
    console.error("paddle-prices error", e);
    return json({ error: "internal", message: String(e) }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
