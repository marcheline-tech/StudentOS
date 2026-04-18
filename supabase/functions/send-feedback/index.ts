import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const GATEWAY_URL = "https://connector-gateway.lovable.dev/resend";

type FeedbackCategory = "bug" | "idea" | "question" | "praise" | "other";
const ALLOWED_CATEGORIES: FeedbackCategory[] = ["bug", "idea", "question", "praise", "other"];

const CATEGORY_LABELS: Record<FeedbackCategory, string> = {
  bug: "Bug",
  idea: "Idea",
  question: "Question",
  praise: "Praise",
  other: "Other",
};

interface FeedbackBody {
  subject?: string;
  message: string;
  rating?: number | null;
  category: FeedbackCategory;
}

function normalizeEmailAddress(raw: string): string | null {
  const trimmed = raw.trim().replace(/^['"]|['"]$/g, "");
  if (!trimmed) return null;
  const named = trimmed.match(/^(.+?)\s*<\s*([^>\s@]+@[^>\s@]+\.[^>\s@]+)\s*>$/);
  if (named) {
    const name = named[1].trim().replace(/^['"]|['"]$/g, "");
    return name ? `${name} <${named[2]}>` : named[2];
  }
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return trimmed;
  return null;
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function validate(body: any): { ok: true; data: FeedbackBody } | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "Invalid body" };
  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (!message) return { ok: false, error: "Message is required" };
  if (message.length > 5000) return { ok: false, error: "Message must be 5000 characters or fewer" };
  const subject =
    typeof body.subject === "string" && body.subject.trim().length > 0
      ? body.subject.trim().slice(0, 200)
      : undefined;
  let rating: number | null | undefined = undefined;
  if (body.rating !== undefined && body.rating !== null && body.rating !== "") {
    const n = Number(body.rating);
    if (!Number.isInteger(n) || n < 1 || n > 5) return { ok: false, error: "Rating must be 1-5" };
    rating = n;
  }
  let category: FeedbackCategory = "other";
  if (body.category !== undefined && body.category !== null && body.category !== "") {
    if (typeof body.category !== "string" || !ALLOWED_CATEGORIES.includes(body.category as FeedbackCategory)) {
      return { ok: false, error: "Category must be one of: " + ALLOWED_CATEGORIES.join(", ") };
    }
    category = body.category as FeedbackCategory;
  }
  return { ok: true, data: { subject, message, rating: rating ?? null, category } };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    const FEEDBACK_TO_EMAIL = Deno.env.get("FEEDBACK_TO_EMAIL");
    const FEEDBACK_FROM_EMAIL = Deno.env.get("FEEDBACK_FROM_EMAIL");
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");
    if (!RESEND_API_KEY) throw new Error("RESEND_API_KEY is not configured");

    const fallbackSenderEmail = "onboarding@resend.dev";
    const normalizedFrom = FEEDBACK_FROM_EMAIL ? normalizeEmailAddress(FEEDBACK_FROM_EMAIL) : null;
    const fromAddress = normalizedFrom
      ? normalizedFrom
      : FEEDBACK_FROM_EMAIL && FEEDBACK_FROM_EMAIL.trim()
        ? `${FEEDBACK_FROM_EMAIL.trim().replace(/[<>"']/g, "")} <${fallbackSenderEmail}>`
        : `Student OS <${fallbackSenderEmail}>`;

    const configuredToAddress = FEEDBACK_TO_EMAIL ? normalizeEmailAddress(FEEDBACK_TO_EMAIL) : null;
    const testingRecipientAddress = "studentos.feedback@gmail.com";
    const isTestingSender = fromAddress === fallbackSenderEmail || fromAddress.endsWith(`<${fallbackSenderEmail}>`);
    const toAddress = isTestingSender
      ? testingRecipientAddress
      : configuredToAddress ?? testingRecipientAddress;

    if (!configuredToAddress && FEEDBACK_TO_EMAIL?.trim()) {
      console.warn(`Invalid FEEDBACK_TO_EMAIL format (\"${FEEDBACK_TO_EMAIL}\"); using fallback recipient ${toAddress}`);
    }
    if (isTestingSender && configuredToAddress && configuredToAddress !== testingRecipientAddress) {
      console.warn(`Resend testing mode active; overriding FEEDBACK_TO_EMAIL with ${testingRecipientAddress}`);
    }

    if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error("Supabase env not configured");
    }

    // Auth check
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.replace(/^Bearer\s+/i, "");
    if (!token) {
      return new Response(JSON.stringify({ error: "Not authenticated" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) {
      return new Response(JSON.stringify({ error: "Not authenticated" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const user = userData.user;

    let parsed: any;
    try {
      parsed = await req.json();
    } catch {
      return new Response(JSON.stringify({ error: "Invalid JSON" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const v = validate(parsed);
    if (!v.ok) {
      return new Response(JSON.stringify({ error: v.error }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { subject, message, rating, category } = v.data;
    const categoryLabel = CATEGORY_LABELS[category];

    const adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // Rate limit: max 5 submissions per user per rolling hour
    const RATE_LIMIT_MAX = 5;
    const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
    const sinceIso = new Date(Date.now() - RATE_LIMIT_WINDOW_MS).toISOString();
    const { count: recentCount, error: countErr } = await adminClient
      .from("feedback")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("created_at", sinceIso);

    if (countErr) {
      console.error("Rate limit count error:", countErr);
      // Fail open on count errors so users aren't blocked by infra hiccups
    } else if ((recentCount ?? 0) >= RATE_LIMIT_MAX) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: `You've sent ${RATE_LIMIT_MAX} feedback messages in the last hour. Please wait a bit before sending more — we read every one!`,
        }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Persist first so we never lose feedback even if email fails
    const { data: inserted, error: insertErr } = await adminClient
      .from("feedback")
      .insert({
        user_id: user.id,
        email: user.email ?? null,
        subject: subject ?? null,
        message,
        rating: rating ?? null,
        category,
        email_status: "pending",
      })
      .select("id")
      .single();

    if (insertErr) {
      console.error("Insert error:", insertErr);
      throw new Error("Failed to record feedback");
    }
    const feedbackId = inserted!.id as string;

    // Build email
    const senderName =
      (user.user_metadata?.full_name as string | undefined) ||
      (user.user_metadata?.name as string | undefined) ||
      user.email ||
      "A user";
    const ratingText = rating ? `${rating}/5` : "—";
    const emailSubject = subject
      ? `[Feedback][${categoryLabel}] ${subject}`
      : `[Feedback][${categoryLabel}] from ${senderName}`;

    const html = `
<!doctype html>
<html>
  <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background:#ffffff; color:#111; padding: 24px;">
    <div style="max-width: 560px; margin: 0 auto;">
      <h2 style="margin:0 0 12px; font-size:20px;">New feedback received</h2>
      <p style="margin:0 0 20px; color:#666; font-size:14px;">
        From <strong>${escapeHtml(senderName)}</strong>${user.email ? ` &lt;${escapeHtml(user.email)}&gt;` : ""}
      </p>
      <table style="width:100%; border-collapse: collapse; font-size:14px;">
        <tr>
          <td style="padding:8px 0; color:#666; width:120px;">Rating</td>
          <td style="padding:8px 0;"><strong>${escapeHtml(ratingText)}</strong></td>
        </tr>
        <tr>
          <td style="padding:8px 0; color:#666;">Category</td>
          <td style="padding:8px 0;"><strong>${escapeHtml(categoryLabel)}</strong></td>
        </tr>
        <tr>
          <td style="padding:8px 0; color:#666;">Subject</td>
          <td style="padding:8px 0;">${subject ? escapeHtml(subject) : "<em style='color:#999;'>(none)</em>"}</td>
        </tr>
        <tr>
          <td style="padding:8px 0; color:#666;">User ID</td>
          <td style="padding:8px 0; font-family: monospace; font-size:12px; color:#666;">${escapeHtml(user.id)}</td>
        </tr>
      </table>
      <div style="margin-top: 20px; padding: 16px; background:#f6f6f7; border-radius: 8px; white-space: pre-wrap; line-height:1.5;">
${escapeHtml(message)}
      </div>
      <p style="margin-top: 24px; font-size:12px; color:#999;">Sent from your app's Feedback form</p>
    </div>
  </body>
</html>`.trim();

    const text = `New feedback received

From: ${senderName}${user.email ? ` <${user.email}>` : ""}
Rating: ${ratingText}
Category: ${categoryLabel}
Subject: ${subject ?? "(none)"}
User ID: ${user.id}

${message}
`;

    let emailStatus = "sent";
    let emailError: string | null = null;

    try {
      const resp = await fetch(`${GATEWAY_URL}/emails`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "X-Connection-Api-Key": RESEND_API_KEY,
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [toAddress ?? fallbackToAddress],
          reply_to: user.email ?? undefined,
          subject: emailSubject,
          html,
          text,
        }),
      });
      const body = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        emailStatus = "failed";
        emailError = `Resend ${resp.status}: ${JSON.stringify(body).slice(0, 500)}`;
        console.error("Resend send failed:", emailError);
      }
    } catch (err) {
      emailStatus = "failed";
      emailError = err instanceof Error ? err.message : String(err);
      console.error("Resend send threw:", emailError);
    }

    await adminClient
      .from("feedback")
      .update({ email_status: emailStatus, email_error: emailError })
      .eq("id", feedbackId);

    if (emailStatus !== "sent") {
      return new Response(
        JSON.stringify({
          ok: false,
          stored: true,
          error: "Feedback saved, but email delivery failed.",
          detail: emailError,
        }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    return new Response(JSON.stringify({ ok: true, id: feedbackId }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("send-feedback error:", err);
    const message = err instanceof Error ? err.message : "Unknown error";
    return new Response(JSON.stringify({ ok: false, error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
