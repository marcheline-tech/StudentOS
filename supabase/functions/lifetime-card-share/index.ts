// Public share endpoint for Lifetime member cards.
// Bots → HTML with OG meta tags pointing at /og-lifetime image.
// Real users → 302 redirect to the SPA route /lifetime/<slug>.
// URL: /functions/v1/lifetime-card-share/<slug>
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const BOT_REGEX =
  /facebookexternalhit|twitterbot|slackbot|discordbot|linkedinbot|telegrambot|whatsapp|skypeuripreview|googlebot|bingbot|duckduckbot|applebot|pinterest|redditbot|embedly|quora link preview|outbrain|vkshare|w3c_validator|nuzzel|bitlybot|tumblr|bufferbot|qwantify|yandexbot/i;

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildHtml({
  title,
  description,
  imageUrl,
  canonicalUrl,
}: {
  title: string;
  description: string;
  imageUrl: string;
  canonicalUrl: string;
}): string {
  const t = escapeHtml(title);
  const d = escapeHtml(description);
  const img = escapeHtml(imageUrl);
  const url = escapeHtml(canonicalUrl);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${t}</title>
<meta name="description" content="${d}"/>
<link rel="canonical" href="${url}"/>

<meta property="og:type" content="website"/>
<meta property="og:title" content="${t}"/>
<meta property="og:description" content="${d}"/>
<meta property="og:image" content="${img}"/>
<meta property="og:image:width" content="1200"/>
<meta property="og:image:height" content="630"/>
<meta property="og:url" content="${url}"/>

<meta name="twitter:card" content="summary_large_image"/>
<meta name="twitter:title" content="${t}"/>
<meta name="twitter:description" content="${d}"/>
<meta name="twitter:image" content="${img}"/>

<meta http-equiv="refresh" content="0; url=${url}"/>
<style>body{font-family:system-ui;background:#0b0b10;color:#fff;display:grid;place-items:center;min-height:100vh;margin:0}a{color:#f59e0b}</style>
</head>
<body>
<p>Opening Lifetime card… <a href="${url}">Continue</a></p>
<script>window.location.replace(${JSON.stringify(canonicalUrl)});</script>
</body>
</html>`;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  try {
    const url = new URL(req.url);
    const parts = url.pathname.split("/").filter(Boolean);
    const slug = parts[parts.length - 1];
    if (!slug || slug === "lifetime-card-share") {
      return new Response("Missing slug", { status: 400, headers: corsHeaders });
    }

    const appOrigin =
      url.searchParams.get("origin") ||
      req.headers.get("origin") ||
      Deno.env.get("APP_PUBLIC_URL") ||
      "";
    const fallbackOrigin = appOrigin || `${url.protocol}//${url.host}`;
    const canonicalUrl = `${fallbackOrigin.replace(/\/$/, "")}/lifetime/${slug}`;

    const ua = req.headers.get("user-agent") || "";
    const isBot = BOT_REGEX.test(ua);
    if (!isBot) return Response.redirect(canonicalUrl, 302);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false },
    });
    const { data } = await supabase
      .from("lifetime_cards")
      .select("display_name, purchased_at")
      .eq("slug", slug)
      .maybeSingle();

    const name = data?.display_name || "A new member";
    const ogImageUrl = `${supabaseUrl}/functions/v1/og-lifetime?slug=${encodeURIComponent(slug)}`;
    const ogTitle = `${name} just went Lifetime on StudentOS 👑`;
    const ogDesc =
      "Premium forever — every AI feature unlocked, no renewals, no expiry. Join StudentOS and study smarter.";

    const html = buildHtml({
      title: ogTitle,
      description: ogDesc,
      imageUrl: ogImageUrl,
      canonicalUrl,
    });
    return new Response(html, {
      headers: {
        ...corsHeaders,
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "public, max-age=300",
      },
    });
  } catch (e) {
    console.error("lifetime-card-share error:", e);
    return new Response("Server error", { status: 500, headers: corsHeaders });
  }
});
