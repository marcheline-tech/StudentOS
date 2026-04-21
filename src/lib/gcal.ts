// Client-side helpers for the Google Calendar export integration.
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type SyncFrequency = "manual" | "hourly" | "daily";

export type GcalConnection = {
  google_user_email: string | null;
  granted_scopes: string | null;
  calendar_id: string;
  created_at: string;
  revoked_at: string | null;
  last_synced_at: string | null;
  sync_frequency: SyncFrequency;
  last_auto_sync_at: string | null;
};

/** Fetches the current user's Google Calendar connection (if any). */
export async function fetchGcalConnection(): Promise<GcalConnection | null> {
  const { data, error } = await supabase
    .from("google_calendar_tokens")
    .select("google_user_email, granted_scopes, calendar_id, created_at, revoked_at, last_synced_at, sync_frequency, last_auto_sync_at")
    .maybeSingle();
  if (error) throw error;
  if (!data || data.revoked_at) return null;
  return data as GcalConnection;
}

/** Update the user's auto-sync frequency. */
export async function updateGcalSyncFrequency(frequency: SyncFrequency): Promise<void> {
  const { data: userData } = await supabase.auth.getUser();
  const uid = userData.user?.id;
  if (!uid) throw new Error("Not authenticated");
  const { error } = await supabase
    .from("google_calendar_tokens")
    .update({ sync_frequency: frequency })
    .eq("user_id", uid);
  if (error) throw error;
}

/** Aggregate sync health across the user's calendar events. */
export type GcalSyncHealth = {
  total: number;
  synced: number;
  pending: number;
  errored: number;
  local: number;
  lastSyncedAt: string | null;
};

export async function fetchGcalSyncHealth(): Promise<GcalSyncHealth> {
  const { data: userData } = await supabase.auth.getUser();
  const uid = userData.user?.id;
  if (!uid) return { total: 0, synced: 0, pending: 0, errored: 0, local: 0, lastSyncedAt: null };

  const { data, error } = await supabase
    .from("calendar_events")
    .select("sync_status, last_synced_at")
    .eq("user_id", uid);
  if (error) throw error;
  const rows = (data ?? []) as { sync_status: string; last_synced_at: string | null }[];

  let synced = 0, pending = 0, errored = 0, local = 0;
  let lastSyncedAt: string | null = null;
  for (const r of rows) {
    if (r.sync_status === "synced") synced++;
    else if (r.sync_status === "pending") pending++;
    else if (r.sync_status === "error") errored++;
    else local++;
    if (r.last_synced_at && (!lastSyncedAt || r.last_synced_at > lastSyncedAt)) {
      lastSyncedAt = r.last_synced_at;
    }
  }
  return { total: rows.length, synced, pending, errored, local, lastSyncedAt };
}

/** Kicks off the OAuth flow; opens Google's consent screen in the same tab. */
export async function startGcalConnect(returnTo = "/calendar"): Promise<void> {
  const { data, error } = await supabase.functions.invoke("gcal-oauth-start", {
    body: { returnTo },
  });
  if (error) throw error;
  if (!data?.url) throw new Error("No consent URL returned");
  window.location.href = data.url as string;
}

/** Push a single event to Google. Returns silently on success. */
export async function pushEventToGoogle(
  event_id: string,
  action: "upsert" | "delete" = "upsert",
): Promise<void> {
  const { data, error } = await supabase.functions.invoke("gcal-push-event", {
    body: { event_id, action },
  });
  if (error) throw error;
  if (data?.error) throw new Error(typeof data.error === "string" ? data.error : "Push failed");
}

/** Disconnect Google Calendar. */
export async function disconnectGcal(): Promise<void> {
  const { data, error } = await supabase.functions.invoke("gcal-disconnect", { body: {} });
  if (error) throw error;
  if (data?.error) throw new Error(typeof data.error === "string" ? data.error : "Disconnect failed");
}

/** Result of a redirect URI verification. */
export type RedirectVerifyResult = {
  ok: boolean;
  redirect_uri: string;
  configured?: boolean;
  match?: boolean;
  reason?: string;
  message?: string;
};

/** Probes Google to confirm the configured redirect URI is registered in Google Cloud Console. */
export async function verifyGcalRedirectUri(): Promise<RedirectVerifyResult> {
  const { data, error } = await supabase.functions.invoke("gcal-verify-redirect", { body: {} });
  if (error) throw error;
  return data as RedirectVerifyResult;
}

/** Result of a backfill run. */
export type BackfillResult = { total: number; succeeded: number; failed: number };

/**
 * Push every existing event for the current user to Google. Runs sequentially
 * with small concurrency to avoid hammering the function. Skips events that are
 * already synced and unchanged.
 */
export async function backfillAllEventsToGoogle(
  onProgress?: (done: number, total: number) => void,
): Promise<BackfillResult> {
  const { data: userData } = await supabase.auth.getUser();
  const uid = userData.user?.id;
  if (!uid) throw new Error("Not authenticated");

  const { data, error } = await supabase
    .from("calendar_events")
    .select("id, sync_status, google_event_id")
    .eq("user_id", uid)
    .order("starts_at", { ascending: true });
  if (error) throw error;
  const events = (data ?? []) as Pick<
    Database["public"]["Tables"]["calendar_events"]["Row"],
    "id" | "sync_status" | "google_event_id"
  >[];

  const total = events.length;
  let done = 0;
  let succeeded = 0;
  let failed = 0;
  onProgress?.(done, total);

  // Small concurrency: 3 in-flight requests at a time.
  const CONCURRENCY = 3;
  let cursor = 0;
  const workers: Promise<void>[] = [];
  const next = async () => {
    while (cursor < events.length) {
      const idx = cursor++;
      const ev = events[idx];
      try {
        await pushEventToGoogle(ev.id, "upsert");
        succeeded++;
      } catch (e) {
        console.warn("backfill push failed for", ev.id, e);
        failed++;
      } finally {
        done++;
        onProgress?.(done, total);
      }
    }
  };
  for (let i = 0; i < Math.min(CONCURRENCY, events.length); i++) workers.push(next());
  await Promise.all(workers);

  return { total, succeeded, failed };
}

