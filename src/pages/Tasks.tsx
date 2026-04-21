import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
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
import { fetchSubjects, subjectChip, subjectDot, type Subject } from "@/lib/subjects";
import { toast } from "sonner";
import {
  ArrowLeft, Plus, Loader2, MoreHorizontal, Trash2, Pencil,
  Calendar as CalIcon, Flag, ListTodo, CheckCircle2, Clock,
  BookOpen, Filter, LayoutList, Layers,
} from "lucide-react";
import type { Database } from "@/integrations/supabase/types";

type Priority = Database["public"]["Enums"]["task_priority"];
type Task = Database["public"]["Tables"]["tasks"]["Row"];

const PRIORITY_ORDER: Record<Priority, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

const PRIORITY_STYLES: Record<Priority, string> = {
  urgent: "bg-foreground/10 text-foreground border-foreground/30",
  high: "bg-foreground/8 text-foreground border-foreground/20",
  medium: "bg-secondary text-foreground border-border",
  low: "bg-muted text-muted-foreground border-border",
};

const isToday = (iso: string | null) => {
  if (!iso) return false;
  const d = new Date(iso);
  const n = new Date();
  return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
};
const isOverdue = (iso: string | null) => !!iso && new Date(iso).getTime() < Date.now() && !isToday(iso);

const useFormatDue = () => {
  const { t, i18n } = useTranslation();
  return (iso: string | null) => {
    if (!iso) return "";
    const d = new Date(iso);
    const n = new Date();
    const sameDay = d.toDateString() === n.toDateString();
    const tomorrow = new Date(n); tomorrow.setDate(n.getDate() + 1);
    const yesterday = new Date(n); yesterday.setDate(n.getDate() - 1);
    if (sameDay) return t("pages.tasks.due_relative.today");
    if (d.toDateString() === tomorrow.toDateString()) return t("pages.tasks.due_relative.tomorrow");
    if (d.toDateString() === yesterday.toDateString()) return t("pages.tasks.due_relative.yesterday");
    return d.toLocaleDateString(i18n.language || undefined, { month: "short", day: "numeric" });
  };
};

/** "all" → show every task. null → no subject. uuid → that subject only. */
type SubjectFilter = "all" | "none" | string;
type GroupMode = "date" | "subject";

