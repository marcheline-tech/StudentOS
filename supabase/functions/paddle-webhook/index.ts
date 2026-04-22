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
const PADDLE_API_KEY = (Deno.env.get("PADDLE_API_KEY") ?? "").trim();
const PADDLE_SANDBOX_API_KEY = (Deno.env.get("PADDLE_SANDBOX_API_KEY") ?? "").trim();
const PADDLE_ENVIRONMENT = (Deno.env.get("PADDLE_ENVIRONMENT") ?? "live").trim().toLowerCase();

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
  const receivedAt = new Date().toISOString();

  const sigOk = await verifyPaddleSignature(sigHeader, raw, PADDLE_WEBHOOK_SECRET);
  if (!sigOk) {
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
  const rawUserId: unknown = data?.custom_data?.user_id;
  let userId: string | undefined = isValidUuid(rawUserId) ? String(rawUserId) : undefined;
  let reconciliationPath: string = userId ? "custom_data" : "none";

  if (rawUserId && !userId) {
    console.warn("Malformed custom_data.user_id, ignoring:", rawUserId);
  }

  // Debug logging so we can confirm what Paddle is sending us.
  let customerEmail: string | undefined =
    data?.customer?.email ?? data?.customer_email ?? data?.billing_details?.email;
  const customerId: string | undefined = data?.customer_id as string | undefined;
  console.log("Webhook custom_data:", data?.custom_data ?? null);
  console.log("Webhook email:", customerEmail ?? null);
  console.log("Webhook customer_id:", customerId ?? null);

  // Fallback 1: match profile by email present in webhook payload.
  if (!userId && customerEmail) {
    const { data: prof } = await supabase
      .from("profiles")
      .select("user_id")
      .ilike("email", customerEmail)
      .maybeSingle();
    if (prof?.user_id) {
      userId = prof.user_id;
      reconciliationPath = "payload_email";
      console.log("[reconcile] Matched user by payload email", customerEmail, "->", userId);
    } else {
      console.warn("[reconcile] No profile match for payload email", customerEmail);
    }
  }

  // Fallback 2: ask Paddle for the customer email by customer_id, then match.
  if (!userId && customerId) {
    const fetchedEmail = await fetchPaddleCustomerEmail(customerId);
    if (fetchedEmail) {
      customerEmail = customerEmail ?? fetchedEmail;
      const { data: prof } = await supabase
        .from("profiles")
        .select("user_id")
        .ilike("email", fetchedEmail)
        .maybeSingle();
      if (prof?.user_id) {
        userId = prof.user_id;
        reconciliationPath = "paddle_customer_lookup";
        console.log(
          "[reconcile] Matched user via Paddle customer lookup",
          customerId,
          fetchedEmail,
          "->",
          userId,
        );
      } else {
        console.warn(
          "[reconcile] Paddle customer email had no profile match",
          customerId,
          fetchedEmail,
        );
      }
    } else {
      console.warn("[reconcile] Could not fetch email for Paddle customer", customerId);
    }
  }

  // Fallback 3: match by previously-stored paddle_customer_id on a profile.
  if (!userId && customerId) {
    const { data: prof } = await supabase
      .from("profiles")
      .select("user_id")
      .eq("paddle_customer_id", customerId)
      .maybeSingle();
    if (prof?.user_id) {
      userId = prof.user_id;
      reconciliationPath = "stored_customer_id";
      console.log(
        "[reconcile] Matched user via stored paddle_customer_id",
        customerId,
        "->",
        userId,
      );
    }
  }

  if (!userId) {
    reconciliationPath = "unmatched";
    console.warn("[reconcile] Could not resolve user for event", eventId, type);
  }

  console.log(
    "Paddle event",
    type,
    "id",
    eventId,
    "user",
    userId,
    "path",
    reconciliationPath,
  );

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

  // Track outcome to write into diagnostics.
  const handlerStart = Date.now();
  let profileUpdated = false;
  let profileUpdateError: string | null = null;
  let resolvedPlan: string | null = null;
  let premiumUntil: string | null = null;
  let handlerError: string | null = null;
  let action: string = "ignored";

  try {
    switch (type) {
      // -------- Successful payments / new + ongoing subscriptions --------
      case "transaction.completed":
      case "transaction.paid":
      case "subscription.created":
      case "subscription.activated":
      case "subscription.resumed":
      case "subscription.updated": {
        action = "activate_premium";
        if (!userId) {
          console.warn("No user_id resolved; skipping profile update");
          action = "skipped_no_user";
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
        resolvedPlan = plan;

        const isLifetime = plan === "lifetime";
        const nextBilled = data?.next_billed_at as string | undefined;
        const currentEnd = data?.current_billing_period?.ends_at as string | undefined;
        const until = isLifetime
          ? LIFETIME_UNTIL
          : (nextBilled ??
              currentEnd ??
              new Date(Date.now() + 31 * 24 * 60 * 60 * 1000).toISOString());
        premiumUntil = until;

        const customerIdLocal = (data?.customer_id as string | undefined) ?? null;
        const subscriptionId =
          (data?.subscription_id as string | undefined) ??
          (type?.startsWith("subscription.") ? (data?.id as string | undefined) : undefined) ??
          null;

        const update: Record<string, unknown> = {
          is_premium: true,
          premium_until: until,
          updated_at: new Date().toISOString(),
        };
        if (customerIdLocal) update.paddle_customer_id = customerIdLocal;
        if (subscriptionId) update.paddle_subscription_id = subscriptionId;
        if (plan) update.plan = plan;

        const { error: updErr } = await supabase
          .from("profiles")
          .update(update)
          .eq("user_id", userId);
        if (updErr) {
          console.error("profile update failed", updErr);
          profileUpdateError = updErr.message;
        } else {
          profileUpdated = true;
        }
        break;
      }

      // -------- Cancellation / pause: keep access until period end --------
      case "subscription.canceled":
      case "subscription.cancelled":
      case "subscription.paused": {
        action = "downgrade_if_expired";
        if (!userId) { action = "skipped_no_user"; break; }
        const { data: prof } = await supabase
          .from("profiles")
          .select("premium_until, plan")
          .eq("user_id", userId)
          .maybeSingle();
        if (prof?.plan === "lifetime") { action = "lifetime_kept"; break; }
        const stillActive =
          !!prof?.premium_until &&
          new Date(prof.premium_until).getTime() > Date.now();
        const { error: dErr } = await supabase
          .from("profiles")
          .update({ is_premium: stillActive, updated_at: new Date().toISOString() })
          .eq("user_id", userId);
        if (dErr) profileUpdateError = dErr.message; else profileUpdated = true;
        break;
      }

      // -------- Payment failure: revoke if grace period ended --------
      case "transaction.payment_failed":
      case "subscription.past_due": {
        action = "revoke_if_expired";
        if (!userId) { action = "skipped_no_user"; break; }
        const { data: prof } = await supabase
          .from("profiles")
          .select("premium_until, plan")
          .eq("user_id", userId)
          .maybeSingle();
        if (prof?.plan === "lifetime") { action = "lifetime_kept"; break; }
        const stillActive =
          !!prof?.premium_until &&
          new Date(prof.premium_until).getTime() > Date.now();
        const { error: rErr } = await supabase
          .from("profiles")
          .update({ is_premium: stillActive, updated_at: new Date().toISOString() })
          .eq("user_id", userId);
        if (rErr) profileUpdateError = rErr.message; else profileUpdated = true;
        break;
      }

      default:
        action = "ignored_event_type";
        break;
    }
  } catch (e) {
    console.error("paddle-webhook handler error", e);
    handlerError = String(e);
  }

  // ---------- Detect environment from customer/transaction id prefix ----------
  const customerIdForEnv = (data?.customer_id as string | undefined) ?? "";
  const txIdForEnv = (data?.id as string | undefined) ?? "";
  const sandboxHinted =
    customerIdForEnv.startsWith("ctm_01k") === false && customerIdForEnv.startsWith("ctm_") &&
    customerIdForEnv.length > 0
      ? null
      : null; // best-effort: Paddle doesn't expose env in payload — leave null
  const detectedEnv: string | null =
    typeof event?.notification_id === "string"
      ? (event.notification_id.includes("sandbox") ? "sandbox" : "live")
      : sandboxHinted;

  // ---------- Record the event for audit + diagnostics ----------
  if (eventId) {
    const diagnostics = {
      received_at: receivedAt,
      handler_ms: Date.now() - handlerStart,
      signature_ok: sigOk,
      environment: detectedEnv,
      notification_id: typeof event?.notification_id === "string" ? event.notification_id : null,
      raw_user_id: rawUserId === undefined ? null : String(rawUserId),
      raw_user_id_valid: !!userId && reconciliationPath === "custom_data",
      reconciliation_path: reconciliationPath,
      matched_email: customerEmail ?? null,
      customer_id: customerIdForEnv || null,
      transaction_id: txIdForEnv || null,
      event_type: type ?? null,
      action,
      profile_updated: profileUpdated,
      profile_update_error: profileUpdateError,
      resolved_plan: resolvedPlan,
      premium_until: premiumUntil,
      handler_error: handlerError,
      http_response_status: handlerError ? 500 : 200,
    };

    await supabase.from("paddle_events").insert({
      event_id: eventId,
      event_type: type ?? "unknown",
      user_id: userId ?? null,
      payload: event,
      diagnostics,
    });
  }

  if (handlerError) {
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

/** Strict UUID v1-v5 check so we don't trust garbage from custom_data. */
function isValidUuid(v: unknown): boolean {
  if (typeof v !== "string") return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v.trim());
}

/** Look up a Paddle customer by ID and return their email, if available. */
async function fetchPaddleCustomerEmail(customerId: string): Promise<string | null> {
  const isSandbox = PADDLE_ENVIRONMENT === "sandbox";
  const apiKey = isSandbox ? PADDLE_SANDBOX_API_KEY : PADDLE_API_KEY;
  const baseUrl = isSandbox
    ? "https://sandbox-api.paddle.com"
    : "https://api.paddle.com";
  if (!apiKey) {
    console.warn("[reconcile] No Paddle API key configured for env", PADDLE_ENVIRONMENT);
    return null;
  }
  try {
    const res = await fetch(`${baseUrl}/customers/${encodeURIComponent(customerId)}`, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
    });
    if (!res.ok) {
      console.warn("[reconcile] Paddle customer fetch failed", res.status, await res.text());
      return null;
    }
    const json = await res.json();
    const email: string | undefined = json?.data?.email;
    return email ? email.trim().toLowerCase() : null;
  } catch (e) {
    console.error("[reconcile] Paddle customer fetch error", e);
    return null;
  }
}
