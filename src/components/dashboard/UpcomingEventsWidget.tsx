// "Next 3 events" — compact dashboard widget driven by calendar_events.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays } from "lucide-react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { KIND_STYLES, type EventRow } from "@/lib/calendar";
import { formatTime, resolveLocale } from "@/lib/i18nFormat";
import { WidgetHeader } from "./WidgetHeader";

export const UpcomingEventsWidget = () => {
  const { user } = useAuth();
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage || i18n.language;
  const [events, setEvents] = useState<EventRow[]>([]);
  const [loading, setLoading] = useState(true);

  const formatRange = (e: EventRow): string => {
    if (e.all_day) return t("pages.today.allDay", { defaultValue: "All day" });
    return `${formatTime(e.starts_at, lang)} – ${formatTime(e.ends_at, lang)}`;
  };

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

  const formatRelativeDay = (iso: string): string => {
    const d = new Date(iso);
    const n = new Date();
    const same = (a: Date, b: Date) =>
      a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
    if (same(d, n)) return t("widgets.upcoming.today");
    const tmr = new Date(n); tmr.setDate(n.getDate() + 1);
    if (same(d, tmr)) return t("widgets.upcoming.tomorrow");
    return d.toLocaleDateString(resolveLocale(lang), { weekday: "short", month: "short", day: "numeric" });
  };

  return (
    <div data-accent="lavender" className="paper-cell p-5 h-full min-h-[260px] flex flex-col">
      <WidgetHeader
        icon={CalendarDays}
        label={t("widgets.upcoming.label")}
        right={
          <Link to="/calendar" className="focus-ring rounded-md text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground hover:text-foreground">
            {t("widgets.upcoming.viewAll")}
          </Link>
        }
      />

      {loading ? (
        <p className="mt-4 text-xs text-muted-foreground flex-1">{t("widgets.upcoming.loading")}</p>
      ) : events.length === 0 ? (
        <div className="mt-4 flex-1 rounded-xl border border-dashed border-border grid place-items-center text-center px-4 py-6">
          <p className="text-sm text-muted-foreground max-w-xs">
            {t("widgets.upcoming.empty")} <Link to="/calendar" className="focus-ring rounded text-foreground hover:opacity-70">{t("widgets.upcoming.addEvent")}</Link>.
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
                    {formatRelativeDay(e.starts_at)} · {formatRange(e)}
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