const TasksPage = () => {
  const { user } = useAuth();
  const { t } = useTranslation();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [newTitle, setNewTitle] = useState("");
  const [newPriority, setNewPriority] = useState<Priority>("medium");
  const [newDue, setNewDue] = useState<Date | undefined>();
  const [newSubjectId, setNewSubjectId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");

  const [subjectFilter, setSubjectFilter] = useState<SubjectFilter>("all");
  const [groupMode, setGroupMode] = useState<GroupMode>("date");

  // Fast subject lookup for rows.
  const subjectById = useMemo(() => {
    const m = new Map<string, Subject>();
    subjects.forEach((s) => m.set(s.id, s));
    return m;
  }, [subjects]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const [{ data: tdata, error: terr }, subs] = await Promise.all([
        supabase
          .from("tasks")
          .select("*")
          .order("status", { ascending: true })
          .order("due_at", { ascending: true, nullsFirst: false })
          .order("created_at", { ascending: false }),
        fetchSubjects(),
      ]);
      if (cancelled) return;
      if (terr) { console.error(terr); toast.error(t("pages.tasks.toasts.loadFailed")); }
      else setTasks((tdata ?? []) as Task[]);
      setSubjects(subs);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [user]);

  // Apply the subject filter before any grouping.
  const visibleTasks = useMemo(() => {
    if (subjectFilter === "all") return tasks;
    if (subjectFilter === "none") return tasks.filter((t) => !t.subject_id);
    return tasks.filter((t) => t.subject_id === subjectFilter);
  }, [tasks, subjectFilter]);

  const sortOpen = (a: Task, b: Task) => {
    const p = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
    if (p !== 0) return p;
    const ad = a.due_at ? new Date(a.due_at).getTime() : Number.POSITIVE_INFINITY;
    const bd = b.due_at ? new Date(b.due_at).getTime() : Number.POSITIVE_INFINITY;
    return ad - bd;
  };

  const dateGroups = useMemo(() => {
    const overdue: Task[] = [];
    const today: Task[] = [];
    const upcoming: Task[] = [];
    const someday: Task[] = [];
    const done: Task[] = [];
    for (const t of visibleTasks) {
      if (t.status === "done") { done.push(t); continue; }
      if (isOverdue(t.due_at)) overdue.push(t);
      else if (isToday(t.due_at)) today.push(t);
      else if (t.due_at) upcoming.push(t);
      else someday.push(t);
    }
    [overdue, today, upcoming, someday].forEach((g) => g.sort(sortOpen));
    done.sort((a, b) => new Date(b.completed_at ?? b.updated_at).getTime() - new Date(a.completed_at ?? a.updated_at).getTime());
    return { overdue, today, upcoming, someday, done };
  }, [visibleTasks]);

  const subjectGroups = useMemo(() => {
    // Map subject_id (or "none") → tasks (open + done in one bucket so the
    // user sees full subject context). Keep order: configured subject order,
    // then "No subject" last.
    const open = new Map<string, Task[]>();
    const done: Task[] = [];
    for (const t of visibleTasks) {
      if (t.status === "done") { done.push(t); continue; }
      const key = t.subject_id ?? "__none__";
      const arr = open.get(key) ?? [];
      arr.push(t);
      open.set(key, arr);
    }
    open.forEach((arr) => arr.sort(sortOpen));
    done.sort((a, b) => new Date(b.completed_at ?? b.updated_at).getTime() - new Date(a.completed_at ?? a.updated_at).getTime());

    const ordered: { key: string; subject: Subject | null; tasks: Task[] }[] = [];
    subjects.forEach((s) => {
      const arr = open.get(s.id);
      if (arr && arr.length) ordered.push({ key: s.id, subject: s, tasks: arr });
    });
    const noneArr = open.get("__none__");
    if (noneArr && noneArr.length) ordered.push({ key: "__none__", subject: null, tasks: noneArr });
    return { groups: ordered, done };
  }, [visibleTasks, subjects]);

  const openCount = visibleTasks.filter((t) => t.status !== "done").length;

  const createTask = async () => {
    const title = newTitle.trim();
    if (!title || !user) return;
    setCreating(true);
    const optimistic: Task = {
      id: `tmp-${crypto.randomUUID()}`,
      user_id: user.id,
      subject_id: newSubjectId,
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
    // Keep newSubjectId so a user adding several tasks for one subject doesn't
    // have to re-pick it every time. Reset it explicitly below if filtering.
    const { data, error } = await supabase
      .from("tasks")
      .insert({
        user_id: user.id,
        title,
        priority: newPriority,
        due_at: optimistic.due_at,
        subject_id: newSubjectId,
      })
      .select("*")
      .single();
    setCreating(false);
    if (error || !data) {
      console.error(error);
      setTasks((t) => t.filter((x) => x.id !== optimistic.id));
      toast.error(t("pages.tasks.toasts.addFailed"));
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
      setTasks((all) => all.map((t) => (t.id === task.id ? task : t)));
      toast.error(t("pages.tasks.toasts.updateFailed"));
      return;
    }
    if (becomingDone) {
      await awardXp("task_complete", 5, { table: "tasks", id: task.id });
      toast.success(t("pages.tasks.toasts.complete"));
    }
  };

  const setPriority = async (task: Task, priority: Priority) => {
    setTasks((all) => all.map((t) => (t.id === task.id ? { ...t, priority } : t)));
    const { error } = await supabase.from("tasks").update({ priority }).eq("id", task.id);
    if (error) { console.error(error); toast.error(t("pages.tasks.toasts.priorityFailed")); }
  };

  const setDueAt = async (task: Task, date: Date | undefined) => {
    const due_at = date ? date.toISOString() : null;
    setTasks((all) => all.map((t) => (t.id === task.id ? { ...t, due_at } : t)));
    const { error } = await supabase.from("tasks").update({ due_at }).eq("id", task.id);
    if (error) { console.error(error); toast.error(t("pages.tasks.toasts.dueFailed")); }
  };

  const setSubject = async (task: Task, subject_id: string | null) => {
    setTasks((all) => all.map((t) => (t.id === task.id ? { ...t, subject_id } : t)));
    const { error } = await supabase.from("tasks").update({ subject_id }).eq("id", task.id);
    if (error) { console.error(error); toast.error(t("pages.tasks.toasts.subjectFailed")); }
  };

  const deleteTask = async (task: Task) => {
    const prev = tasks;
    setTasks((all) => all.filter((t) => t.id !== task.id));
    const { error } = await supabase.from("tasks").delete().eq("id", task.id);
    if (error) {
      console.error(error);
      setTasks(prev);
      toast.error(t("pages.tasks.toasts.deleteFailed"));
    }
  };

  const startEdit = (task: Task) => { setEditingId(task.id); setEditTitle(task.title); };
  const saveEdit = async (task: Task) => {
    const title = editTitle.trim();
    setEditingId(null);
    if (!title || title === task.title) return;
    setTasks((all) => all.map((t) => (t.id === task.id ? { ...t, title } : t)));
    const { error } = await supabase.from("tasks").update({ title }).eq("id", task.id);
    if (error) { console.error(error); toast.error(t("pages.tasks.toasts.renameFailed")); }
  };

  const rowProps = {
    onToggle: toggleComplete,
    onDelete: deleteTask,
    onSetPriority: setPriority,
    onSetDue: setDueAt,
    onSetSubject: setSubject,
    subjects,
    subjectById,
    editingId, editTitle, setEditTitle, startEdit, saveEdit,
  };

  return (
    <main className="min-h-screen">

      <section className="container pt-8 pb-4 animate-fade-up">
        <div className="flex items-end justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight flex items-center gap-3">
              <ListTodo className="h-7 w-7 text-foreground" /> {t("pages.tasks.title")}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {openCount === 0 ? t("pages.tasks.inboxZero") : t("pages.tasks.openCount", { count: openCount })}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <SubjectFilterMenu
              subjects={subjects}
              value={subjectFilter}
              onChange={setSubjectFilter}
            />
            <GroupModeToggle value={groupMode} onChange={setGroupMode} />
          </div>
        </div>
      </section>

      {/* Quick add */}
      <section className="container animate-fade-up [animation-delay:80ms]">
        <div className="glass rounded-2xl p-4 flex flex-col sm:flex-row gap-2">
          <Input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !creating) createTask(); }}
            placeholder={t("pages.tasks.addPlaceholder")}
            className="bg-background/60"
          />
          <div className="flex items-center gap-2 flex-wrap">
            <SubjectPicker
              subjects={subjects}
              value={newSubjectId}
              onChange={setNewSubjectId}
            />
            <PriorityPicker value={newPriority} onChange={setNewPriority} />
            <DueDatePicker value={newDue} onChange={setNewDue} />
            <Button onClick={createTask} disabled={!newTitle.trim() || creating} className="rounded-full">
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Plus className="h-4 w-4 mr-1" />{t("pages.tasks.add")}</>}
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
        ) : visibleTasks.length === 0 ? (
          <EmptyState filtered={subjectFilter !== "all"} />
        ) : groupMode === "date" ? (
          <>
            <Group title={t("pages.tasks.groups.overdue")} tone="destructive" tasks={dateGroups.overdue} {...rowProps} />
            <Group title={t("pages.tasks.groups.today")} tasks={dateGroups.today} {...rowProps} />
            <Group title={t("pages.tasks.groups.upcoming")} tasks={dateGroups.upcoming} {...rowProps} />
            <Group title={t("pages.tasks.groups.noDate")} tasks={dateGroups.someday} {...rowProps} />
            <Group title={t("pages.tasks.groups.done")} tasks={dateGroups.done} dim {...rowProps} />
          </>
        ) : (
          <>
            {subjectGroups.groups.map((g) => (
              <Group
                key={g.key}
                title={g.subject ? `${g.subject.emoji} ${g.subject.name}` : t("pages.tasks.noSubject")}
                accentColor={g.subject?.color ?? null}
                tasks={g.tasks}
                {...rowProps}
              />
            ))}
            <Group title={t("pages.tasks.groups.done")} tasks={subjectGroups.done} dim {...rowProps} />
          </>
        )}
      </section>
    </main>
  );
};

