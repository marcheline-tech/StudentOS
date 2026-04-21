import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, ListTodo, ArrowRight, Clock, Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Checkbox } from "@/components/ui/checkbox";
import { awardXp } from "@/lib/xp";
import { subjectDot } from "@/lib/subjects";
import { toast } from "sonner";
import type { Database } from "@/integrations/supabase/types";
import { resolveLocale } from "@/lib/i18nFormat";
import { WidgetHeader } from "./WidgetHeader";

type Task = Database["public"]["Tables"]["tasks"]["Row"] & {
  subjects?: { name: string; color: string; emoji: string } | null;
};
type Priority = Database["public"]["Enums"]["task_priority"];

const PRIORITY_DOT: Record<Priority, string> = {
  urgent: "bg-foreground",
  high: "bg-foreground/70",
  medium: "bg-foreground/40",
  low: "bg-muted-foreground/40",
};

const isToday = (iso: string | null) => {
  if (!iso) return false;
  const d = new Date(iso);
  const n = new Date();
  return d.toDateString() === n.toDateString();
};
const isOverdue = (iso: string | null) => !!iso && new Date(iso).getTime() < Date.now() && !isToday(iso);

export const TasksWidget = () => {
  const { user } = useAuth();
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage || i18n.language;
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);

  const formatDue = (iso: string | null) => {
    if (!iso) return "";
    if (isToday(iso)) return t("widgets.tasks.today");
    const d = new Date(iso);
    return d.toLocaleDateString(resolveLocale(lang), { month: "short", day: "numeric" });
  };

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from("tasks")
        .select("*, subjects(name, color, emoji)")
        .neq("status", "done")
        .order("due_at", { ascending: true, nullsFirst: false })
        .limit(20);
      if (cancelled) return;
      if (error) console.error(error);
      else {
        const rows = (data ?? []) as unknown as Task[];
        const score = (tk: Task) => (isOverdue(tk.due_at) ? 0 : isToday(tk.due_at) ? 1 : tk.due_at ? 2 : 3);
        rows.sort((a, b) => score(a) - score(b));
        setTasks(rows.slice(0, 3));
      }
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [user]);

  const complete = async (task: Task) => {
    setTasks((all) => all.filter((tk) => tk.id !== task.id));
    const { error } = await supabase.from("tasks").update({
      status: "done",
      completed_at: new Date().toISOString(),
    }).eq("id", task.id);
    if (error) { console.error(error); toast.error(t("widgets.tasks.errorToast")); return; }
    await awardXp("task_complete", 5, { table: "tasks", id: task.id });
    toast.success(t("widgets.tasks.completedToast"));
  };

  return (
    <div data-accent="peach" className="paper-cell p-5 h-full min-h-[260px] flex flex-col">
      <WidgetHeader
        icon={ListTodo}
        label={t("widgets.tasks.label")}
        right={
          <Link to="/tasks" className="focus-ring rounded-md text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground hover:text-foreground inline-flex items-center gap-1">
            {t("widgets.tasks.viewAll")} <ArrowRight className="h-3 w-3" />
          </Link>
        }
      />

      {loading ? (
        <div className="mt-4 flex-1 grid place-items-center text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      ) : tasks.length === 0 ? (
        <div className="mt-4 flex-1 rounded-xl border border-dashed border-border grid place-items-center text-center px-4 py-6">
          <Check className="h-5 w-5 text-muted-foreground" />
          <p className="mt-2 text-sm text-muted-foreground max-w-xs">{t("widgets.tasks.empty")}</p>
          <Link
            to="/tasks"
            className="mt-2 text-xs font-medium text-foreground hover:opacity-70"
          >
            {t("widgets.tasks.addTask")}
          </Link>
        </div>
      ) : (
        <ul className="mt-3 divide-y divide-border/60">
          {tasks.map((tk) => {
            const overdue = isOverdue(tk.due_at);
            return (
              <li key={tk.id} className="relative flex items-start gap-3 py-2.5 pl-3">
                {tk.subjects && (
                  <span className={`absolute left-0 top-3 bottom-3 w-1 rounded-r ${subjectDot(tk.subjects.color)}`} aria-hidden />
                )}
                <Checkbox checked={false} onCheckedChange={() => complete(tk)} className="mt-0.5" aria-label={t("widgets.tasks.completeAria")} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm leading-snug truncate">{tk.title}</p>
                  <div className="mt-1 flex items-center gap-2 flex-wrap">
                    {tk.subjects && (
                      <span className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
                        <span aria-hidden>{tk.subjects.emoji}</span>{tk.subjects.name}
                      </span>
                    )}
                    <span className={`h-1.5 w-1.5 rounded-full ${PRIORITY_DOT[tk.priority]}`} aria-hidden />
                    <span className="text-[11px] text-muted-foreground capitalize font-mono">{tk.priority}</span>
                    {tk.due_at && (
                      <span className={`text-[11px] flex items-center gap-1 font-mono ${overdue ? "text-foreground" : "text-muted-foreground"}`}>
                        <Clock className="h-3 w-3" /> {formatDue(tk.due_at)}
                      </span>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
