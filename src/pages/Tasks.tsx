import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { ThemeToggle } from "@/components/ThemeToggle";
import { GlobalSearch } from "@/components/GlobalSearch";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { awardXp } from "@/lib/xp";
import { toast } from "sonner";
import {
  ArrowLeft, Plus, Loader2, MoreHorizontal, Trash2, Pencil,
  Calendar as CalIcon, Flag, ListTodo, CheckCircle2, Clock,
} from "lucide-react";
import type { Database } from "@/integrations/supabase/types";

type Priority = Database["public"]["Enums"]["task_priority"];
type Status = Database["public"]["Enums"]["task_status"];
type Task = Database["public"]["Tables"]["tasks"]["Row"];

const PRIORITY_ORDER: Record<Priority, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

const PRIORITY_STYLES: Record<Priority, string> = {
  urgent: "bg-destructive/10 text-destructive border-destructive/30",
  high: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30",
  medium: "bg-primary/10 text-primary border-primary/30",
  low: "bg-muted text-muted-foreground border-border",
};

const isToday = (iso: string | null) => {
  if (!iso) return false;
  const d = new Date(iso);
  const n = new Date();
  return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
};
const isOverdue = (iso: string | null) => !!iso && new Date(iso).getTime() < Date.now() && !isToday(iso);

const formatDue = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  const n = new Date();
  const sameDay = d.toDateString() === n.toDateString();
  const tomorrow = new Date(n); tomorrow.setDate(n.getDate() + 1);
  const yesterday = new Date(n); yesterday.setDate(n.getDate() - 1);
  if (sameDay) return "Today";
  if (d.toDateString() === tomorrow.toDateString()) return "Tomorrow";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
};

