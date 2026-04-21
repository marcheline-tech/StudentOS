// Verifies the configured Google OAuth redirect URI by sending a probe request
// to Google's token endpoint with an obviously-invalid auth code. Google validates
// the redirect_uri BEFORE the code, so:
//   - "redirect_uri_mismatch" => the URI is NOT registered in Google Cloud Console
//   - "invalid_grant" / "invalid_request" => the URI IS registered (good)
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const REDIRECT_URI = `${Deno.env.get("SUPABASE_URL")}/functions/v1/gcal-oauth-callback`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const clientId = Deno.env.get("GOOGLE_OAUTH_CLIENT_ID");
    const clientSecret = Deno.env.get("GOOGLE_OAUTH_CLIENT_SECRET");

    if (!clientId || !clientSecret) {
      return json({
        ok: false,
        redirect_uri: REDIRECT_URI,
        configured: false,
        reason: "missing_oauth_credentials",
        message: "Google OAuth credentials are not configured on the server.",
      });
    }

    // Probe: invalid code, valid redirect_uri. Google will respond with an error
    // we can interpret. We never actually obtain a token.
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code: "lovable_redirect_probe_invalid_code",
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: REDIRECT_URI,
        grant_type: "authorization_code",
      }),
    });
    const body = await res.json().catch(() => ({}));
    const err = (body?.error as string | undefined) ?? "";
    const desc = (body?.error_description as string | undefined) ?? "";

    if (err === "redirect_uri_mismatch") {
      return json({
        ok: false,
        redirect_uri: REDIRECT_URI,
        configured: true,
        match: false,
        reason: "redirect_uri_mismatch",
        message: desc || "Google reports redirect_uri_mismatch. Add the URI shown above to Authorized redirect URIs in Google Cloud Console.",
      });
    }
    if (err === "invalid_client") {
      return json({
        ok: false,
        redirect_uri: REDIRECT_URI,
        configured: true,
        match: false,
        reason: "invalid_client",
        message: desc || "Google rejected the OAuth client. Verify GOOGLE_OAUTH_CLIENT_ID / GOOGLE_OAUTH_CLIENT_SECRET.",
      });
    }
    // invalid_grant / invalid_request etc => redirect_uri is accepted; only the code was bad. Good.
    return json({
      ok: true,
      redirect_uri: REDIRECT_URI,
      configured: true,
      match: true,
      reason: err || "ok",
      message: "Redirect URI is correctly registered in Google Cloud Console.",
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    console.error("gcal-verify-redirect error:", msg);
    return json({ ok: false, redirect_uri: REDIRECT_URI, reason: "exception", message: msg }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
