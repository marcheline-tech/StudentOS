// Paddle Billing webhook handler.
//
// Verifies the Paddle-Signature header (HMAC-SHA256 of `${ts}:${rawBody}`
// with PADDLE_WEBHOOK_SECRET), records the event in `paddle_events` for
// idempotency, then syncs the user's profile based on subscription /
// transaction state.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, paddle-signature",
};

const PADDLE_WEBHOOK_SECRET = Deno.env.get("PADDLE_WEBHOOK_SECRET") ?? "";
const PADDLE_PRICE_ID_LIFETIME = (Deno.env.get("PADDLE_PRICE_ID_LIFETIME") ?? "").trim();
const PADDLE_PRICE_ID_YEARLY = (Deno.env.get("PADDLE_PRICE_ID_YEARLY") ?? "").trim();
const PADDLE_PRICE_ID_MONTHLY = (Deno.env.get("PADDLE_PRICE_ID_MONTHLY") ?? "").trim();

// Far-future date for lifetime plans.
const LIFETIME_UNTIL = "2099-12-31T00:00:00Z";

// deno-lint-ignore no-explicit-any
type AnyObj = Record<string, any>;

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

  let event: AnyObj;
  try {
    event = JSON.parse(raw);
  } catch {
    return new Response("invalid_json", { status: 400, headers: corsHeaders });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  const eventId: string | undefined = event?.event_id;
  const type: string | undefined = event?.event_type;
  const data: AnyObj = event?.data ?? {};
  let userId: string | undefined = data?.custom_data?.user_id;

  // Part 3 — debug logging so we can confirm what Paddle is sending us.
  const customerEmail: string | undefined =
    data?.customer?.email ?? data?.customer_email ?? data?.billing_details?.email;
  console.log("Webhook custom_data:", data?.custom_data ?? null);
  console.log("Webhook email:", customerEmail ?? null);

  // Fallback: if no custom_data.user_id, try matching by customer email.
  if (!userId) {
    if (customerEmail) {
      const { data: prof } = await supabase
        .from("profiles")
        .select("user_id")
        .ilike("email", customerEmail)
        .maybeSingle();
      if (prof?.user_id) {
        userId = prof.user_id;
        console.log("Matched user by email", customerEmail, "->", userId);
      } else {
        console.warn("No profile match for email", customerEmail);
      }
    }
  }

  console.log("Paddle event", type, "id", eventId, "user", userId);

  // ---------- Idempotency: skip if we've seen this event_id before ----------
  if (eventId) {
    const { data: existing } = await supabase
      .from("paddle_events")
      .select("event_id")
      .eq("event_id", eventId)
      .maybeSingle();
    if (existing) {
      console.log("Duplicate event ignored", eventId);
      return new Response("duplicate", { status: 200, headers: corsHeaders });
    }
  }

  try {
    switch (type) {
      // -------- Successful payments / new + ongoing subscriptions --------
      case "transaction.completed":
      case "transaction.paid":
      case "subscription.created":
      case "subscription.activated":
      case "subscription.resumed":
      case "subscription.updated": {
        if (!userId) {
          console.warn("No user_id in custom_data; skipping profile update");
          break;
        }

        const priceId = extractPriceId(data);
        const planFromPrice = planFromPriceId(priceId);
        const planFromCustom = data?.custom_data?.plan as string | undefined;
        const planFromInterval =
          data?.billing_cycle?.interval === "year" ? "yearly"
          : data?.billing_cycle?.interval === "month" ? "monthly"
          : undefined;
        const plan: string | null =
          planFromPrice ?? planFromCustom ?? planFromInterval ?? null;

        const isLifetime = plan === "lifetime";

        // Subscription end / next billing.
        const nextBilled = data?.next_billed_at as string | undefined;
        const currentEnd = data?.current_billing_period?.ends_at as string | undefined;
        const until = isLifetime
          ? LIFETIME_UNTIL
          : (nextBilled ??
              currentEnd ??
              new Date(Date.now() + 31 * 24 * 60 * 60 * 1000).toISOString());

        const customerId = (data?.customer_id as string | undefined) ?? null;
        const subscriptionId =
          (data?.subscription_id as string | undefined) ??
          (type?.startsWith("subscription.") ? (data?.id as string | undefined) : undefined) ??
          null;

        const update: Record<string, unknown> = {
          is_premium: true,
          premium_until: until,
          updated_at: new Date().toISOString(),
        };
        if (customerId) update.paddle_customer_id = customerId;
        if (subscriptionId) update.paddle_subscription_id = subscriptionId;
        if (plan) update.plan = plan;

        const { error: updErr } = await supabase
          .from("profiles")
          .update(update)
          .eq("user_id", userId);
        if (updErr) console.error("profile update failed", updErr);
        break;
      }

      // -------- Cancellation / pause: keep access until period end --------
      case "subscription.canceled":
      case "subscription.cancelled":
      case "subscription.paused": {
        if (!userId) break;
        const { data: prof } = await supabase
          .from("profiles")
          .select("premium_until, plan")
          .eq("user_id", userId)
          .maybeSingle();

        // Lifetime plans never lose access.
        if (prof?.plan === "lifetime") break;

        const stillActive =
          !!prof?.premium_until &&
          new Date(prof.premium_until).getTime() > Date.now();

        await supabase
          .from("profiles")
          .update({
            is_premium: stillActive,
            updated_at: new Date().toISOString(),
          })
          .eq("user_id", userId);
        break;
      }

      // -------- Payment failure: revoke if grace period ended --------
      case "transaction.payment_failed":
      case "subscription.past_due": {
        if (!userId) break;
        const { data: prof } = await supabase
          .from("profiles")
          .select("premium_until, plan")
          .eq("user_id", userId)
          .maybeSingle();
        if (prof?.plan === "lifetime") break;
        const stillActive =
          !!prof?.premium_until &&
          new Date(prof.premium_until).getTime() > Date.now();
        await supabase
          .from("profiles")
          .update({
            is_premium: stillActive,
            updated_at: new Date().toISOString(),
          })
          .eq("user_id", userId);
        break;
      }

      default:
        // ignore other event types
        break;
    }

    // ---------- Record the event for audit + idempotency ----------
    if (eventId) {
      await supabase.from("paddle_events").insert({
        event_id: eventId,
        event_type: type ?? "unknown",
        user_id: userId ?? null,
        payload: event,
      });
    }
  } catch (e) {
    console.error("paddle-webhook handler error", e);
    return new Response("handler_error", { status: 500, headers: corsHeaders });
  }

  return new Response("ok", { status: 200, headers: corsHeaders });
});

// ---------- Helpers ----------

/** Pull the first price_id out of a transaction or subscription payload. */
function extractPriceId(data: AnyObj): string | null {
  const items = (data?.items ?? []) as AnyObj[];
  for (const it of items) {
    const pid = it?.price?.id ?? it?.price_id;
    if (pid) return String(pid);
  }
  return null;
}

/** Map a Paddle price ID to one of "monthly" | "yearly" | "lifetime". */
function planFromPriceId(priceId: string | null): string | null {
  if (!priceId) return null;
  if (priceId === PADDLE_PRICE_ID_LIFETIME) return "lifetime";
  if (priceId === PADDLE_PRICE_ID_YEARLY) return "yearly";
  if (priceId === PADDLE_PRICE_ID_MONTHLY) return "monthly";
  return null;
}

async function verifyPaddleSignature(
  header: string,
  rawBody: string,
  secret: string,
): Promise<boolean> {
  if (!header || !secret) return false;
  // Format: "ts=...;h1=..."
  const parts = Object.fromEntries(
    header.split(";").map((p) => {
      const idx = p.indexOf("=");
      return [p.slice(0, idx).trim(), p.slice(idx + 1).trim()];
    }),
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
    ["sign"],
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
