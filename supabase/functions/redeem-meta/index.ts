// Server-rendered HTML wrapper for promo redeem links.
// Returns a tiny HTML page with full Open Graph + Twitter Card meta tags
// so social scrapers (Twitterbot, Facebook, Discord, Slack, LinkedIn,
// iMessage, etc.) get a rich preview. Real users get an instant client-side
// redirect to the SPA route /redeem/<CODE> via meta-refresh + JS.
//
// URL shape:  /functions/v1/redeem-meta/<CODE>
// or:         /functions/v1/redeem-meta?code=<CODE>
//
// Public (no JWT) — see supabase/config.toml.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 32);
}

// Pull the raw code from either /redeem-meta/CODE or ?code=CODE.
function extractCode(url: URL): string {
  const qp = url.searchParams.get("code");
  if (qp) return sanitizeCode(qp);
  // path looks like /functions/v1/redeem-meta/CODE
  const parts = url.pathname.split("/").filter(Boolean);
  return sanitizeCode(parts[parts.length - 1] ?? "");
}

function siteOrigin(req: Request): string {
  // Prefer the configured public site URL; fall back to the request host.
  const env = Deno.env.get("SITE_URL");
  if (env) return env.replace(/\/$/, "");
  const u = new URL(req.url);
  return `${u.protocol}//${u.host}`;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const code = extractCode(url);

    let days = 30;
    let valid = false;
    if (code) {
      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const supabase = createClient(supabaseUrl, serviceKey, {
        auth: { persistSession: false },
      });
      const { data } = await supabase
        .from("promo_codes")
        .select("days_granted")
        .eq("code", code)
        .maybeSingle();
      if (data?.days_granted) {
        days = data.days_granted;
        valid = true;
      }
    }

    const origin = siteOrigin(req);
    const spaUrl = code
      ? `${origin}/redeem/${encodeURIComponent(code)}`
      : `${origin}/`;

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const ogImage = `${supabaseUrl}/functions/v1/og-redeem?code=${encodeURIComponent(code)}`;

    const dayLabel = days === 1 ? "day" : "days";
    const title = valid
      ? `Get ${days} ${dayLabel} of StudentOS Premium, free`
      : `Redeem your StudentOS code`;
    const description = valid
      ? `Use code ${code} to unlock ${days} ${dayLabel} of premium on StudentOS — AI summaries, quizzes, and flashcards from your notes.`
      : `Redeem your promo code on StudentOS to unlock premium study tools.`;

    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}" />
<link rel="canonical" href="${escapeHtml(spaUrl)}" />

<meta property="og:type" content="website" />
<meta property="og:site_name" content="StudentOS" />
<meta property="og:title" content="${escapeHtml(title)}" />
<meta property="og:description" content="${escapeHtml(description)}" />
<meta property="og:url" content="${escapeHtml(spaUrl)}" />
<meta property="og:image" content="${escapeHtml(ogImage)}" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="${escapeHtml(title)}" />

<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${escapeHtml(title)}" />
<meta name="twitter:description" content="${escapeHtml(description)}" />
<meta name="twitter:image" content="${escapeHtml(ogImage)}" />

<meta http-equiv="refresh" content="0; url=${escapeHtml(spaUrl)}" />
<script>window.location.replace(${JSON.stringify(spaUrl)});</script>
<style>
  body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#0f0a1f;color:#fff;margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;text-align:center}
  a{color:#c4b5fd}
</style>
</head>
<body>
<div>
  <h1 style="margin:0 0 8px;font-size:22px;font-weight:600">${escapeHtml(title)}</h1>
  <p style="margin:0 0 16px;color:#c4b5fd">Redirecting to StudentOS…</p>
  <p style="margin:0"><a href="${escapeHtml(spaUrl)}">Continue to redeem</a></p>
</div>
</body>
</html>`;

    return new Response(html, {
      headers: {
        ...corsHeaders,
        "Content-Type": "text/html; charset=utf-8",
        // Short CDN cache: code's days_granted rarely changes but we don't want stale pages.
        "Cache-Control": "public, max-age=300, s-maxage=300",
      },
    });
  } catch (e) {
    console.error("redeem-meta error:", e);
    return new Response("Server error", { status: 500, headers: corsHeaders });
  }
});
