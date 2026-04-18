// Revoke the user's Google OAuth grant and remove stored tokens.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { decryptToken, pgByteaToBytes } from "../_shared/gcalCrypto.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Not authenticated" }, 401);

    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user) return json({ error: "Not authenticated" }, 401);
    const userId = userData.user.id;

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data: row } = await admin
      .from("google_calendar_tokens")
      .select("refresh_token_enc")
      .eq("user_id", userId)
      .maybeSingle();

    // Try to revoke the refresh token at Google (best-effort).
    if (row?.refresh_token_enc) {
      try {
        const enc = normalizeBytea(row.refresh_token_enc);
        const refreshToken = await decryptToken(enc);
        await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(refreshToken)}`, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
        });
      } catch (e) {
        console.warn("token revoke failed (non-fatal):", e);
      }
    }

    // Delete the row entirely — cleanest state.
    await admin.from("google_calendar_tokens").delete().eq("user_id", userId);

    // Mark all previously synced events as local again (keeps google_event_id for diagnostics).
    await admin
      .from("calendar_events")
      .update({ sync_status: "local", last_synced_at: null })
      .eq("user_id", userId)
      .neq("sync_status", "local");

    return json({ ok: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    console.error("gcal-disconnect error:", msg);
    return json({ error: msg }, 500);
  }
});

function normalizeBytea(v: unknown): Uint8Array {
  if (v instanceof Uint8Array) return v;
  if (typeof v === "string") return pgByteaToBytes(v);
  if (typeof v === "object" && v && "data" in (v as Record<string, unknown>)) {
    const data = (v as { data: number[] }).data;
    return new Uint8Array(data);
  }
  throw new Error("unrecognized bytea shape");
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
