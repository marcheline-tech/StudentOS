// Returns a Paddle customer portal URL so the user can manage their
// subscription, payment method, invoices, etc. Requires a stored
// paddle_customer_id on the user's profile (populated by the webhook).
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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "missing_auth" }, 401);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const {
      data: { user },
      error: userErr,
    } = await supabase.auth.getUser();
    if (userErr || !user) return json({ error: "unauthorized" }, 401);

    const { data: profile } = await supabase
      .from("profiles")
      .select("paddle_customer_id, paddle_subscription_id")
      .eq("user_id", user.id)
      .maybeSingle();

    const customerId = profile?.paddle_customer_id;
    if (!customerId) return json({ error: "no_customer" }, 404);

    if (!PADDLE_API_KEY_ACTIVE) return json({ error: "paddle_not_configured" }, 500);

    const res = await fetch(
      `${PADDLE_API_BASE}/customers/${customerId}/portal-sessions`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${PADDLE_API_KEY_ACTIVE}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(
          profile?.paddle_subscription_id
            ? { subscription_ids: [profile.paddle_subscription_id] }
            : {}
        ),
      }
    );
    const payload = await res.json();
    if (!res.ok) {
      console.error("Paddle portal error", payload);
      return json({ error: "paddle_error", detail: payload }, 500);
    }

    const general = payload?.data?.urls?.general?.overview as string | undefined;
    const subUrls = payload?.data?.urls?.subscriptions as
      | Array<{ id: string; cancel_subscription?: string; update_subscription_payment_method?: string }>
      | undefined;
    const subUrl = subUrls?.[0]?.update_subscription_payment_method;

    return json({ url: general ?? subUrl ?? null });
  } catch (e) {
    console.error("paddle-portal error", e);
    return json({ error: "internal", message: String(e) }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
