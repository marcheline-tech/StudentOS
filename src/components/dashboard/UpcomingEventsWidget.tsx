// "Next 3 events" — compact dashboard widget driven by calendar_events.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { KIND_STYLES, formatTimeRange, type EventRow } from "@/lib/calendar";
import { WidgetHeader } from "./WidgetHeader";

export const UpcomingEventsWidget = () => {
  const { user } = useAuth();
  const [events, setEvents] = useState<EventRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    supabase
      .from("calendar_events")
      .select("*")
      .gte("starts_at", new Date().toISOString())
      .order("starts_at", { ascending: true })
      .limit(3)
      .then(({ data }) => {
        if (cancelled) return;
        setEvents((data ?? []) as EventRow[]);
        setLoading(false);
      });
    return () => { cancelled = true; };
  }, [user]);

  return (
    <div data-accent="lavender" className="paper-cell p-5 h-full min-h-[260px] flex flex-col">
      <WidgetHeader
        icon={CalendarDays}
        label="Next up"
        right={
          <Link to="/calendar" className="focus-ring rounded-md text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground hover:text-foreground">
            View all
          </Link>
        }
      />

      {loading ? (
        <p className="mt-4 text-xs text-muted-foreground flex-1">Loading…</p>
      ) : events.length === 0 ? (
        <div className="mt-4 flex-1 rounded-xl border border-dashed border-border grid place-items-center text-center px-4 py-6">
          <p className="text-sm text-muted-foreground max-w-xs">
            Nothing scheduled. <Link to="/calendar" className="focus-ring rounded text-foreground hover:opacity-70">Add an event</Link>.
          </p>
        </div>
      ) : (
        <ul className="mt-4 space-y-2">
          {events.map((e) => (
            <li key={e.id}>
              <Link
                to="/calendar"
                className="flex items-start gap-3 rounded-xl border border-border bg-card/60 p-3 hover:bg-card transition"
              >
                <span className={`mt-1.5 h-2 w-2 rounded-full shrink-0 ${KIND_STYLES[e.kind].dot}`} />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium truncate">{e.title}</div>
                  <div className="text-xs text-muted-foreground mt-0.5 font-mono">
                    {formatRelativeDay(e.starts_at)} · {formatTimeRange(e)}
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

function formatRelativeDay(iso: string): string {
  const d = new Date(iso);
  const n = new Date();
  const same = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (same(d, n)) return "Today";
  const tmr = new Date(n); tmr.setDate(n.getDate() + 1);
  if (same(d, tmr)) return "Tomorrow";
  return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}
