// Calendar page — month grid + agenda view backed by public.calendar_events.
// Click any day to add an event; click an existing event to edit/delete it.
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight, Plus, ArrowLeft, CalendarDays, List as ListIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { GlobalSearch } from "@/components/GlobalSearch";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { EventDialog } from "@/components/calendar/EventDialog";
import { GcalConnectCard } from "@/components/calendar/GcalConnectCard";
import { SyncBadge } from "@/components/calendar/SyncBadge";
import { fetchGcalConnection } from "@/lib/gcal";
import {
  buildMonthGrid, dayKey, formatDayLabel, formatTimeRange, groupEventsByDay,
  isSameDay, KIND_STYLES, type EventRow,
} from "@/lib/calendar";

const CalendarPage = () => {
  const { t } = useTranslation();
  const MONTHS = [0,1,2,3,4,5,6,7,8,9,10,11].map((i) => t(`pages.calendar.months.${i}`));
  const WEEKDAYS = [0,1,2,3,4,5,6].map((i) => t(`pages.calendar.weekdays.${i}`));
  const KIND_LABELS: Record<EventRow["kind"], string> = {
    exam: t("pages.calendar.kinds.exam"),
    study: t("pages.calendar.kinds.study"),
    deadline: t("pages.calendar.kinds.deadline"),
    other: t("pages.calendar.kinds.other"),
  };
  const { user } = useAuth();
  const [cursor, setCursor] = useState(() => {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), 1);
  });
  const [events, setEvents] = useState<EventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<EventRow | null>(null);
  const [initialDate, setInitialDate] = useState<Date | null>(null);
  const [gcalConnected, setGcalConnected] = useState(false);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    fetchGcalConnection()
      .then((c) => { if (!cancelled) setGcalConnected(!!c); })
      .catch(() => { /* badge just stays hidden */ });
    return () => { cancelled = true; };
  }, [user]);

  // Range covers the visible 6×7 grid plus a little padding so agenda view also has data.
  const range = useMemo(() => {
    const grid = buildMonthGrid(cursor.getFullYear(), cursor.getMonth());
    const start = new Date(grid[0]); start.setHours(0, 0, 0, 0);
    const end = new Date(grid[grid.length - 1]); end.setHours(23, 59, 59, 999);
    return { start, end };
  }, [cursor]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setLoading(true);
    supabase
      .from("calendar_events")
      .select("*")
      .gte("starts_at", range.start.toISOString())
      .lte("starts_at", range.end.toISOString())
      .order("starts_at", { ascending: true })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) toast.error(error.message);
        else setEvents((data ?? []) as EventRow[]);
        setLoading(false);
      });
    return () => { cancelled = true; };
  }, [user, range.start, range.end]);

  const grid = useMemo(() => buildMonthGrid(cursor.getFullYear(), cursor.getMonth()), [cursor]);
  const byDay = useMemo(() => groupEventsByDay(events), [events]);

  const goPrev = () => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1));
  const goNext = () => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1));
  const goToday = () => {
    const n = new Date();
    setCursor(new Date(n.getFullYear(), n.getMonth(), 1));
  };

  const openCreate = (d?: Date) => {
    setEditing(null);
    setInitialDate(d ?? new Date());
    setDialogOpen(true);
  };

  const openEdit = (e: EventRow) => {
    setEditing(e);
    setInitialDate(null);
    setDialogOpen(true);
  };

  const onSaved = (saved: EventRow) => {
    setEvents((prev) => {
      const others = prev.filter((e) => e.id !== saved.id);
      return [...others, saved].sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime());
    });
  };

  const onDeleted = (id: string) => setEvents((prev) => prev.filter((e) => e.id !== id));

  // Agenda: events in the visible range, grouped by day.
  const agendaDays = useMemo(() => {
    const keys = [...byDay.keys()].sort();
    return keys.map((k) => ({ key: k, date: parseKey(k), items: byDay.get(k)! }));
  }, [byDay]);

  return (
    <main className="min-h-screen">

      <section className="container pt-8 pb-4 flex items-center justify-between gap-3 flex-wrap animate-fade-up">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">
            {MONTHS[cursor.getMonth()]} {cursor.getFullYear()}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">{t("pages.calendar.subtitle")}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={goPrev} aria-label={t("pages.calendar.prevMonth")}><ChevronLeft className="h-4 w-4" /></Button>
          <Button variant="outline" size="sm" onClick={goToday}>{t("pages.calendar.today")}</Button>
          <Button variant="outline" size="sm" onClick={goNext} aria-label={t("pages.calendar.nextMonth")}><ChevronRight className="h-4 w-4" /></Button>
          <Button size="sm" onClick={() => openCreate(new Date())}><Plus className="h-4 w-4 mr-1.5" /> {t("pages.calendar.newEvent")}</Button>
        </div>
      </section>

      <section className="container pt-4 pb-2 animate-fade-up">
        <GcalConnectCard />
      </section>

      <section className="container pb-12 animate-fade-up [animation-delay:80ms]">
        <Tabs defaultValue="month">
          <TabsList>
            <TabsTrigger value="month"><CalendarDays className="h-4 w-4 mr-1.5" /> {t("pages.calendar.month")}</TabsTrigger>
            <TabsTrigger value="agenda"><ListIcon className="h-4 w-4 mr-1.5" /> {t("pages.calendar.agenda")}</TabsTrigger>
          </TabsList>

          <TabsContent value="month" className="mt-4">
            <div className="glass rounded-2xl p-4">
              <div className="grid grid-cols-7 text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-mono px-1 pb-3">
                {WEEKDAYS.map((w) => <div key={w} className="text-center">{w}</div>)}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {grid.map((d) => {
                  const inMonth = d.getMonth() === cursor.getMonth();
                  const today = isSameDay(d, new Date());
                  const items = byDay.get(dayKey(d)) ?? [];
                  return (
                    <button
                      key={d.toISOString()}
                      onClick={() => openCreate(d)}
                      className={[
                        "min-h-[92px] md:min-h-[110px] rounded-xl border border-border bg-card/50 p-2 text-left",
                        "hover:bg-card hover:shadow-soft transition flex flex-col gap-1",
                        inMonth ? "" : "opacity-50",
                      ].join(" ")}
                    >
                      <div className="flex items-center justify-between">
                        <span className={[
                          "inline-flex h-6 w-6 items-center justify-center rounded-full text-xs",
                          today ? "bg-primary text-primary-foreground font-semibold" : "text-foreground/80",
                        ].join(" ")}>{d.getDate()}</span>
                        {items.length > 0 && (
                          <span className="text-[10px] text-muted-foreground">{items.length}</span>
                        )}
                      </div>
                      <div className="space-y-1 overflow-hidden">
                        {items.slice(0, 3).map((e) => (
                          <span
                            key={e.id}
                            onClick={(ev) => { ev.stopPropagation(); openEdit(e); }}
                            className={`block truncate text-[11px] leading-tight px-1.5 py-0.5 rounded border ${KIND_STYLES[e.kind].chip}`}
                            title={e.title}
                          >
                            {!e.all_day && <span className="opacity-70 mr-1">{new Date(e.starts_at).toLocaleTimeString(undefined,{hour:"numeric"})}</span>}
                            {e.title}
                          </span>
                        ))}
                        {items.length > 3 && (
                          <span className="block text-[10px] text-muted-foreground px-1">{t("pages.calendar.moreCount", { count: items.length - 3 })}</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="agenda" className="mt-4">
            <div className="glass rounded-2xl p-6">
              {loading ? (
                <p className="text-sm text-muted-foreground">{t("pages.calendar.loading")}</p>
              ) : agendaDays.length === 0 ? (
                <div className="py-14 text-center">
                  <p className="text-sm text-muted-foreground">{t("pages.calendar.noEvents")}</p>
                  <Button className="mt-4" onClick={() => openCreate(new Date())}>
                    <Plus className="h-4 w-4 mr-1.5" /> {t("pages.calendar.addFirst")}
                  </Button>
                </div>
              ) : (
                <ul className="space-y-6">
                  {agendaDays.map((day) => (
                    <li key={day.key}>
                      <div className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground font-mono mb-2">
                        {formatDayLabel(day.date)}
                      </div>
                      <ul className="space-y-2">
                        {day.items.map((e) => (
                          <li key={e.id}>
                            <button
                              onClick={() => openEdit(e)}
                              className="w-full text-left rounded-xl border border-border bg-card/60 p-3 hover:bg-card hover:shadow-soft transition flex items-start gap-3"
                            >
                              <span className={`mt-1.5 h-2.5 w-2.5 rounded-full shrink-0 ${KIND_STYLES[e.kind].dot}`} />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-medium truncate">{e.title}</span>
                                  <span className={`text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded border ${KIND_STYLES[e.kind].chip}`}>
                                    {KIND_STYLES[e.kind].label}
                                  </span>
                                  <SyncBadge event={e} connected={gcalConnected} />
                                </div>
                                <div className="text-xs text-muted-foreground mt-0.5">{formatTimeRange(e)}</div>
                                {e.description && (
                                  <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{e.description}</p>
                                )}
                              </div>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </section>

      <EventDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        event={editing}
        initialDate={initialDate}
        onSaved={onSaved}
        onDeleted={onDeleted}
      />
    </main>
  );
};

function parseKey(k: string): Date {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export default CalendarPage;
