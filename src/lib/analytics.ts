// Lightweight client-side analytics shim.
// Emits a tagged console event + a `window` CustomEvent so we can wire up a
// real provider (PostHog, Plausible, etc.) later without touching call sites.
// Lovable's built-in page-view tracker captures these as custom events.

export type AnalyticsEvent =
  | "dashboard.weakest_note.drill_clicked"
  | "dashboard.weakest_note.viewed"
  // Subscription / checkout funnel
  | "checkout.initiated"
  | "checkout.opened"
  | "checkout.failed"
  | "checkout.cancelled"
  | "checkout.completed"
  | "subscription.activated"
  | "payment.failed";

export function track(event: AnalyticsEvent, props: Record<string, unknown> = {}) {
  const payload = { event, ts: new Date().toISOString(), ...props };
  try {
    // eslint-disable-next-line no-console
    console.info("[analytics]", payload);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("lovable:analytics", { detail: payload }));
    }
  } catch {
    // never let analytics break the app
  }
}
