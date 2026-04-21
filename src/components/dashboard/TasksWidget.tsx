import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, ListTodo, ArrowRight, Clock, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Checkbox } from "@/components/ui/checkbox";
import { awardXp } from "@/lib/xp";
import { subjectDot } from "@/lib/subjects";
import { toast } from "sonner";
import type { Database } from "@/integrations/supabase/types";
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
const formatDue = (iso: string | null) => {
  if (!iso) return "";
  if (isToday(iso)) return "Today";
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
};

export const TasksWidget = () => {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);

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
        // Prefer overdue + today, then by priority/order returned.
        const rows = (data ?? []) as unknown as Task[];
        const score = (t: Task) => (isOverdue(t.due_at) ? 0 : isToday(t.due_at) ? 1 : t.due_at ? 2 : 3);
        rows.sort((a, b) => score(a) - score(b));
        setTasks(rows.slice(0, 3));
      }
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [user]);

  const complete = async (task: Task) => {
    setTasks((all) => all.filter((t) => t.id !== task.id));
    const { error } = await supabase.from("tasks").update({
      status: "done",
      completed_at: new Date().toISOString(),
    }).eq("id", task.id);
    if (error) { console.error(error); toast.error("Couldn't update"); return; }
    await awardXp("task_complete", 5, { table: "tasks", id: task.id });
    toast.success("Task complete · +5 XP");
  };

  return (
    <div data-accent="peach" className="paper-cell p-5 h-full min-h-[260px] flex flex-col">
      <WidgetHeader
        icon={ListTodo}
        label="Top tasks"
        right={
          <Link to="/tasks" className="focus-ring rounded-md text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground hover:text-foreground inline-flex items-center gap-1">
            View all <ArrowRight className="h-3 w-3" />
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
          <p className="mt-2 text-sm text-muted-foreground max-w-xs">No open tasks. Add one to keep momentum.</p>
          <Link
            to="/tasks"
            className="mt-2 text-xs font-medium text-foreground hover:opacity-70"
          >
            Add a task →
          </Link>
        </div>
      ) : (
        <ul className="mt-3 divide-y divide-border/60">
          {tasks.map((t) => {
            const overdue = isOverdue(t.due_at);
            return (
              <li key={t.id} className="relative flex items-start gap-3 py-2.5 pl-3">
                {t.subjects && (
                  <span className={`absolute left-0 top-3 bottom-3 w-1 rounded-r ${subjectDot(t.subjects.color)}`} aria-hidden />
                )}
                <Checkbox checked={false} onCheckedChange={() => complete(t)} className="mt-0.5" aria-label="Complete task" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm leading-snug truncate">{t.title}</p>
                  <div className="mt-1 flex items-center gap-2 flex-wrap">
                    {t.subjects && (
                      <span className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
                        <span aria-hidden>{t.subjects.emoji}</span>{t.subjects.name}
                      </span>
                    )}
                    <span className={`h-1.5 w-1.5 rounded-full ${PRIORITY_DOT[t.priority]}`} aria-hidden />
                    <span className="text-[11px] text-muted-foreground capitalize font-mono">{t.priority}</span>
                    {t.due_at && (
                      <span className={`text-[11px] flex items-center gap-1 font-mono ${overdue ? "text-foreground" : "text-muted-foreground"}`}>
                        <Clock className="h-3 w-3" /> {formatDue(t.due_at)}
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
