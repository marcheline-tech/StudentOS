// Public share-link endpoint that serves OG-friendly HTML to social scrapers
// and redirects real users into the SPA route /q/:slug.
// URL pattern (used as the "Beat my score" link target):
//   https://<project>.supabase.co/functions/v1/quiz-share/<slug>
//
// Flow:
//   - Bot (Twitter/Facebook/Slack/Discord/etc.) → HTML with full OG meta tags
//   - Real browser → 302 redirect to https://<app-origin>/q/<slug>
//
// Public function (no auth) so unauthenticated scrapers can fetch.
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
<style>body{font-family:system-ui;background:#0f0a1f;color:#fff;display:grid;place-items:center;min-height:100vh;margin:0}a{color:#a78bfa}</style>
</head>
<body>
<p>Redirecting to the quiz… <a href="${url}">Continue</a></p>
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
    // Path: /quiz-share/<slug> or /functions/v1/quiz-share/<slug>
    const parts = url.pathname.split("/").filter(Boolean);
    const slug = parts[parts.length - 1];
    const appOrigin =
      url.searchParams.get("origin") ||
      req.headers.get("origin") ||
      Deno.env.get("APP_PUBLIC_URL") ||
      "";

    if (!slug || slug === "quiz-share") {
      return new Response("Missing slug", { status: 400, headers: corsHeaders });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false },
    });

    const { data } = await supabase
      .from("quiz_shares")
      .select("title, score_correct, score_total, payload")
      .eq("public_slug", slug)
      .maybeSingle();

    // Build the canonical SPA URL the user should end up at.
    // Prefer the ?origin= query param (set when generating the share link in-app),
    // then the request Origin/Referer, else fall back to a configured APP_PUBLIC_URL.
    const fallbackOrigin = appOrigin || `${url.protocol}//${url.host}`;
    const canonicalUrl = `${fallbackOrigin.replace(/\/$/, "")}/q/${slug}`;

    const ua = req.headers.get("user-agent") || "";
    const isBot = BOT_REGEX.test(ua);

    // Real users → fast redirect, no extra payload.
    if (!isBot) {
      return Response.redirect(canonicalUrl, 302);
    }

    // Bots → HTML with OG meta tags pointing at the og-quiz image.
    const ogImageUrl = `${supabaseUrl}/functions/v1/og-quiz?slug=${encodeURIComponent(slug)}`;

    const payload = (data?.payload ?? {}) as {
      noteTitle?: string;
      authorName?: string;
    };
    const total = data?.score_total ?? 0;
    const correct = data?.score_correct ?? 0;
    const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
    const author = payload.authorName || "A friend";
    const quizTitle = data?.title || payload.noteTitle || "Quiz";

    const ogTitle = data
      ? `${author} scored ${correct}/${total} (${pct}%) on "${quizTitle}" — can you beat it?`
      : "Take this quiz on StudentOS";
    const ogDesc = data
      ? `${author} challenged you to a ${total}-question quiz. Take it on StudentOS and see if you can top the leaderboard.`
      : "AI-powered quizzes from your notes. Take this challenge and see how you score.";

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
    console.error("quiz-share error:", e);
    return new Response("Server error", { status: 500, headers: corsHeaders });
  }
});
