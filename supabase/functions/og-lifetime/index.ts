// Generates an Open Graph preview image (SVG) for a Lifetime member card.
// Called by social scrapers via: /functions/v1/og-lifetime?slug=xxxx
// Public (no auth) so scrapers can fetch.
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

function fmtDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return "";
  }
}

function buildSvg({ name, date }: { name: string; date: string }): string {
  const safeName = escapeXml(name.slice(0, 40));
  const safeDate = escapeXml(date);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0b0b10"/>
      <stop offset="1" stop-color="#1a1a26"/>
    </linearGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fde68a"/>
      <stop offset="0.5" stop-color="#f59e0b"/>
      <stop offset="1" stop-color="#b45309"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.5" r="0.6">
      <stop offset="0" stop-color="#f59e0b" stop-opacity="0.25"/>
      <stop offset="1" stop-color="#f59e0b" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect width="1200" height="630" fill="url(#glow)"/>

  <!-- Card -->
  <g transform="translate(80,80)">
    <rect width="1040" height="470" rx="32" fill="#11111a" stroke="rgba(245,158,11,0.35)" stroke-width="1.5"/>
    <rect x="0" y="0" width="1040" height="470" rx="32" fill="none" stroke="url(#gold)" stroke-width="0.5" opacity="0.8"/>

    <!-- Brand -->
    <g transform="translate(40,40)">
      <rect width="40" height="40" rx="10" fill="url(#gold)"/>
      <text x="13" y="28" font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto" font-size="20" font-weight="800" fill="#0b0b10">S</text>
      <text x="56" y="29" font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto" font-size="20" font-weight="600" fill="#f5f5f7">StudentOS</text>
    </g>

    <!-- Eyebrow -->
    <text x="40" y="170" font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto" font-size="20" font-weight="600" fill="url(#gold)" letter-spacing="6">LIFETIME MEMBER</text>

    <!-- Name -->
    <text x="40" y="270" font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto" font-size="78" font-weight="700" fill="#ffffff">${safeName}</text>

    <!-- Date -->
    <text x="40" y="335" font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto" font-size="22" font-weight="500" fill="#a1a1aa">Member since ${safeDate}</text>

    <!-- Footer -->
    <line x1="40" y1="395" x2="1000" y2="395" stroke="rgba(255,255,255,0.08)" stroke-width="1"/>
    <text x="40" y="430" font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto" font-size="18" fill="#71717a">Premium forever · No renewals · No expiry</text>

    <!-- Crown badge -->
    <g transform="translate(880,40)">
      <circle cx="60" cy="60" r="60" fill="url(#gold)" opacity="0.18"/>
      <circle cx="60" cy="60" r="44" fill="url(#gold)"/>
      <path d="M36 70 L42 46 L52 60 L60 40 L68 60 L78 46 L84 70 Z" fill="#0b0b10"/>
      <rect x="38" y="74" width="44" height="6" rx="2" fill="#0b0b10"/>
    </g>
  </g>

  <!-- Caption -->
  <text x="600" y="600" text-anchor="middle" font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto" font-size="20" fill="#a78bfa">studentos.app · Lifetime Premium</text>
</svg>`;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  try {
    const url = new URL(req.url);
    const slug = (url.searchParams.get("slug") ?? "").replace(/[^a-z0-9-]/gi, "").slice(0, 32);

    let name = "Lifetime member";
    let date = fmtDate(new Date().toISOString());
    if (slug) {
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
      if (data) {
        if (data.display_name) name = data.display_name;
        if (data.purchased_at) date = fmtDate(data.purchased_at);
      }
    }

    const svg = buildSvg({ name, date });
    return new Response(svg, {
      headers: {
        ...corsHeaders,
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "public, max-age=3600, s-maxage=3600",
      },
    });
  } catch (e) {
    console.error("og-lifetime error:", e);
    return new Response("Server error", { status: 500, headers: corsHeaders });
  }
});