const TasksPage = () => {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [newTitle, setNewTitle] = useState("");
  const [newPriority, setNewPriority] = useState<Priority>("medium");
  const [newDue, setNewDue] = useState<Date | undefined>();
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from("tasks")
        .select("*")
        .order("status", { ascending: true })
        .order("due_at", { ascending: true, nullsFirst: false })
        .order("created_at", { ascending: false });
      if (cancelled) return;
      if (error) { console.error(error); toast.error("Couldn't load tasks"); }
      else setTasks((data ?? []) as Task[]);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [user]);

  const groups = useMemo(() => {
    const overdue: Task[] = [];
    const today: Task[] = [];
    const upcoming: Task[] = [];
    const someday: Task[] = [];
    const done: Task[] = [];
    for (const t of tasks) {
      if (t.status === "done") { done.push(t); continue; }
      if (isOverdue(t.due_at)) overdue.push(t);
      else if (isToday(t.due_at)) today.push(t);
      else if (t.due_at) upcoming.push(t);
      else someday.push(t);
    }
    const sortOpen = (a: Task, b: Task) => {
      const p = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
      if (p !== 0) return p;
      const ad = a.due_at ? new Date(a.due_at).getTime() : Number.POSITIVE_INFINITY;
      const bd = b.due_at ? new Date(b.due_at).getTime() : Number.POSITIVE_INFINITY;
      return ad - bd;
    };
    [overdue, today, upcoming, someday].forEach((g) => g.sort(sortOpen));
    done.sort((a, b) => new Date(b.completed_at ?? b.updated_at).getTime() - new Date(a.completed_at ?? a.updated_at).getTime());
    return { overdue, today, upcoming, someday, done };
  }, [tasks]);

  const openCount = tasks.filter((t) => t.status !== "done").length;

  const createTask = async () => {
    const title = newTitle.trim();
    if (!title || !user) return;
    setCreating(true);
    const optimistic: Task = {
      id: `tmp-${crypto.randomUUID()}`,
      user_id: user.id,
      subject_id: null,
      title,
      notes: null,
      due_at: newDue ? newDue.toISOString() : null,
      priority: newPriority,
      status: "todo",
      position: 0,
      completed_at: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    setTasks((t) => [optimistic, ...t]);
    setNewTitle(""); setNewDue(undefined); setNewPriority("medium");
    const { data, error } = await supabase
      .from("tasks")
      .insert({
        user_id: user.id,
        title,
        priority: newPriority,
        due_at: optimistic.due_at,
      })
      .select("*")
      .single();
    setCreating(false);
    if (error || !data) {
      console.error(error);
      setTasks((t) => t.filter((x) => x.id !== optimistic.id));
      toast.error("Couldn't add task");
      return;
    }
    setTasks((t) => t.map((x) => (x.id === optimistic.id ? (data as Task) : x)));
  };

  const toggleComplete = async (task: Task) => {
    const becomingDone = task.status !== "done";
    const next: Partial<Task> = {
      status: becomingDone ? "done" : "todo",
      completed_at: becomingDone ? new Date().toISOString() : null,
    };
    setTasks((all) => all.map((t) => (t.id === task.id ? { ...t, ...next } as Task : t)));
    const { error } = await supabase.from("tasks").update(next).eq("id", task.id);
    if (error) {
      console.error(error);
      // revert
      setTasks((all) => all.map((t) => (t.id === task.id ? task : t)));
      toast.error("Couldn't update task");
      return;
    }
    if (becomingDone) {
      await awardXp("task_complete", 5, { table: "tasks", id: task.id });
      toast.success("Task complete · +5 XP");
    }
  };

  const setPriority = async (task: Task, priority: Priority) => {
    setTasks((all) => all.map((t) => (t.id === task.id ? { ...t, priority } : t)));
    const { error } = await supabase.from("tasks").update({ priority }).eq("id", task.id);
    if (error) { console.error(error); toast.error("Couldn't update priority"); }
  };

  const setDueAt = async (task: Task, date: Date | undefined) => {
    const due_at = date ? date.toISOString() : null;
    setTasks((all) => all.map((t) => (t.id === task.id ? { ...t, due_at } : t)));
    const { error } = await supabase.from("tasks").update({ due_at }).eq("id", task.id);
    if (error) { console.error(error); toast.error("Couldn't update due date"); }
  };

  const deleteTask = async (task: Task) => {
    const prev = tasks;
    setTasks((all) => all.filter((t) => t.id !== task.id));
    const { error } = await supabase.from("tasks").delete().eq("id", task.id);
    if (error) {
      console.error(error);
      setTasks(prev);
      toast.error("Couldn't delete");
    }
  };

  const startEdit = (task: Task) => { setEditingId(task.id); setEditTitle(task.title); };
  const saveEdit = async (task: Task) => {
    const title = editTitle.trim();
    setEditingId(null);
    if (!title || title === task.title) return;
    setTasks((all) => all.map((t) => (t.id === task.id ? { ...t, title } : t)));
    const { error } = await supabase.from("tasks").update({ title }).eq("id", task.id);
    if (error) { console.error(error); toast.error("Couldn't rename"); }
  };

  return (
    <main className="min-h-screen hero-bg">
      <header className="container pt-6">
        <nav className="glass rounded-2xl px-4 py-2.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/dashboard" className="text-muted-foreground hover:text-foreground transition" aria-label="Back to dashboard">
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <Logo />
          </div>
          <div className="flex items-center gap-2">
            <GlobalSearch />
            <ThemeToggle />
          </div>
        </nav>
      </header>

      <section className="container pt-10 pb-4 animate-fade-up">
        <div className="flex items-end justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-3xl md:text-4xl font-semibold tracking-tight flex items-center gap-3">
              <ListTodo className="h-8 w-8 text-primary" /> Tasks
            </h1>
            <p className="mt-2 text-muted-foreground">
              {openCount === 0 ? "Inbox zero. Nice." : `${openCount} open ${openCount === 1 ? "task" : "tasks"}.`}
            </p>
          </div>
        </div>
      </section>

      {/* Quick add */}
      <section className="container animate-fade-up [animation-delay:80ms]">
        <div className="glass rounded-2xl p-3 sm:p-4 flex flex-col sm:flex-row gap-2">
          <Input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !creating) createTask(); }}
            placeholder="Add a task and press Enter…"
            className="bg-background/60"
          />
          <div className="flex items-center gap-2">
            <PriorityPicker value={newPriority} onChange={setNewPriority} />
            <DueDatePicker value={newDue} onChange={setNewDue} />
            <Button onClick={createTask} disabled={!newTitle.trim() || creating} className="rounded-full">
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Plus className="h-4 w-4 mr-1" />Add</>}
            </Button>
          </div>
        </div>
      </section>

      {/* Lists */}
      <section className="container mt-6 pb-16 space-y-6 animate-fade-up [animation-delay:160ms]">
        {loading ? (
          <div className="glass rounded-2xl p-10 grid place-items-center text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : tasks.length === 0 ? (
          <EmptyState />
        ) : (
          <>
            <Group title="Overdue" tone="destructive" tasks={groups.overdue} onToggle={toggleComplete} onDelete={deleteTask} onSetPriority={setPriority} onSetDue={setDueAt} editingId={editingId} editTitle={editTitle} setEditTitle={setEditTitle} startEdit={startEdit} saveEdit={saveEdit} />
            <Group title="Today" tasks={groups.today} onToggle={toggleComplete} onDelete={deleteTask} onSetPriority={setPriority} onSetDue={setDueAt} editingId={editingId} editTitle={editTitle} setEditTitle={setEditTitle} startEdit={startEdit} saveEdit={saveEdit} />
            <Group title="Upcoming" tasks={groups.upcoming} onToggle={toggleComplete} onDelete={deleteTask} onSetPriority={setPriority} onSetDue={setDueAt} editingId={editingId} editTitle={editTitle} setEditTitle={setEditTitle} startEdit={startEdit} saveEdit={saveEdit} />
            <Group title="No date" tasks={groups.someday} onToggle={toggleComplete} onDelete={deleteTask} onSetPriority={setPriority} onSetDue={setDueAt} editingId={editingId} editTitle={editTitle} setEditTitle={setEditTitle} startEdit={startEdit} saveEdit={saveEdit} />
            <Group title="Done" tasks={groups.done} dim onToggle={toggleComplete} onDelete={deleteTask} onSetPriority={setPriority} onSetDue={setDueAt} editingId={editingId} editTitle={editTitle} setEditTitle={setEditTitle} startEdit={startEdit} saveEdit={saveEdit} />
          </>
        )}
      </section>
    </main>
  );
};

