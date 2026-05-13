// Returns a Google OAuth consent URL for the calling user.
// The user's browser then redirects to it; Google sends them back to gcal-oauth-callback.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SCOPES = [
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/userinfo.email",
  "openid",
].join(" ");

const REDIRECT_URI = `${Deno.env.get("SUPABASE_URL")}/functions/v1/gcal-oauth-callback`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const clientId = Deno.env.get("GOOGLE_OAUTH_CLIENT_ID");
    if (!clientId) throw new Error("GOOGLE_OAUTH_CLIENT_ID not configured");

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Not authenticated" }, 401);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: userData, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userData.user) return json({ error: "Not authenticated" }, 401);
    const userId = userData.user.id;

    // Read return URL from body so we can send the user back to the right page after callback.
    let returnTo = "/calendar";
    try {
      const body = await req.json();
      if (typeof body?.returnTo === "string" && body.returnTo.startsWith("/")) returnTo = body.returnTo;
    } catch { /* no body is fine */ }

    // Generate state and store it server-side (CSRF protection).
    const state = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const { error: stateErr } = await admin.from("google_oauth_states").insert({
      state,
      user_id: userId,
    });
    if (stateErr) throw stateErr;

    // Best-effort cleanup of expired states.
    await admin.from("google_oauth_states").delete().lt("expires_at", new Date().toISOString());

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: REDIRECT_URI,
      response_type: "code",
      scope: SCOPES,
      access_type: "offline",
      prompt: "consent select_account",
      // Do NOT set include_granted_scopes: Google hides already-granted scopes
      // from the consent screen when this is true, which fails Google's
      // verification requirement that the consent screen displays every
      // requested scope.
      state: `${state}:${encodeURIComponent(returnTo)}`,
    });

    if (userData.user.email) {
      params.set("login_hint", userData.user.email);
    }

    const url = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
    return json({ url });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    console.error("gcal-oauth-start error:", msg);
    return json({ error: msg }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
