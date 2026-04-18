// Tiny badge that surfaces an event's Google Calendar sync state.
// Hidden when the user hasn't connected Google (no signal worth showing).
import { Check, CloudOff, Loader2, TriangleAlert } from "lucide-react";
import type { EventRow } from "@/lib/calendar";

type Props = {
  event: Pick<EventRow, "sync_status" | "google_event_id">;
  /** When false, the badge renders nothing — keeps the agenda clean for unconnected users. */
  connected: boolean;
  className?: string;
};

export const SyncBadge = ({ event, connected, className = "" }: Props) => {
  if (!connected) return null;

  const { label, Icon, classes, title } = describe(event);

  return (
    <span
      title={title}
      className={[
        "inline-flex items-center gap-1 text-[10px] uppercase tracking-wide font-medium",
        "px-1.5 py-0.5 rounded border",
        classes,
        className,
      ].join(" ")}
    >
      <Icon className="h-2.5 w-2.5" />
      {label}
    </span>
  );
};

function describe(e: Pick<EventRow, "sync_status" | "google_event_id">) {
  switch (e.sync_status) {
    case "synced":
      return {
        label: "Synced",
        Icon: Check,
        title: "Synced to Google Calendar",
        classes: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
      };
    case "pending":
      return {
        label: "Pending",
        Icon: Loader2,
        title: "Waiting to sync to Google",
        classes: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
      };
    case "error":
      return {
        label: "Error",
        Icon: TriangleAlert,
        title: "Sync to Google failed — open the event and save again",
        classes: "border-destructive/40 bg-destructive/10 text-destructive",
      };
    case "local":
    default:
      return {
        label: e.google_event_id ? "Synced" : "Local",
        Icon: e.google_event_id ? Check : CloudOff,
        title: e.google_event_id
          ? "Already in Google Calendar"
          : "Not yet pushed to Google — use ‘Push all events’ to backfill",
        classes: "border-border bg-muted/40 text-muted-foreground",
      };
  }
}
