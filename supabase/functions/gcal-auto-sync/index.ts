// Scheduled job: pushes pending/errored calendar_events to Google for every
// connected user whose sync_frequency is due. Invoked by pg_cron every hour.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// How many events to push per user per run. Keeps each run bounded.
const MAX_EVENTS_PER_USER = 50;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const clientId = Deno.env.get("GOOGLE_OAUTH_CLIENT_ID");
    const clientSecret = Deno.env.get("GOOGLE_OAUTH_CLIENT_SECRET");
    if (!clientId || !clientSecret) throw new Error("OAuth credentials not configured");

    // SECURITY: gate this scheduled job behind a shared secret. pg_cron invokes
    // it with the service-role key in either `x-cron-secret` or `Authorization`.
    const provided =
      req.headers.get("x-cron-secret") ??
      (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
    if (!provided || provided !== SERVICE_KEY) {
      return new Response(JSON.stringify({ error: "unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const admin = createClient(SUPABASE_URL, SERVICE_KEY);

    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000).toISOString();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();

    // Hourly users due now: never synced OR last sync > 1h ago.
    const { data: hourlyUsers } = await admin
      .from("google_calendar_tokens")
      .select("user_id")
      .eq("sync_frequency", "hourly")
      .is("revoked_at", null)
      .or(`last_auto_sync_at.is.null,last_auto_sync_at.lt.${oneHourAgo}`);

    // Daily users due now: never synced OR last sync > 24h ago.
    const { data: dailyUsers } = await admin
      .from("google_calendar_tokens")
      .select("user_id")
      .eq("sync_frequency", "daily")
      .is("revoked_at", null)
      .or(`last_auto_sync_at.is.null,last_auto_sync_at.lt.${oneDayAgo}`);

    const dueUsers = [
      ...((hourlyUsers ?? []) as { user_id: string }[]),
      ...((dailyUsers ?? []) as { user_id: string }[]),
    ];

    let totalPushed = 0;
    let totalFailed = 0;

    for (const { user_id } of dueUsers) {
      try {
        // Events that need a push.
        const { data: events } = await admin
          .from("calendar_events")
          .select("id")
          .eq("user_id", user_id)
          .in("sync_status", ["pending", "error", "local"])
          .order("starts_at", { ascending: true })
          .limit(MAX_EVENTS_PER_USER);

        const list = (events ?? []) as { id: string }[];
        for (const ev of list) {
          try {
            const res = await fetch(`${SUPABASE_URL}/functions/v1/gcal-push-event`, {
              method: "POST",
              headers: {
                // Service-role bearer + trusted user header — gcal-push-event
                // accepts this combination for background jobs.
                Authorization: `Bearer ${SERVICE_KEY}`,
                "Content-Type": "application/json",
                "x-auto-sync-user-id": user_id,
              },
              body: JSON.stringify({ event_id: ev.id, action: "upsert" }),
            });
            if (res.ok) totalPushed++;
            else totalFailed++;
          } catch (e) {
            console.warn("auto-sync push failed", user_id, ev.id, e);
            totalFailed++;
          }
        }

        await admin.from("google_calendar_tokens")
          .update({ last_auto_sync_at: now.toISOString() })
          .eq("user_id", user_id);
      } catch (e) {
        console.error("auto-sync user failed", user_id, e);
      }
    }

    return new Response(
      JSON.stringify({
        ok: true,
        users_processed: dueUsers.length,
        events_pushed: totalPushed,
        events_failed: totalFailed,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    console.error("gcal-auto-sync error:", msg);
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
