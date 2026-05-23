// Google redirects the user's browser here after consent. We exchange the code
// for tokens, encrypt + store them, then redirect the user back to the app.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { encryptToken } from "../_shared/gcalCrypto.ts";

const REDIRECT_URI = `${Deno.env.get("SUPABASE_URL")}/functions/v1/gcal-oauth-callback`;
const APP_FALLBACK = "https://student-os.net";

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const stateRaw = url.searchParams.get("state");
  const errorParam = url.searchParams.get("error");

  // Helper to bounce back to the frontend with a status query param.
  const bounce = (returnTo: string, status: "success" | "error", message?: string) => {
    const target = new URL(returnTo, APP_FALLBACK);
    target.searchParams.set("gcal", status);
    if (message) target.searchParams.set("gcal_msg", message);
    return Response.redirect(target.toString(), 302);
  };

  // Decode return URL even if state validation later fails.
  let returnTo = "/calendar";
  let stateToken = "";
  if (stateRaw) {
    const idx = stateRaw.indexOf(":");
    if (idx > 0) {
      stateToken = stateRaw.slice(0, idx);
      try { returnTo = decodeURIComponent(stateRaw.slice(idx + 1)) || "/calendar"; } catch { /* ignore */ }
    } else {
      stateToken = stateRaw;
    }
  }
  // Harden against open-redirect: only allow safe relative paths.
  if (!returnTo.startsWith("/") || returnTo.startsWith("//") || returnTo.startsWith("/\\")) {
    returnTo = "/calendar";
  }

  try {
    if (errorParam) return bounce(returnTo, "error", errorParam);
    if (!code || !stateToken) return bounce(returnTo, "error", "missing_code_or_state");

    const clientId = Deno.env.get("GOOGLE_OAUTH_CLIENT_ID");
    const clientSecret = Deno.env.get("GOOGLE_OAUTH_CLIENT_SECRET");
    if (!clientId || !clientSecret) throw new Error("OAuth credentials not configured");

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Validate + consume state.
    const { data: stateRow, error: stateErr } = await admin
      .from("google_oauth_states")
      .select("user_id, expires_at")
      .eq("state", stateToken)
      .maybeSingle();
    if (stateErr) throw stateErr;
    if (!stateRow) return bounce(returnTo, "error", "invalid_state");
    if (new Date(stateRow.expires_at).getTime() < Date.now()) {
      await admin.from("google_oauth_states").delete().eq("state", stateToken);
      return bounce(returnTo, "error", "state_expired");
    }
    const userId = stateRow.user_id as string;
    await admin.from("google_oauth_states").delete().eq("state", stateToken);

    // Exchange code for tokens.
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: REDIRECT_URI,
        grant_type: "authorization_code",
      }),
    });
    const tokenJson = await tokenRes.json();
    if (!tokenRes.ok) {
      console.error("Token exchange failed:", tokenJson);
      return bounce(returnTo, "error", tokenJson.error || "token_exchange_failed");
    }

    const accessToken = tokenJson.access_token as string;
    const refreshToken = tokenJson.refresh_token as string | undefined;
    const expiresIn = Number(tokenJson.expires_in ?? 3600);
    const grantedScopes = (tokenJson.scope as string) ?? "";

    if (!refreshToken) {
      // Without a refresh token we can't sustain the connection.
      return bounce(returnTo, "error", "no_refresh_token");
    }

    // Look up the Google account email so we can show "Connected as ...".
    let googleEmail: string | null = null;
    try {
      const uiRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (uiRes.ok) {
        const ui = await uiRes.json();
        googleEmail = ui.email ?? null;
      }
    } catch (e) {
      console.warn("userinfo lookup failed:", e);
    }

    // Encrypt + upsert tokens.
    const accessEnc = await encryptToken(accessToken);
    const refreshEnc = await encryptToken(refreshToken);
    const expiresAt = new Date(Date.now() + (expiresIn - 60) * 1000).toISOString();

    const { error: upsertErr } = await admin
      .from("google_calendar_tokens")
      .upsert({
        user_id: userId,
        calendar_id: "primary",
        access_token_enc: accessEnc,
        refresh_token_enc: refreshEnc,
        expires_at: expiresAt,
        google_user_email: googleEmail,
        granted_scopes: grantedScopes,
        revoked_at: null,
      }, { onConflict: "user_id" });
    if (upsertErr) throw upsertErr;

    return bounce(returnTo, "success");
  } catch (e) {
    const msg = e instanceof Error ? e.message : "unknown_error";
    console.error("gcal-oauth-callback error:", msg);
    return bounce(returnTo, "error", msg);
  }
});
