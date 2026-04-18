// Generates an Open Graph preview image (SVG) for a promo redeem URL.
// Called by social scrapers via: /functions/v1/og-redeem?code=STUDY30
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

function buildSvg({ code, days }: { code: string; days: number }): string {
  const safeCode = escapeXml(code.slice(0, 32));
  const dayLabel = days === 1 ? "DAY" : "DAYS";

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
  <text x="64" y="210" font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto" font-size="22" font-weight="500" fill="#c4b5fd" letter-spacing="3">PROMO CODE</text>

  <!-- Days headline -->
  <text x="64" y="310" font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto" font-size="96" font-weight="700" fill="white">Get ${days} ${dayLabel.toLowerCase()}</text>
  <text x="64" y="395" font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto" font-size="56" font-weight="600" fill="#c4b5fd">of premium, free</text>

  <!-- Code chip -->
  <g transform="translate(64,460)">
    <rect width="520" height="84" rx="16" fill="rgba(168,85,247,0.15)" stroke="url(#accent)" stroke-width="2"/>
    <text x="32" y="38" font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto" font-size="14" font-weight="500" fill="#c4b5fd" letter-spacing="2">CODE</text>
    <text x="32" y="70" font-family="JetBrains Mono, ui-monospace, SFMono-Regular, monospace" font-size="34" font-weight="700" fill="white">${safeCode}</text>
  </g>

  <!-- Sub CTA -->
  <text x="64" y="582" font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto" font-size="20" fill="#a78bfa">One click to redeem · studentos.app</text>

  <!-- Decorative ticket icon -->
  <g transform="translate(880,200)" opacity="0.95">
    <rect x="0" y="0" width="240" height="240" rx="32" fill="url(#accent)"/>
    <text x="120" y="160" font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto" font-size="140" font-weight="700" fill="white" text-anchor="middle">${days}</text>
    <text x="120" y="200" font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto" font-size="22" font-weight="600" fill="white" text-anchor="middle" letter-spacing="3">${dayLabel}</text>
  </g>
</svg>`;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const rawCode = (url.searchParams.get("code") ?? "").trim().toUpperCase();
    const code = rawCode.replace(/[^A-Z0-9-]/g, "").slice(0, 32);

    let days = 30; // sensible fallback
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
      if (data?.days_granted) days = data.days_granted;
    }

    const svg = buildSvg({ code: code || "STUDENTOS", days });
    return new Response(svg, {
      headers: {
        ...corsHeaders,
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "public, max-age=3600, s-maxage=3600",
      },
    });
  } catch (e) {
    console.error("og-redeem error:", e);
    return new Response("Server error", { status: 500, headers: corsHeaders });
  }
});
