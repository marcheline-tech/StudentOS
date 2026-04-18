// Calendar helpers — pure date math + event-kind metadata.
// Keeps the Calendar page lean and easy to test.

import type { Database } from "@/integrations/supabase/types";

export type EventRow = Database["public"]["Tables"]["calendar_events"]["Row"];
export type EventKind = Database["public"]["Enums"]["calendar_event_kind"];

export const EVENT_KINDS: EventKind[] = ["exam", "study", "deadline", "other"];

export const KIND_STYLES: Record<EventKind, { dot: string; chip: string; label: string }> = {
  exam:     { dot: "bg-destructive",         chip: "bg-destructive/10 text-destructive border-destructive/30", label: "Exam" },
  study:    { dot: "bg-primary",             chip: "bg-primary/10 text-primary border-primary/30",             label: "Study" },
  deadline: { dot: "bg-amber-500",           chip: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30", label: "Deadline" },
  other:    { dot: "bg-muted-foreground",    chip: "bg-muted text-muted-foreground border-border",             label: "Other" },
};

/** YYYY-MM-DD in local time (used as a Map key for grouping events by day). */
export const dayKey = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

export const isSameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** Build a Sunday-first 6×7 grid covering the given month. */
export function buildMonthGrid(year: number, month: number): Date[] {
  const first = new Date(year, month, 1);
  const start = new Date(first);
  start.setDate(first.getDate() - first.getDay()); // back to Sunday
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
}

export function groupEventsByDay(events: EventRow[]): Map<string, EventRow[]> {
  const map = new Map<string, EventRow[]>();
  for (const e of events) {
    const key = dayKey(new Date(e.starts_at));
    const arr = map.get(key) ?? [];
    arr.push(e);
    map.set(key, arr);
  }
  // Sort each day's events by start time.
  for (const arr of map.values()) {
    arr.sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime());
  }
  return map;
}

export function formatTimeRange(e: EventRow): string {
  if (e.all_day) return "All day";
  const opts: Intl.DateTimeFormatOptions = { hour: "numeric", minute: "2-digit" };
  const start = new Date(e.starts_at).toLocaleTimeString(undefined, opts);
  const end = new Date(e.ends_at).toLocaleTimeString(undefined, opts);
  return `${start} – ${end}`;
}

/** "Today", "Tomorrow", or e.g. "Mon, Apr 21". */
export function formatDayLabel(d: Date): string {
  const now = new Date();
  if (isSameDay(d, now)) return "Today";
  const tmr = new Date(now); tmr.setDate(now.getDate() + 1);
  if (isSameDay(d, tmr)) return "Tomorrow";
  return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}

/** Default times for a fresh event on a given day (10:00 → 11:00). */
export function defaultTimesForDay(d: Date): { starts_at: string; ends_at: string } {
  const start = new Date(d);
  start.setHours(10, 0, 0, 0);
  const end = new Date(start);
  end.setHours(11, 0, 0, 0);
  return { starts_at: start.toISOString(), ends_at: end.toISOString() };
}

/** datetime-local input value for a given ISO timestamp. */
export function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromLocalInput(value: string): string {
  // Treat the input as local; return ISO.
  return new Date(value).toISOString();
}
