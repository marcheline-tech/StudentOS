// Creates (or returns existing) a Lifetime member share card for the authed user.
// Returns { slug, display_name, purchased_at }.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

function makeSlug(): string {
  // 12-char unguessable slug
  const bytes = new Uint8Array(9);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(36).padStart(2, "0"))
    .join("")
    .slice(0, 12);
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "missing_auth" }, 401);

    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const {
      data: { user },
      error: userErr,
    } = await userClient.auth.getUser();
    if (userErr || !user) return json({ error: "unauthorized" }, 401);

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false } }
    );

    // Verify the user is actually a Lifetime customer.
    const { data: profile, error: profileErr } = await admin
      .from("profiles")
      .select("plan, is_premium, display_name, first_name, last_name")
      .eq("user_id", user.id)
      .maybeSingle();

    if (profileErr) {
      console.error("profile lookup", profileErr);
      return json({ error: "profile_error" }, 500);
    }
    if (!profile || profile.plan !== "lifetime") {
      return json({ error: "not_lifetime" }, 403);
    }

    // Return existing card if present.
    const { data: existing } = await admin
      .from("lifetime_cards")
      .select("slug, display_name, purchased_at")
      .eq("user_id", user.id)
      .maybeSingle();
    if (existing?.slug) {
      return json(existing);
    }

    const displayName =
      (profile.display_name as string | null) ||
      [profile.first_name, profile.last_name].filter(Boolean).join(" ").trim() ||
      (user.email ? user.email.split("@")[0] : null) ||
      "Lifetime member";

    // Try a few times in the very unlikely event of slug collision.
    let inserted: { slug: string; display_name: string | null; purchased_at: string } | null =
      null;
    for (let i = 0; i < 5; i++) {
      const slug = makeSlug();
      const { data, error } = await admin
        .from("lifetime_cards")
        .insert({
          user_id: user.id,
          slug,
          display_name: displayName.slice(0, 80),
          plan: "lifetime",
        })
        .select("slug, display_name, purchased_at")
        .maybeSingle();
      if (!error && data) {
        inserted = data as typeof inserted;
        break;
      }
      // If unique violation on slug, retry; otherwise fail.
      if (error && (error as { code?: string }).code !== "23505") {
        console.error("insert error", error);
        return json({ error: "insert_failed", detail: error.message }, 500);
      }
    }
    if (!inserted) return json({ error: "slug_exhausted" }, 500);
    return json(inserted);
  } catch (e) {
    console.error("lifetime-card-create error", e);
    return json({ error: "internal", message: String(e) }, 500);
  }
});