/* ---------- Group ---------- */
type RowSharedProps = {
  onToggle: (t: Task) => void;
  onDelete: (t: Task) => void;
  onSetPriority: (t: Task, p: Priority) => void;
  onSetDue: (t: Task, d: Date | undefined) => void;
  onSetSubject: (t: Task, s: string | null) => void;
  subjects: Subject[];
  subjectById: Map<string, Subject>;
  editingId: string | null;
  editTitle: string;
  setEditTitle: (s: string) => void;
  startEdit: (t: Task) => void;
  saveEdit: (t: Task) => void;
};

type GroupProps = RowSharedProps & {
  title: string;
  tasks: Task[];
  tone?: "destructive";
  dim?: boolean;
  accentColor?: string | null;
};
const Group = ({ title, tasks, tone, dim, accentColor, ...row }: GroupProps) => {
  if (tasks.length === 0) return null;
  return (
    <div>
      <div className="flex items-center gap-2 px-1 mb-2">
        {accentColor !== undefined && accentColor !== null && (
          <span className={`h-2 w-2 rounded-full ${subjectDot(accentColor)}`} aria-hidden />
        )}
        <h2 className={`text-[10px] font-medium uppercase tracking-[0.14em] font-mono ${tone === "destructive" ? "text-foreground" : "text-muted-foreground"}`}>{title}</h2>
        <span className="text-[10px] text-muted-foreground tabular-nums font-mono">{tasks.length}</span>
      </div>
      <div className="glass rounded-2xl divide-y divide-border/60">
        {tasks.map((t) => (
          <TaskRow
            key={t.id}
            task={t}
            dim={dim}
            onToggle={() => row.onToggle(t)}
            onDelete={() => row.onDelete(t)}
            onSetPriority={(p) => row.onSetPriority(t, p)}
            onSetDue={(d) => row.onSetDue(t, d)}
            onSetSubject={(s) => row.onSetSubject(t, s)}
            subjects={row.subjects}
            subject={t.subject_id ? row.subjectById.get(t.subject_id) ?? null : null}
            editing={row.editingId === t.id}
            editTitle={row.editTitle}
            setEditTitle={row.setEditTitle}
            startEdit={() => row.startEdit(t)}
            saveEdit={() => row.saveEdit(t)}
          />
        ))}
      </div>
    </div>
  );
};

