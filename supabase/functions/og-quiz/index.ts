// Generates an Open Graph preview image (SVG) for a shared quiz.
// Called by social scrapers via: /functions/v1/og-quiz?slug=xxxx
// Returns SVG (image/svg+xml) — supported by X, LinkedIn, Discord, Slack, Telegram.
// Public function (no auth) so scrapers can fetch without a token.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function truncate(s: string, max: number): string {
  if (s.length <= max) return s;
  return s.slice(0, max - 1).trimEnd() + "…";
}

function buildSvg({
  title,
  author,
  correct,
  total,
  pct,
}: {
  title: string;
  author: string;
  correct: number;
  total: number;
  pct: number;
}): string {
  const safeTitle = escapeXml(truncate(title || "Quiz", 60));
  const safeAuthor = escapeXml(truncate(author || "Someone", 40));
  // Color the score ring based on grade
  const ringColor = pct >= 75 ? "#7c3aed" : pct >= 50 ? "#6366f1" : "#a855f7";
  const grade =
    pct >= 90 ? "Outstanding"
    : pct >= 75 ? "Great job"
    : pct >= 60 ? "Solid"
    : pct >= 40 ? "Getting there"
    : "Keep going";

  // Ring math
  const r = 110;
  const cx = 980;
  const cy = 315;
  const circ = 2 * Math.PI * r;
  const filled = (pct / 100) * circ;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0f0a1f"/>
      <stop offset="1" stop-color="#1a0f3d"/>
    </linearGradient>
    <linearGradient id="accent" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#a855f7"/>
      <stop offset="1" stop-color="#6366f1"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.85" cy="0.5" r="0.7">
      <stop offset="0" stop-color="#7c3aed" stop-opacity="0.35"/>
      <stop offset="1" stop-color="#7c3aed" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#glow)"/>

  <!-- Brand -->
  <g transform="translate(64,64)">
    <rect width="44" height="44" rx="12" fill="url(#accent)"/>
    <text x="14" y="30" font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto" font-size="22" font-weight="700" fill="white">S</text>
    <text x="60" y="32" font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto" font-size="22" font-weight="600" fill="white">StudentOS</text>
  </g>

  <!-- Eyebrow -->
  <text x="64" y="200" font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto" font-size="22" font-weight="500" fill="#c4b5fd" letter-spacing="2">CHALLENGE FROM ${safeAuthor.toUpperCase()}</text>

  <!-- Quiz title -->
  <text x="64" y="280" font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto" font-size="56" font-weight="700" fill="white">${safeTitle}</text>

  <!-- Score line -->
  <text x="64" y="380" font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto" font-size="40" font-weight="600" fill="white">Scored <tspan fill="#c4b5fd">${correct}/${total}</tspan> · ${grade}</text>

  <!-- CTA -->
  <g transform="translate(64,460)">
    <rect width="320" height="72" rx="36" fill="url(#accent)"/>
    <text x="160" y="47" font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto" font-size="26" font-weight="600" fill="white" text-anchor="middle">Can you beat it?</text>
  </g>

  <!-- Sub CTA -->
  <text x="64" y="568" font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto" font-size="20" fill="#a78bfa">Take the quiz on StudentOS · studentos.app</text>

  <!-- Score ring -->
  <g>
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="20"/>
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${ringColor}" stroke-width="20" stroke-linecap="round"
      stroke-dasharray="${filled} ${circ - filled}" transform="rotate(-90 ${cx} ${cy})"/>
    <text x="${cx}" y="${cy + 8}" font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto" font-size="68" font-weight="700" fill="white" text-anchor="middle">${pct}%</text>
    <text x="${cx}" y="${cy + 50}" font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto" font-size="20" fill="#c4b5fd" text-anchor="middle">SCORE</text>
  </g>
</svg>`;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const slug = url.searchParams.get("slug");
    if (!slug) {
      return new Response("Missing slug", { status: 400, headers: corsHeaders });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false },
    });

    const { data, error } = await supabase
      .from("quiz_shares")
      .select("title, score_correct, score_total, payload")
      .eq("public_slug", slug)
      .maybeSingle();

    if (error || !data) {
      // Fallback generic image so scrapers still get something
      const svg = buildSvg({
        title: "StudentOS Quiz",
        author: "A friend",
        correct: 0,
        total: 0,
        pct: 0,
      });
      return new Response(svg, {
        headers: {
          ...corsHeaders,
          "Content-Type": "image/svg+xml; charset=utf-8",
          "Cache-Control": "public, max-age=300",
        },
      });
    }

    const payload = (data.payload ?? {}) as {
      noteTitle?: string;
      authorName?: string;
    };
    const total = data.score_total || 0;
    const correct = data.score_correct || 0;
    const pct = total > 0 ? Math.round((correct / total) * 100) : 0;

    const svg = buildSvg({
      title: data.title || payload.noteTitle || "Quiz",
      author: payload.authorName || "Someone",
      correct,
      total,
      pct,
    });

    return new Response(svg, {
      headers: {
        ...corsHeaders,
        "Content-Type": "image/svg+xml; charset=utf-8",
        // Cache for 1h on CDN; share scores rarely change
        "Cache-Control": "public, max-age=3600, s-maxage=3600",
      },
    });
  } catch (e) {
    console.error("og-quiz error:", e);
    return new Response("Server error", { status: 500, headers: corsHeaders });
  }
});
