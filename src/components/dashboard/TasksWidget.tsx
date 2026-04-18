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

type Task = Database["public"]["Tables"]["tasks"]["Row"] & {
  subjects?: { name: string; color: string; emoji: string } | null;
};
type Priority = Database["public"]["Enums"]["task_priority"];

const PRIORITY_DOT: Record<Priority, string> = {
  urgent: "bg-destructive",
  high: "bg-amber-500",
  medium: "bg-primary",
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
    <div className="glass rounded-2xl p-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-medium">
          <ListTodo className="h-4 w-4 text-primary" /> Top tasks
        </div>
        <Link to="/tasks" className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1">
          View all <ArrowRight className="h-3 w-3" />
        </Link>
      </div>

      {loading ? (
        <div className="mt-6 grid place-items-center py-8 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      ) : tasks.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-border py-10 grid place-items-center text-center">
          <Check className="h-6 w-6 text-primary/60" />
          <p className="mt-2 text-sm text-muted-foreground max-w-xs px-4">No open tasks. Add one to keep momentum.</p>
          <Link
            to="/tasks"
            className="mt-3 text-xs font-medium text-primary hover:underline"
          >
            Add a task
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
                    <span className="text-[11px] text-muted-foreground capitalize">{t.priority}</span>
                    {t.due_at && (
                      <span className={`text-[11px] flex items-center gap-1 ${overdue ? "text-destructive" : "text-muted-foreground"}`}>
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