/* ---------- Row ---------- */
const TaskRow = ({
  task, dim, onToggle, onDelete, onSetPriority, onSetDue, onSetSubject,
  subjects, subject,
  editing, editTitle, setEditTitle, startEdit, saveEdit,
}: {
  task: Task;
  dim?: boolean;
  onToggle: () => void;
  onDelete: () => void;
  onSetPriority: (p: Priority) => void;
  onSetDue: (d: Date | undefined) => void;
  onSetSubject: (s: string | null) => void;
  subjects: Subject[];
  subject: Subject | null;
  editing: boolean;
  editTitle: string;
  setEditTitle: (s: string) => void;
  startEdit: () => void;
  saveEdit: () => void;
}) => {
  const { t } = useTranslation();
  const formatDue = useFormatDue();
  const overdue = task.status !== "done" && isOverdue(task.due_at);
  // Left edge accent in the subject color makes rows scannable at a glance.
  const accent = subject ? subjectDot(subject.color) : "bg-transparent";

  return (
    <div className={`group relative flex items-start gap-3 p-3 sm:px-4 transition ${dim ? "opacity-70" : ""}`}>
      <span className={`absolute left-0 top-2 bottom-2 w-1 rounded-r ${accent}`} aria-hidden />
      <Checkbox
        checked={task.status === "done"}
        onCheckedChange={onToggle}
        className="mt-1 ml-1"
        aria-label={task.status === "done" ? t("pages.tasks.row.markNotDone") : t("pages.tasks.row.markDone")}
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
          {subject && (
            <span className={`text-[10px] uppercase tracking-wide font-medium px-1.5 py-0.5 rounded-md border inline-flex items-center gap-1 ${subjectChip(subject.color)}`}>
              <span aria-hidden>{subject.emoji}</span>
              {subject.name}
            </span>
          )}
          <span className={`text-[10px] uppercase tracking-wide font-medium px-1.5 py-0.5 rounded-md border ${PRIORITY_STYLES[task.priority]}`}>
            {t(`pages.tasks.priority.${task.priority}`)}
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
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuLabel>{t("pages.tasks.row.subject")}</DropdownMenuLabel>
          <DropdownMenuItem onClick={() => onSetSubject(null)}>
            <span className="h-2 w-2 rounded-full bg-muted-foreground/40 mr-2" /> {t("pages.tasks.noSubject")}
          </DropdownMenuItem>
          {subjects.map((s) => (
            <DropdownMenuItem key={s.id} onClick={() => onSetSubject(s.id)}>
              <span className={`h-2 w-2 rounded-full mr-2 ${subjectDot(s.color)}`} />
              <span className="mr-1.5">{s.emoji}</span>{s.name}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuLabel>{t("pages.tasks.row.priority")}</DropdownMenuLabel>
          {(["urgent", "high", "medium", "low"] as Priority[]).map((p) => (
            <DropdownMenuItem key={p} onClick={() => onSetPriority(p)}>
              <Flag className="h-3.5 w-3.5 mr-2" /> {t(`pages.tasks.priority.${p}`)}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={startEdit}><Pencil className="h-3.5 w-3.5 mr-2" />{t("pages.tasks.row.rename")}</DropdownMenuItem>
          <DropdownMenuItem onClick={() => onSetDue(undefined)}><CalIcon className="h-3.5 w-3.5 mr-2" />{t("pages.tasks.row.clearDue")}</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={onDelete} className="text-destructive focus:text-destructive">
            <Trash2 className="h-3.5 w-3.5 mr-2" />{t("pages.tasks.row.delete")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
};

/* ---------- Pickers ---------- */
const PriorityPicker = ({ value, onChange }: { value: Priority; onChange: (p: Priority) => void }) => {
  const { t } = useTranslation();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="rounded-full">
          <Flag className="h-3.5 w-3.5 mr-1.5" />{t(`pages.tasks.priority.${value}`)}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {(["urgent", "high", "medium", "low"] as Priority[]).map((p) => (
          <DropdownMenuItem key={p} onClick={() => onChange(p)}>{t(`pages.tasks.priority.${p}`)}</DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

const SubjectPicker = ({
  subjects, value, onChange,
}: {
  subjects: Subject[];
  value: string | null;
  onChange: (s: string | null) => void;
}) => {
  const { t } = useTranslation();
  const selected = value ? subjects.find((s) => s.id === value) ?? null : null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="rounded-full">
          {selected ? (
            <>
              <span className={`h-2 w-2 rounded-full mr-1.5 ${subjectDot(selected.color)}`} />
              <span className="mr-1">{selected.emoji}</span>
              <span className="truncate max-w-[8rem]">{selected.name}</span>
            </>
          ) : (
            <><BookOpen className="h-3.5 w-3.5 mr-1.5" />{t("pages.tasks.subject")}</>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem onClick={() => onChange(null)}>
          <span className="h-2 w-2 rounded-full bg-muted-foreground/40 mr-2" /> {t("pages.tasks.noSubject")}
        </DropdownMenuItem>
        {subjects.length === 0 ? (
          <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
            {t("pages.tasks.subjectsHint")}
          </DropdownMenuLabel>
        ) : (
          subjects.map((s) => (
            <DropdownMenuItem key={s.id} onClick={() => onChange(s.id)}>
              <span className={`h-2 w-2 rounded-full mr-2 ${subjectDot(s.color)}`} />
              <span className="mr-1.5">{s.emoji}</span>{s.name}
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

const SubjectFilterMenu = ({
  subjects, value, onChange,
}: {
  subjects: Subject[];
  value: SubjectFilter;
  onChange: (v: SubjectFilter) => void;
}) => {
  const { t } = useTranslation();
  const label =
    value === "all" ? t("pages.tasks.allSubjects") :
    value === "none" ? t("pages.tasks.noSubject") :
    subjects.find((s) => s.id === value)?.name ?? t("pages.tasks.filter");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="rounded-full">
          <Filter className="h-3.5 w-3.5 mr-1.5" /> {label}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem onClick={() => onChange("all")}>{t("pages.tasks.allSubjects")}</DropdownMenuItem>
        <DropdownMenuItem onClick={() => onChange("none")}>
          <span className="h-2 w-2 rounded-full bg-muted-foreground/40 mr-2" /> {t("pages.tasks.noSubject")}
        </DropdownMenuItem>
        {subjects.length > 0 && <DropdownMenuSeparator />}
        {subjects.map((s) => (
          <DropdownMenuItem key={s.id} onClick={() => onChange(s.id)}>
            <span className={`h-2 w-2 rounded-full mr-2 ${subjectDot(s.color)}`} />
            <span className="mr-1.5">{s.emoji}</span>{s.name}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

const GroupModeToggle = ({ value, onChange }: { value: GroupMode; onChange: (v: GroupMode) => void }) => {
  const { t } = useTranslation();
  return (
    <div className="inline-flex rounded-full border border-border p-0.5 bg-background/60">
      <button
        onClick={() => onChange("date")}
        className={`h-8 px-3 inline-flex items-center gap-1.5 rounded-full text-xs transition ${
          value === "date" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
        }`}
        aria-pressed={value === "date"}
      >
        <LayoutList className="h-3.5 w-3.5" /> {t("pages.tasks.groupDate")}
      </button>
      <button
        onClick={() => onChange("subject")}
        className={`h-8 px-3 inline-flex items-center gap-1.5 rounded-full text-xs transition ${
          value === "subject" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
        }`}
        aria-pressed={value === "subject"}
      >
        <Layers className="h-3.5 w-3.5" /> {t("pages.tasks.groupSubject")}
      </button>
    </div>
  );
};

const DueDatePicker = ({ value, onChange }: { value: Date | undefined; onChange: (d: Date | undefined) => void }) => {
  const { t } = useTranslation();
  const formatDue = useFormatDue();
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="rounded-full">
          <CalIcon className="h-3.5 w-3.5 mr-1.5" />
          {value ? formatDue(value.toISOString()) : t("pages.tasks.due")}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-auto p-0">
        <Calendar mode="single" selected={value} onSelect={onChange} initialFocus className="p-3 pointer-events-auto" />
        {value && (
          <div className="p-2 border-t border-border">
            <Button variant="ghost" size="sm" className="w-full" onClick={() => onChange(undefined)}>{t("pages.tasks.clear")}</Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
};

/* ---------- Empty ---------- */
const EmptyState = ({ filtered }: { filtered?: boolean }) => {
  const { t } = useTranslation();
  return (
    <div className="glass rounded-2xl p-10 grid place-items-center text-center">
      <CheckCircle2 className="h-10 w-10 text-primary/60" />
      <p className="mt-3 font-medium">
        {filtered ? t("pages.tasks.empty.filteredTitle") : t("pages.tasks.empty.title")}
      </p>
      <p className="mt-1 text-sm text-muted-foreground max-w-sm">
        {filtered ? t("pages.tasks.empty.filteredDesc") : t("pages.tasks.empty.desc")}
      </p>
    </div>
  );
};

export default TasksPage;