/* ---------- Group ---------- */
type GroupProps = {
  title: string;
  tasks: Task[];
  tone?: "destructive";
  dim?: boolean;
  onToggle: (t: Task) => void;
  onDelete: (t: Task) => void;
  onSetPriority: (t: Task, p: Priority) => void;
  onSetDue: (t: Task, d: Date | undefined) => void;
  editingId: string | null;
  editTitle: string;
  setEditTitle: (s: string) => void;
  startEdit: (t: Task) => void;
  saveEdit: (t: Task) => void;
};
const Group = ({ title, tasks, tone, dim, onToggle, onDelete, onSetPriority, onSetDue, editingId, editTitle, setEditTitle, startEdit, saveEdit }: GroupProps) => {
  if (tasks.length === 0) return null;
  return (
    <div>
      <div className="flex items-center gap-2 px-1 mb-2">
        <h2 className={`text-sm font-medium ${tone === "destructive" ? "text-destructive" : "text-muted-foreground"}`}>{title}</h2>
        <span className="text-xs text-muted-foreground">{tasks.length}</span>
      </div>
      <div className="glass rounded-2xl divide-y divide-border/60">
        {tasks.map((t) => (
          <TaskRow
            key={t.id}
            task={t}
            dim={dim}
            onToggle={() => onToggle(t)}
            onDelete={() => onDelete(t)}
            onSetPriority={(p) => onSetPriority(t, p)}
            onSetDue={(d) => onSetDue(t, d)}
            editing={editingId === t.id}
            editTitle={editTitle}
            setEditTitle={setEditTitle}
            startEdit={() => startEdit(t)}
            saveEdit={() => saveEdit(t)}
          />
        ))}
      </div>
    </div>
  );
};

