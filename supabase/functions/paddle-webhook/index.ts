// Paddle Billing webhook handler. Verifies the Paddle-Signature header using
// HMAC-SHA256 of `${ts}:${rawBody}` with PADDLE_WEBHOOK_SECRET, then updates
// the user's profile based on subscription/transaction events.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, paddle-signature",
};

const PADDLE_WEBHOOK_SECRET = Deno.env.get("PADDLE_WEBHOOK_SECRET") ?? "";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return new Response("method_not_allowed", { status: 405, headers: corsHeaders });
  }

  const raw = await req.text();
  const sigHeader = req.headers.get("paddle-signature") ?? "";

  const ok = await verifyPaddleSignature(sigHeader, raw, PADDLE_WEBHOOK_SECRET);
  if (!ok) {
    console.warn("Paddle signature verification failed");
    return new Response("invalid_signature", { status: 401, headers: corsHeaders });
  }

  let event: any;
  try {
    event = JSON.parse(raw);
  } catch {
    return new Response("invalid_json", { status: 400, headers: corsHeaders });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } }
  );

  const type = event?.event_type as string | undefined;
  const data = event?.data ?? {};
  const userId = data?.custom_data?.user_id as string | undefined;

  console.log("Paddle event", type, "user", userId);

  try {
    switch (type) {
      case "transaction.completed":
      case "subscription.created":
      case "subscription.activated":
      case "subscription.resumed":
      case "subscription.updated": {
        if (!userId) break;
        const nextBilled = data?.next_billed_at as string | undefined;
        const currentEnd =
          data?.current_billing_period?.ends_at as string | undefined;
        const until =
          nextBilled ??
          currentEnd ??
          new Date(Date.now() + 31 * 24 * 60 * 60 * 1000).toISOString();

        const customerId = (data?.customer_id as string | undefined) ?? null;
        const subscriptionId =
          (data?.subscription_id as string | undefined) ??
          (type?.startsWith("subscription.") ? (data?.id as string | undefined) : undefined) ??
          null;
        const plan =
          (data?.custom_data?.plan as string | undefined) ??
          (data?.billing_cycle?.interval === "year" ? "yearly" : undefined) ??
          null;

        const update: Record<string, unknown> = {
          is_premium: true,
          premium_until: until,
          updated_at: new Date().toISOString(),
        };
        if (customerId) update.paddle_customer_id = customerId;
        if (subscriptionId) update.paddle_subscription_id = subscriptionId;
        if (plan) update.plan = plan;

        await supabase.from("profiles").update(update).eq("user_id", userId);
        break;
      }
      case "subscription.canceled":
      case "subscription.paused": {
        if (!userId) break;
        // Keep premium_until as-is so they retain access until period end,
        // but mark is_premium based on whether premium_until is still in future.
        const { data: prof } = await supabase
          .from("profiles")
          .select("premium_until")
          .eq("user_id", userId)
          .maybeSingle();
        const stillActive =
          prof?.premium_until &&
          new Date(prof.premium_until).getTime() > Date.now();
        await supabase
          .from("profiles")
          .update({
            is_premium: !!stillActive,
            updated_at: new Date().toISOString(),
          })
          .eq("user_id", userId);
        break;
      }
      default:
        // ignore other event types
        break;
    }
  } catch (e) {
    console.error("paddle-webhook handler error", e);
    return new Response("handler_error", { status: 500, headers: corsHeaders });
  }

  return new Response("ok", { status: 200, headers: corsHeaders });
});

async function verifyPaddleSignature(
  header: string,
  rawBody: string,
  secret: string
): Promise<boolean> {
  if (!header || !secret) return false;
  // Format: "ts=...;h1=..."
  const parts = Object.fromEntries(
    header.split(";").map((p) => {
      const idx = p.indexOf("=");
      return [p.slice(0, idx).trim(), p.slice(idx + 1).trim()];
    })
  ) as Record<string, string>;
  const ts = parts["ts"];
  const h1 = parts["h1"];
  if (!ts || !h1) return false;

  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(`${ts}:${rawBody}`));
  const hex = Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  // Constant-time compare
  if (hex.length !== h1.length) return false;
  let diff = 0;
  for (let i = 0; i < hex.length; i++) diff |= hex.charCodeAt(i) ^ h1.charCodeAt(i);
  return diff === 0;
}
