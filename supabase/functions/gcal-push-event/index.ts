// Push a single calendar_events row to the user's Google primary calendar.
// Supports action: "upsert" | "delete". Refreshes access token on demand.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { z } from "https://esm.sh/zod@3.23.8";
import { decryptToken, encryptToken, pgByteaToBytes } from "../_shared/gcalCrypto.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const BodySchema = z.object({
  event_id: z.string().uuid(),
  action: z.enum(["upsert", "delete"]).default("upsert"),
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const clientId = Deno.env.get("GOOGLE_OAUTH_CLIENT_ID");
    const clientSecret = Deno.env.get("GOOGLE_OAUTH_CLIENT_SECRET");
    if (!clientId || !clientSecret) throw new Error("OAuth credentials not configured");

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Not authenticated" }, 401);

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // Two callers are allowed:
    //  1. Real users: Authorization is a user JWT — validated via auth.getUser()
    //  2. The auto-sync job: Authorization is the service-role key + a trusted
    //     "x-auto-sync-user-id" header naming the user whose event we're pushing.
    let userId: string;
    const bearer = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (bearer === SERVICE_KEY) {
      const headerUid = req.headers.get("x-auto-sync-user-id");
      if (!headerUid) return json({ error: "missing_user_id" }, 400);
      userId = headerUid;
    } else {
      const userClient = createClient(
        SUPABASE_URL,
        Deno.env.get("SUPABASE_ANON_KEY")!,
        { global: { headers: { Authorization: authHeader } } },
      );
      const { data: userData, error: userErr } = await userClient.auth.getUser();
      if (userErr || !userData.user) return json({ error: "Not authenticated" }, 401);
      userId = userData.user.id;
    }

    const body = await req.json().catch(() => ({}));
    const parsed = BodySchema.safeParse(body);
    if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
    const { event_id, action } = parsed.data;

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Load user's tokens.
    const { data: tokenRow, error: tokenErr } = await admin
      .from("google_calendar_tokens")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();
    if (tokenErr) throw tokenErr;
    if (!tokenRow || tokenRow.revoked_at) {
      return json({ error: "not_connected" }, 412);
    }

    // Load the event.
    const { data: event, error: eventErr } = await admin
      .from("calendar_events")
      .select("*")
      .eq("id", event_id)
      .eq("user_id", userId)
      .maybeSingle();
    if (eventErr) throw eventErr;

    // For deletes the row may already be gone — we still try the Google delete if we have the id.
    if (action === "upsert" && !event) return json({ error: "event_not_found" }, 404);

    // Fresh access token (refresh if needed).
    const accessToken = await getAccessToken(admin, userId, tokenRow, clientId, clientSecret);

    const calendarId = encodeURIComponent(tokenRow.calendar_id || "primary");

    if (action === "delete") {
      const googleId = event?.google_event_id;
      if (!googleId) return json({ ok: true, skipped: "no_google_event_id" });
      const delRes = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events/${encodeURIComponent(googleId)}`,
        { method: "DELETE", headers: { Authorization: `Bearer ${accessToken}` } },
      );
      // 410 = already gone; treat as success.
      if (!delRes.ok && delRes.status !== 410 && delRes.status !== 404) {
        const text = await delRes.text();
        throw new Error(`google_delete_failed [${delRes.status}]: ${text}`);
      }
      return json({ ok: true, deleted: true });
    }

    // Build Google event body.
    const googleBody = buildGoogleEvent(event!);

    let googleEventId = event!.google_event_id as string | null;
    let res: Response;
    if (googleEventId) {
      res = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events/${encodeURIComponent(googleEventId)}`,
        {
          method: "PUT",
          headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
          body: JSON.stringify(googleBody),
        },
      );
      // If the remote event was deleted, fall through to insert.
      if (res.status === 404 || res.status === 410) {
        googleEventId = null;
      }
    }
    if (!googleEventId) {
      // Duplicate detection: before inserting, look for an existing Google event
      // with the same title + overlapping time window. If found, adopt its id and
      // PUT instead of POST so we never create duplicates (e.g. on retries,
      // backfills, or when the same event was added directly in Google Calendar).
      const existingId = await findDuplicateGoogleEvent(
        accessToken, calendarId, event!, googleBody,
      );
      if (existingId) {
        googleEventId = existingId;
        res = await fetch(
          `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events/${encodeURIComponent(existingId)}`,
          {
            method: "PUT",
            headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
            body: JSON.stringify(googleBody),
          },
        );
      } else {
        res = await fetch(
          `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events`,
          {
            method: "POST",
            headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
            body: JSON.stringify(googleBody),
          },
        );
      }
    }


    const gJson = await res!.json();
    if (!res!.ok) {
      // Mark sync error on the row.
      await admin.from("calendar_events").update({
        sync_status: "error",
        last_synced_at: new Date().toISOString(),
      }).eq("id", event!.id);
      throw new Error(`google_upsert_failed [${res!.status}]: ${JSON.stringify(gJson)}`);
    }

    await admin.from("calendar_events").update({
      google_event_id: gJson.id,
      google_etag: gJson.etag ?? null,
      sync_status: "synced",
      last_synced_at: new Date().toISOString(),
    }).eq("id", event!.id);

    return json({ ok: true, google_event_id: gJson.id });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    console.error("gcal-push-event error:", msg);
    return json({ error: msg }, 500);
  }
});