/* ---------- Row ---------- */
const TaskRow = ({
  task, dim, onToggle, onDelete, onSetPriority, onSetDue,
  editing, editTitle, setEditTitle, startEdit, saveEdit,
}: {
  task: Task;
  dim?: boolean;
  onToggle: () => void;
  onDelete: () => void;
  onSetPriority: (p: Priority) => void;
  onSetDue: (d: Date | undefined) => void;
  editing: boolean;
  editTitle: string;
  setEditTitle: (s: string) => void;
  startEdit: () => void;
  saveEdit: () => void;
}) => {
  const overdue = task.status !== "done" && isOverdue(task.due_at);
  return (
    <div className={`group flex items-start gap-3 p-3 sm:px-4 transition ${dim ? "opacity-70" : ""}`}>
      <Checkbox
        checked={task.status === "done"}
        onCheckedChange={onToggle}
        className="mt-1"
        aria-label={task.status === "done" ? "Mark as not done" : "Mark as done"}
      />
      <div className="flex-1 min-w-0">
        {editing ? (
          <input
            autoFocus
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            onBlur={saveEdit}
            onKeyDown={(e) => { if (e.key === "Enter") saveEdit(); if (e.key === "Escape") saveEdit(); }}
            className="w-full bg-transparent border-b border-border focus:border-primary focus:outline-none text-sm py-0.5"
          />
        ) : (
          <button
            onClick={startEdit}
            className={`text-left text-sm leading-snug w-full ${task.status === "done" ? "line-through text-muted-foreground" : "text-foreground"}`}
          >
            {task.title}
          </button>
        )}
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <span className={`text-[10px] uppercase tracking-wide font-medium px-1.5 py-0.5 rounded-md border ${PRIORITY_STYLES[task.priority]}`}>
            {task.priority}
          </span>
          {task.due_at && (
            <span className={`text-xs flex items-center gap-1 ${overdue ? "text-destructive" : "text-muted-foreground"}`}>
              <Clock className="h-3 w-3" /> {formatDue(task.due_at)}
            </span>
          )}
        </div>
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover:opacity-100 focus:opacity-100 transition">
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuLabel>Priority</DropdownMenuLabel>
          {(["urgent", "high", "medium", "low"] as Priority[]).map((p) => (
            <DropdownMenuItem key={p} onClick={() => onSetPriority(p)}>
              <Flag className="h-3.5 w-3.5 mr-2" /> {p[0].toUpperCase() + p.slice(1)}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={startEdit}><Pencil className="h-3.5 w-3.5 mr-2" />Rename</DropdownMenuItem>
          <DropdownMenuItem onClick={() => onSetDue(undefined)}><CalIcon className="h-3.5 w-3.5 mr-2" />Clear due date</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={onDelete} className="text-destructive focus:text-destructive">
            <Trash2 className="h-3.5 w-3.5 mr-2" />Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
};

/* ---------- Pickers ---------- */
const PriorityPicker = ({ value, onChange }: { value: Priority; onChange: (p: Priority) => void }) => (
  <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button variant="outline" size="sm" className="rounded-full">
        <Flag className="h-3.5 w-3.5 mr-1.5" />{value}
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end">
      {(["urgent", "high", "medium", "low"] as Priority[]).map((p) => (
        <DropdownMenuItem key={p} onClick={() => onChange(p)}>{p}</DropdownMenuItem>
      ))}
    </DropdownMenuContent>
  </DropdownMenu>
);

const DueDatePicker = ({ value, onChange }: { value: Date | undefined; onChange: (d: Date | undefined) => void }) => (
  <Popover>
    <PopoverTrigger asChild>
      <Button variant="outline" size="sm" className="rounded-full">
        <CalIcon className="h-3.5 w-3.5 mr-1.5" />
        {value ? formatDue(value.toISOString()) : "Due"}
      </Button>
    </PopoverTrigger>
    <PopoverContent align="end" className="w-auto p-0">
      <Calendar mode="single" selected={value} onSelect={onChange} initialFocus />
      {value && (
        <div className="p-2 border-t border-border">
          <Button variant="ghost" size="sm" className="w-full" onClick={() => onChange(undefined)}>Clear</Button>
        </div>
      )}
    </PopoverContent>
  </Popover>
);

/* ---------- Empty ---------- */
const EmptyState = () => (
  <div className="glass rounded-2xl p-10 grid place-items-center text-center">
    <CheckCircle2 className="h-10 w-10 text-primary/60" />
    <p className="mt-3 font-medium">No tasks yet</p>
    <p className="mt-1 text-sm text-muted-foreground max-w-sm">
      Capture what you need to study, what's due, and the small wins. They'll appear here grouped by date.
    </p>
  </div>
);

export default TasksPage;
