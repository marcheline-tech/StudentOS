// Client-side helpers for the Google Calendar export integration.
import { supabase } from "@/integrations/supabase/client";

export type GcalConnection = {
  google_user_email: string | null;
  granted_scopes: string | null;
  calendar_id: string;
  created_at: string;
  revoked_at: string | null;
};

/** Fetches the current user's Google Calendar connection (if any). */
export async function fetchGcalConnection(): Promise<GcalConnection | null> {
  const { data, error } = await supabase
    .from("google_calendar_tokens")
    .select("google_user_email, granted_scopes, calendar_id, created_at, revoked_at")
    .maybeSingle();
  if (error) throw error;
  if (!data || data.revoked_at) return null;
  return data as GcalConnection;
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