function buildGoogleEvent(e: Record<string, unknown>) {
  const title = (e.title as string) || "(no title)";
  const description = (e.description as string) || undefined;
  const startsAt = e.starts_at as string;
  const endsAt = e.ends_at as string;
  const allDay = !!e.all_day;

  // Default 30-minute popup reminder before every event so users get native
  // Google notifications before exams and study sessions.
  const reminders = {
    useDefault: false,
    overrides: [{ method: "popup", minutes: 30 }],
  };

  if (allDay) {
    const startDate = startsAt.slice(0, 10);
    // Google's all-day end date is exclusive — bump to next day if same.
    const endDate = endsAt.slice(0, 10) === startDate
      ? new Date(new Date(startDate).getTime() + 86400000).toISOString().slice(0, 10)
      : endsAt.slice(0, 10);
    return {
      summary: title,
      description,
      start: { date: startDate },
      end: { date: endDate },
      reminders,
    };
  }

  return {
    summary: title,
    description,
    start: { dateTime: startsAt },
    end: { dateTime: endsAt },
    reminders,
  };
}

/**
 * Search the user's Google Calendar for an existing event that matches the
 * one we're about to insert (same title + overlapping start time within a
 * small tolerance). Returns the Google event id if found, otherwise null.
 *
 * Prevents duplicates when:
 *   - a previous push half-succeeded (network error after Google created it)
 *   - the user manually created the same event in Google Calendar
 *   - a backfill runs against events whose google_event_id was lost
 */
async function findDuplicateGoogleEvent(
  accessToken: string,
  calendarId: string,
  event: Record<string, unknown>,
  googleBody: Record<string, unknown>,
): Promise<string | null> {
  try {
    const title = (event.title as string)?.trim();
    if (!title) return null;
    const allDay = !!event.all_day;

    let timeMin: string;
    let timeMax: string;
    if (allDay) {
      const startDate = (event.starts_at as string).slice(0, 10);
      const dayStart = new Date(`${startDate}T00:00:00Z`);
      timeMin = new Date(dayStart.getTime() - 60_000).toISOString();
      timeMax = new Date(dayStart.getTime() + 86_400_000 + 60_000).toISOString();
    } else {
      const start = new Date(event.starts_at as string).getTime();
      timeMin = new Date(start - 120_000).toISOString();
      timeMax = new Date(start + 120_000).toISOString();
    }

    const params = new URLSearchParams({
      q: title,
      timeMin,
      timeMax,
      singleEvents: "true",
      maxResults: "10",
      showDeleted: "false",
    });
    const listRes = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events?${params.toString()}`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );
    if (!listRes.ok) {
      console.warn("dedupe list failed:", listRes.status, await listRes.text());
      return null;
    }
    const data = await listRes.json();
    const items = (data.items ?? []) as Array<Record<string, unknown>>;
    const expectedStart = allDay
      ? (googleBody.start as { date: string }).date
      : (googleBody.start as { dateTime: string }).dateTime;
    const expectedStartMs = new Date(expectedStart).getTime();

    for (const item of items) {
      if ((item.status as string) === "cancelled") continue;
      const itemTitle = ((item.summary as string) ?? "").trim();
      if (itemTitle.toLowerCase() !== title.toLowerCase()) continue;

      const itemStart = item.start as { date?: string; dateTime?: string } | undefined;
      const itemStartStr = itemStart?.dateTime ?? itemStart?.date;
      if (!itemStartStr) continue;
      const itemStartMs = new Date(itemStartStr).getTime();
      const tolerance = allDay ? 0 : 120_000;
      if (Math.abs(itemStartMs - expectedStartMs) <= tolerance) {
        return item.id as string;
      }
    }
    return null;
  } catch (e) {
    console.warn("dedupe check errored:", e);
    return null; // Fail open — don't block push if dedupe lookup breaks.
  }
}

async function getAccessToken(
  admin: ReturnType<typeof createClient>,
  userId: string,
  tokenRow: Record<string, unknown>,
  clientId: string,
  clientSecret: string,
): Promise<string> {
  const expiresAt = tokenRow.expires_at ? new Date(tokenRow.expires_at as string).getTime() : 0;
  if (expiresAt > Date.now() + 30_000 && tokenRow.access_token_enc) {
    const enc = normalizeBytea(tokenRow.access_token_enc);
    return await decryptToken(enc);
  }
  // Refresh.
  if (!tokenRow.refresh_token_enc) throw new Error("missing_refresh_token");
  const refreshEnc = normalizeBytea(tokenRow.refresh_token_enc);
  const refreshToken = await decryptToken(refreshEnc);
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`refresh_failed [${res.status}]: ${JSON.stringify(json)}`);
  const newAccess = json.access_token as string;
  const expiresIn = Number(json.expires_in ?? 3600);
  const newAccessEnc = await encryptToken(newAccess);
  await admin.from("google_calendar_tokens").update({
    access_token_enc: newAccessEnc,
    expires_at: new Date(Date.now() + (expiresIn - 60) * 1000).toISOString(),
  }).eq("user_id", userId);
  return newAccess;
}

function normalizeBytea(v: unknown): Uint8Array {
  if (v instanceof Uint8Array) return v;
  if (typeof v === "string") return pgByteaToBytes(v);
  // Supabase JS sometimes returns { type: "Buffer", data: number[] }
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
