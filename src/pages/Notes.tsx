import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  Plus,
  BookOpen,
  FileText,
  Sparkles,
  Loader2,
  Image as ImageIcon,
  Mic,
  Link as LinkIcon,
  Video as VideoIcon,
  PanelLeft,
  MessageSquare,
  Wand2,
  Keyboard,
  Settings2,
  Target,
  BookOpenCheck,
} from "lucide-react";
import { NewSubjectDialog } from "@/components/notes/NewSubjectDialog";
import type { Note, StudyMode } from "@/components/notes/NoteViewer";
import type { NotesMode } from "@/components/notes/ModePickerDialog";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { ResizablePanelGroup, ResizablePanel, ResizableHandle } from "@/components/ui/resizable";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useNotesShortcuts } from "@/hooks/useNotesShortcuts";
import {
  findActionForKey,
  SHORTCUT_GROUPS,
  SHORTCUT_META,
  type ShortcutAction,
} from "@/lib/notesShortcuts";
import { cacheNote, getCachedNote, getCachedNotes, removeCachedNote } from "@/lib/offlineNotesCache";
import { cn } from "@/lib/utils";

const NewNoteDialog = lazy(() => import("@/components/notes/NewNoteDialog").then((module) => ({ default: module.NewNoteDialog })));
const TopicQuizDialog = lazy(() => import("@/components/notes/TopicQuizDialog").then((module) => ({ default: module.TopicQuizDialog })));
const NoteViewer = lazy(() => import("@/components/notes/NoteViewer").then((module) => ({ default: module.NoteViewer })));
const ModePickerDialog = lazy(() => import("@/components/notes/ModePickerDialog").then((module) => ({ default: module.ModePickerDialog })));
const StudySessionPicker = lazy(() => import("@/components/notes/StudySessionPicker").then((module) => ({ default: module.StudySessionPicker })));
const StudyWorkspace = lazy(() => import("@/components/notes/StudyWorkspace").then((module) => ({ default: module.StudyWorkspace })));

type Subject = { id: string; name: string; emoji: string };
type NoteListItem = {
  id: string;
  title: string;
  source_type: Note["source_type"];
  updated_at: string;
  summary: string | null;
  subject_id: string | null;
};

const toListItems = (items: ReturnType<typeof getCachedNotes>): NoteListItem[] =>
  items.map((note) => ({
    id: note.id,
    title: note.title,
    source_type: note.source_type,
    updated_at: note.updated_at ?? note.cached_at,
    summary: note.summary,
    subject_id: note.subject_id ?? null,
  }));

const Notes = () => {
  const { user } = useAuth();
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [activeSubject, setActiveSubject] = useState<string | "all">("all");
  const [notes, setNotes] = useState<NoteListItem[]>([]);
  const [activeNote, setActiveNote] = useState<Note | null>(null);
  const [loadingNote, setLoadingNote] = useState(false);

  const [newSubjectOpen, setNewSubjectOpen] = useState(false);
  const [newNoteOpen, setNewNoteOpen] = useState(false);
  const [topicQuizOpen, setTopicQuizOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);

  // ----- Mode picker / Study session state -----
  // First-visit modal asks "Browse vs Study"; after that, the user toggles
  // from the header. We persist the choice for the session only so the modal
  // doesn't keep nagging mid-session, but each new session starts fresh.
  const SESSION_KEY = "studentos.notes.modeChosen";
  const [mode, setMode] = useState<NotesMode>("browse");
  const [modePickerOpen, setModePickerOpen] = useState(false);
  // Study sub-state: "picker" → user is choosing notes; "session" → workspace open.
  const [studyStage, setStudyStage] = useState<"picker" | "session">("picker");
  const [sessionNoteIds, setSessionNoteIds] = useState<string[]>([]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const chosen = sessionStorage.getItem(SESSION_KEY);
    if (!chosen) setModePickerOpen(true);
  }, []);

  const chooseMode = (m: NotesMode) => {
    setMode(m);
    setModePickerOpen(false);
    if (typeof window !== "undefined") sessionStorage.setItem(SESSION_KEY, m);
    if (m === "study") setStudyStage("picker");
  };

  // User's customizable keyboard bindings (synced via profile).
  const { bindings } = useNotesShortcuts();

  // Per-note study mode (Standard / Active recall / Spaced rep / Feynman / Blurting)
  const [studyMode, setStudyMode] = useState<StudyMode>("standard");
  // Bumping this nudges the right-column outputs panel to remount and switch tab.
  const [outputsNonce, setOutputsNonce] = useState(0);

  // Initial load — subjects + notes
  useEffect(() => {
    if (!user) return;
    (async () => {
      setLoading(true);
      const [{ data: s }, { data: n, error: notesError }] = await Promise.all([
        supabase.from("subjects").select("id, name, emoji").order("created_at", { ascending: true }),
        supabase
          .from("notes")
          .select("id, title, source_type, updated_at, summary, subject_id")
          .order("updated_at", { ascending: false }),
      ]);
      setSubjects((s as Subject[]) ?? []);
      const liveNotes = (n as NoteListItem[]) ?? [];
      setNotes(notesError ? toListItems(getCachedNotes(user.id)) : liveNotes);
      setLoading(false);
    })();
  }, [user]);

  const visibleNotes = useMemo(() => notes, [notes]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      let q = supabase
        .from("notes")
        .select("id, title, source_type, updated_at, summary, subject_id")
        .order("updated_at", { ascending: false });
      if (activeSubject === "unfiled") q = q.is("subject_id", null);
      else if (activeSubject !== "all") q = q.eq("subject_id", activeSubject);
      const { data, error } = await q;
      const cached = toListItems(getCachedNotes(user.id));
      const filteredCached = activeSubject === "unfiled"
        ? cached.filter((note) => !note.subject_id)
        : activeSubject === "all"
          ? cached
          : cached.filter((note) => note.subject_id === activeSubject);
      setNotes(error ? filteredCached : ((data as NoteListItem[]) ?? []));
    })();
  }, [activeSubject, user]);

  const openNote = async (id: string) => {
    setLoadingNote(true);
    setActiveNote(null);
    setStudyMode("standard");
    const { data, error } = await supabase
      .from("notes")
      .select("id, title, content, source_type, file_path, file_name, summary, study_mode, subject_id")
      .eq("id", id)
      .maybeSingle();
    setLoadingNote(false);
    if (error || !data) {
      const cached = getCachedNote(user?.id, id);
      if (!cached) return toast.error(error?.message ?? t("pages.notes.openError"));
      setActiveNote(cached);
      toast.message("Opened saved copy", { description: "Live sync will resume when your connection is back." });
      setNavOpen(false);
      return;
    }
    setActiveNote(data as Note);
    cacheNote(user?.id, data as Note & { updated_at?: string | null });
    // Restore the user's last-picked technique for this note (defaults to "standard").
    const saved = (data as { study_mode?: string }).study_mode;
    const valid: StudyMode[] = ["standard", "active_recall", "spaced_repetition", "feynman", "blurting"];
    setStudyMode((valid as string[]).includes(saved ?? "") ? (saved as StudyMode) : "standard");
    setNavOpen(false); // close drawer on mobile after pick
  };

  // Auto-open note from ?note=<id> query param
  useEffect(() => {
    const noteId = searchParams.get("note");
    if (noteId && user && (!activeNote || activeNote.id !== noteId)) {
      openNote(noteId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, user]);

  // Auto-start a study output (flashcards / mcq / open) once the requested note is loaded.
  // Used by the Study Plan "Do now" button: /notes?note=<id>&autostart=flashcards
  useEffect(() => {
    const auto = searchParams.get("autostart");
    if (!auto || !activeNote) return;
    const wantedNote = searchParams.get("note");
    if (wantedNote && activeNote.id !== wantedNote) return;
    const valid = ["flashcards", "mcq", "open", "mindmap", "table"] as const;
    if (!(valid as readonly string[]).includes(auto)) return;
    handleRequestOutput(auto as (typeof valid)[number]);
    // Clear the param so it doesn't re-fire when the user navigates within Notes.
    const next = new URLSearchParams(searchParams);
    next.delete("autostart");
    window.history.replaceState({}, "", `${window.location.pathname}?${next.toString()}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeNote?.id, searchParams]);

  const handleNoteCreated = async (id: string) => {
    const { data } = await supabase
      .from("notes")
      .select("id, title, source_type, updated_at, summary, subject_id")
      .order("updated_at", { ascending: false });
    setNotes((data as NoteListItem[]) ?? []);
    openNote(id);
  };

  const handleSubjectCreated = (id: string) => {
    supabase
      .from("subjects")
      .select("id, name, emoji")
      .order("created_at", { ascending: true })
      .then(({ data }) => setSubjects((data as Subject[]) ?? []));
    setActiveSubject(id);
  };

  const onNoteUpdated = (n: Note) => {
    setActiveNote(n);
    setNotes((prev) => prev.map((p) => (p.id === n.id ? { ...p, summary: n.summary, subject_id: n.subject_id ?? null } : p)));
    cacheNote(user?.id, n);
  };
  const onNoteDeleted = (id: string) => {
    setActiveNote(null);
    setNotes((prev) => prev.filter((p) => p.id !== id));
    removeCachedNote(user?.id, id);
  };

  // Quick action from center → switch outputs to a specific tab.
  const handleRequestOutput = (m: "flashcards" | "mcq" | "open" | "mindmap" | "table") => {
    if (m === "flashcards") setStudyMode("spaced_repetition");
    else if (m === "mcq") setStudyMode("active_recall");
    else if (m === "open") setStudyMode("feynman");
    else setStudyMode("standard");
    setOutputsNonce((n) => n + 1);
    toast.success(`Opened ${m === "mcq" ? "quiz" : m} on the right →`);
  };

  const moveNoteToSubject = async (noteId: string, subjectId: string | null) => {
    const previousNotes = notes;
    const previousActive = activeNote;
    setNotes((prev) => prev.map((note) => (note.id === noteId ? { ...note, subject_id: subjectId } : note)));
    setActiveNote((prev) => (prev?.id === noteId ? { ...prev, subject_id: subjectId } : prev));
    const { error } = await supabase.from("notes").update({ subject_id: subjectId }).eq("id", noteId);
    if (error) {
      setNotes(previousNotes);
      setActiveNote(previousActive);
      toast.error(error.message);
      return;
    }
    const folder = subjectId ? subjects.find((subject) => subject.id === subjectId)?.name : "Unfiled";
    toast.success(`Moved to ${folder ?? "folder"}`);
  };

  // Persist study mode whenever the user changes it for the active note.
  // Skips the initial render where studyMode is just being restored from the row.
  useEffect(() => {
    if (!activeNote) return;
    // No-op if the note already has this mode (e.g. right after openNote loaded it).
    const noteAny = activeNote as Note & { study_mode?: string };
    if (noteAny.study_mode === studyMode) return;
    const noteId = activeNote.id;
    supabase
      .from("notes")
      .update({ study_mode: studyMode })
      .eq("id", noteId)
      .then(({ error }) => {
        if (error) {
          console.error("save study_mode:", error);
          return;
        }
        // Mirror back onto the in-memory note so we don't re-save on next render.
        setActiveNote((prev) => (prev && prev.id === noteId ? ({ ...prev, study_mode: studyMode } as Note) : prev));
      });
  }, [studyMode, activeNote]);

  // Keyboard shortcuts — driven by the user's saved bindings.
  // Only when a note is open and the user isn't typing in a field.
  useEffect(() => {
    if (!activeNote) return;
    const isTypingTarget = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      return (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        el.isContentEditable
      );
    };

    const runAction = (action: ShortcutAction) => {
      switch (action) {
        case "mode_standard":          setStudyMode("standard"); return;
        case "mode_active_recall":     setStudyMode("active_recall"); return;
        case "mode_spaced_repetition": setStudyMode("spaced_repetition"); return;
        case "mode_feynman":           setStudyMode("feynman"); return;
        case "mode_blurting":          setStudyMode("blurting"); return;
        case "gen_quiz":               handleRequestOutput("mcq"); return;
        case "gen_flashcards":         handleRequestOutput("flashcards"); return;
        case "gen_mindmap":            handleRequestOutput("mindmap"); return;
        case "summarize":
          window.dispatchEvent(
            new CustomEvent("notes:summarize", { detail: { noteId: activeNote.id } }),
          );
          return;
        case "focus_chat": {
          const input = document.querySelector<HTMLTextAreaElement>("[data-note-chat-input]");
          input?.focus();
          return;
        }
      }
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      // "focus_chat" is special: it should fire even from inside other inputs
      // (so users can jump to the tutor without first clicking out).
      const focusChat = bindings.focus_chat;
      if (focusChat?.enabled && focusChat.key && e.key === focusChat.key) {
        const input = document.querySelector<HTMLTextAreaElement>("[data-note-chat-input]");
        if (input && document.activeElement !== input) {
          e.preventDefault();
          input.focus();
          return;
        }
      }

      if (isTypingTarget(e.target)) return;

      const action = findActionForKey(e.key, bindings);
      if (!action) return;
      e.preventDefault();
      runAction(action);
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeNote?.id, bindings]);

  // ----- Subject + Notes column (used in both desktop sidebar and mobile drawer) -----
  const SubjectsList = (
    <aside className="glass rounded-2xl p-4 flex flex-col min-h-0 h-full">
      <div className="flex items-center justify-between px-1 pb-3">
        <h2 className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground font-mono">
          Folders
        </h2>
        <Button
          size="icon"
          variant="ghost"
          className="h-7 w-7 rounded-full hover:bg-foreground/5"
          onClick={() => setNewSubjectOpen(true)}
          aria-label="New folder"
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>
      <div className="space-y-1 overflow-y-auto no-scrollbar flex-1 min-h-0 pr-0.5">
        <SubjectButton
          active={activeSubject === "all"}
          onClick={() => setActiveSubject("all")}
          emoji="🗂️"
          name="All notes"
        />
        <SubjectButton
          active={activeSubject === "unfiled"}
          onClick={() => setActiveSubject("unfiled")}
          emoji="📥"
          name="Unfiled"
        />
        {subjects.map((s) => (
          <SubjectButton
            key={s.id}
            active={activeSubject === s.id}
            onClick={() => setActiveSubject(s.id)}
            emoji={s.emoji}
            name={s.name}
          />
        ))}
        {!loading && subjects.length === 0 && (
          <p className="text-xs text-muted-foreground px-2 pt-2">
            {t("pages.notes.noSubjectsYet")}
          </p>
        )}
      </div>
    </aside>
  );

  const NotesList = (
    <section className="glass rounded-2xl p-4 flex flex-col min-h-0 h-full">
      <div className="flex items-center justify-between px-1 pb-3">
        <h2 className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground font-mono">
          Notes
        </h2>
        <Button
          size="sm"
          variant="ghost"
          className="h-7 rounded-full text-xs gap-1 hover:bg-foreground/5"
          onClick={() => setNewNoteOpen(true)}
        >
          <Plus className="h-3.5 w-3.5" /> New note
        </Button>
      </div>

      <div className="space-y-1.5 overflow-y-auto no-scrollbar flex-1 min-h-0 pr-0.5">
        {loading && (
          <div className="py-12 grid place-items-center text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        )}
        {!loading && visibleNotes.length === 0 && (
          <div className="rounded-xl border border-dashed border-border/60 p-6 text-center text-sm text-muted-foreground">
            <BookOpen className="h-5 w-5 mx-auto mb-2 opacity-60" />
            {t("pages.notes.noNotesYet")}
          </div>
        )}
        {visibleNotes.map((n) => (
          <button
            key={n.id}
            onClick={() => openNote(n.id)}
            className={cn(
              "w-full text-left rounded-xl p-3 transition-all border group",
              activeNote?.id === n.id
                ? "border-foreground/15 bg-foreground/5"
                : "border-transparent hover:bg-foreground/5 hover:border-foreground/10",
            )}
          >
            <div className="flex items-center gap-2.5">
              <span className="h-8 w-8 rounded-lg bg-foreground/5 text-foreground/70 grid place-items-center shrink-0 group-hover:bg-foreground/10 transition-colors">
                {n.source_type === "pdf" ? (
                  <FileText className="h-3.5 w-3.5" />
                ) : n.source_type === "image" ? (
                  <ImageIcon className="h-3.5 w-3.5" />
                ) : n.source_type === "audio" ? (
                  <Mic className="h-3.5 w-3.5" />
                ) : n.source_type === "video" ? (
                  <VideoIcon className="h-3.5 w-3.5" />
                ) : n.source_type === "link" ? (
                  <LinkIcon className="h-3.5 w-3.5" />
                ) : (
                  <BookOpen className="h-3.5 w-3.5" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium truncate">{n.title}</div>
                <div className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                  {n.summary && <Sparkles className="h-3 w-3" />}
                  <span>{new Date(n.updated_at).toLocaleDateString()}</span>
                  <span className="truncate">· {subjects.find((subject) => subject.id === n.subject_id)?.name ?? "Unfiled"}</span>
                </div>
              </div>
            </div>
          </button>
        ))}
      </div>
    </section>
  );

  // ---- STUDY MODE BRANCHES ----
  if (mode === "study" && studyStage === "picker") {
    return (
      <>
        <StudySessionPicker
          onStart={(ids) => { setSessionNoteIds(ids); setStudyStage("session"); }}
          onCancel={() => {
            setMode("browse");
            if (typeof window !== "undefined") sessionStorage.setItem(SESSION_KEY, "browse");
          }}
        />
        <ModePickerDialog open={modePickerOpen} onOpenChange={setModePickerOpen} onChoose={chooseMode} />
      </>
    );
  }

  if (mode === "study" && studyStage === "session") {
    return (
      <StudyWorkspace
        noteIds={sessionNoteIds}
        onExit={() => {
          setMode("browse");
          setStudyStage("picker");
          setSessionNoteIds([]);
          if (typeof window !== "undefined") sessionStorage.setItem(SESSION_KEY, "browse");
        }}
        onAddMore={() => setStudyStage("picker")}
      />
    );
  }

  return (
    <div className="container max-w-[1600px] px-2 md:px-4 animate-fade-up">
      <ModePickerDialog open={modePickerOpen} onOpenChange={setModePickerOpen} onChoose={chooseMode} />
      <div className="flex items-end justify-between gap-3 px-1 pb-3">
        <div className="min-w-0">
          <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">Notes</h1>
          <p className="mt-0.5 text-sm text-muted-foreground hidden md:block">
            Your study desk — AI is always here to help.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {activeNote && (
            <Select
              value={activeNote.subject_id ?? "unfiled"}
              onValueChange={(value) => void moveNoteToSubject(activeNote.id, value === "unfiled" ? null : value)}
            >
              <SelectTrigger className="h-9 w-[132px] rounded-full text-xs sm:w-[180px]" aria-label="Move note to folder">
                <SelectValue placeholder="Move to folder" />
              </SelectTrigger>
              <SelectContent align="end">
                <SelectItem value="unfiled">📥 Unfiled</SelectItem>
                {subjects.map((subject) => (
                  <SelectItem key={subject.id} value={subject.id}>
                    {subject.emoji} {subject.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Button
            size="sm"
            variant="outline"
            className="rounded-full gap-1.5"
            onClick={() => setTopicQuizOpen(true)}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Topic quiz</span>
            <span className="sm:hidden">Topic</span>
          </Button>
          <Button
            size="sm"
            className="rounded-full gap-1.5 shadow-soft"
            onClick={() => chooseMode("study")}
          >
            <Target className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Start study session</span>
            <span className="sm:hidden">Study</span>
          </Button>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="rounded-full gap-1.5"
                aria-label="Keyboard shortcuts"
              >
                <Keyboard className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Shortcuts</span>
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80 p-3">
              <div className="flex items-center justify-between mb-2">
                <div className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground font-mono">
                  Keyboard shortcuts
                </div>
                <Button
                  asChild
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-[11px] gap-1 text-muted-foreground hover:text-foreground"
                >
                  <Link to="/settings/shortcuts">
                    <Settings2 className="h-3 w-3" /> Customize
                  </Link>
                </Button>
              </div>
              <div className="space-y-3 text-xs">
                {SHORTCUT_GROUPS.map((group, gi) => (
                  <div key={group.id}>
                    {gi > 0 && <div className="mb-2 h-px bg-border" />}
                    <div className="space-y-1.5">
                      {group.actions.map((id) => {
                        const b = bindings[id];
                        return (
                          <ShortcutRow
                            key={id}
                            label={SHORTCUT_META[id].label}
                            keys={b.enabled && b.key ? [b.key] : []}
                            disabled={!b.enabled || !b.key}
                          />
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[10px] text-muted-foreground">
                Open a note first. Shortcuts pause while typing.
              </p>
            </PopoverContent>
          </Popover>
          <Sheet open={navOpen} onOpenChange={setNavOpen}>
            <SheetTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="lg:hidden rounded-full gap-1.5"
              >
                <PanelLeft className="h-3.5 w-3.5" />
                Browse
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="p-3 w-[88vw] max-w-[460px] flex flex-col gap-3">
              <div className="grid gap-3 flex-1 min-h-0 grid-rows-[auto_1fr]">
                <div className="h-auto">{SubjectsList}</div>
                <div className="min-h-0">{NotesList}</div>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>

      {/* DESKTOP — 4-column workspace. Hidden columns live in the mobile drawer/tabs below. */}
      <div className="hidden lg:block h-[calc(100vh-160px)] min-h-[600px]">
        <ResizablePanelGroup direction="horizontal" autoSaveId="notes-cols-v2">
          {/* COL 1 — Subjects */}
          <ResizablePanel defaultSize={13} minSize={9} maxSize={20}>
            <div className="min-h-0 h-full pr-2">{SubjectsList}</div>
          </ResizablePanel>

          <ResizableHandle withHandle className="!w-3 !bg-transparent hover:!bg-foreground/5 transition-colors data-[resize-handle-state=drag]:!bg-foreground/10" />

          {/* COL 2 — Notes list */}
          <ResizablePanel defaultSize={17} minSize={12} maxSize={28}>
            <div className="min-h-0 h-full px-1">{NotesList}</div>
          </ResizablePanel>

          <ResizableHandle withHandle className="!w-3 !bg-transparent hover:!bg-foreground/5 transition-colors data-[resize-handle-state=drag]:!bg-foreground/10" />

          {/* COL 3 — Center workspace: summary + content + quick actions + study mode */}
          <ResizablePanel defaultSize={43} minSize={25}>
          <div className="min-h-0 h-full px-1">
          <section className="glass rounded-2xl flex flex-col min-h-0 h-full overflow-hidden">
          {loadingNote && (
            <div className="flex-1 grid place-items-center">
              <Loader2 className="h-6 w-6 animate-spin text-foreground" />
            </div>
          )}
          {!loadingNote && !activeNote && (
            <EmptyCenter onCreate={() => setNewNoteOpen(true)} />
          )}
          {activeNote && (
            <NoteViewer
              note={activeNote}
              onUpdated={onNoteUpdated}
              onDeleted={onNoteDeleted}
              view="center"
              studyMode={studyMode}
              onStudyModeChange={setStudyMode}
              onRequestOutput={handleRequestOutput}
            />
          )}
          </section>
          </div>
          </ResizablePanel>

          <ResizableHandle withHandle className="!w-3 !bg-transparent hover:!bg-foreground/5 transition-colors data-[resize-handle-state=drag]:!bg-foreground/10" />

          {/* COL 4 — Right rail: AI Chat (top) + AI Outputs (bottom) */}
          <ResizablePanel defaultSize={27} minSize={20}>
          <div className="min-h-0 h-full pl-2">
          <ResizablePanelGroup direction="vertical" autoSaveId="notes-rail-v2">
            {/* TOP — Persistent AI chat */}
            <ResizablePanel defaultSize={45} minSize={20}>
              <div className="glass rounded-2xl flex flex-col min-h-0 h-full overflow-hidden mb-1">
                <div className="px-4 pt-3 pb-1 flex items-center gap-2 shrink-0">
                  <div className="h-7 w-7 rounded-lg bg-foreground/5 grid place-items-center">
                    <MessageSquare className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold tracking-tight">AI Tutor</div>
                    <div className="text-[10px] text-muted-foreground truncate">
                      {activeNote ? `Context: ${activeNote.title}` : "Pick a note to start"}
                    </div>
                  </div>
                </div>
                <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-4 pb-3">
                  {activeNote ? (
                    <NoteViewer
                      key={`chat-${activeNote.id}`}
                      note={activeNote}
                      onUpdated={onNoteUpdated}
                      onDeleted={onNoteDeleted}
                      view="chat"
                    />
                  ) : (
                    <RailEmpty
                      icon={MessageSquare}
                      text="Open a note to chat with it. The tutor only answers from this note."
                    />
                  )}
                </div>
              </div>
            </ResizablePanel>

            <ResizableHandle
              withHandle
              className="!h-3 !w-full !bg-transparent hover:!bg-foreground/5 transition-colors data-[resize-handle-state=drag]:!bg-foreground/10"
            />

            {/* BOTTOM — AI outputs (study set + weak spots) */}
            <ResizablePanel defaultSize={55} minSize={20}>
              <div className="glass rounded-2xl flex flex-col min-h-0 h-full overflow-hidden mt-1">
                <div className="px-4 pt-3 pb-1 flex items-center gap-2 shrink-0">
                  <div className="h-7 w-7 rounded-lg bg-foreground/5 grid place-items-center">
                    <Wand2 className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold tracking-tight">AI Outputs</div>
                    <div className="text-[10px] text-muted-foreground truncate">
                      Quizzes · Flashcards · Mind maps · Tables
                    </div>
                  </div>
                </div>
                <div className="flex-1 min-h-0 flex flex-col">
                  {activeNote ? (
                    <NoteViewer
                      key={`outputs-${activeNote.id}-${outputsNonce}`}
                      note={activeNote}
                      onUpdated={onNoteUpdated}
                      onDeleted={onNoteDeleted}
                      view="outputs"
                      studyMode={studyMode}
                    />
                  ) : (
                    <div className="flex-1 grid place-items-center px-4 pb-4">
                      <RailEmpty
                        icon={Wand2}
                        text="Open a note to generate flashcards, mind maps and more."
                      />
                    </div>
                  )}
                </div>
              </div>
            </ResizablePanel>
          </ResizablePanelGroup>
          </div>
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>

      {/* MOBILE — tabbed workspace. Each tab has its own scroll container so the
          three panels (Note / Chat / Outputs) feel like the desktop columns
          rather than one giant page-level scroll. */}
      <div className="lg:hidden">
        <Tabs defaultValue="note" className="flex flex-col h-[calc(100vh-180px)] min-h-[520px]">
          <TabsList className="grid grid-cols-3 w-full rounded-full">
            <TabsTrigger value="note" className="rounded-full text-xs gap-1.5">
              <BookOpen className="h-3.5 w-3.5" /> Note
            </TabsTrigger>
            <TabsTrigger value="chat" className="rounded-full text-xs gap-1.5">
              <MessageSquare className="h-3.5 w-3.5" /> Tutor
            </TabsTrigger>
            <TabsTrigger value="outputs" className="rounded-full text-xs gap-1.5">
              <Wand2 className="h-3.5 w-3.5" /> Outputs
            </TabsTrigger>
          </TabsList>

          <TabsContent value="note" className="flex-1 min-h-0 mt-3 data-[state=inactive]:hidden">
            <section className="glass rounded-2xl flex flex-col min-h-0 h-full overflow-hidden">
              {loadingNote && (
                <div className="flex-1 grid place-items-center">
                  <Loader2 className="h-6 w-6 animate-spin text-foreground" />
                </div>
              )}
              {!loadingNote && !activeNote && (
                <EmptyCenter onCreate={() => setNewNoteOpen(true)} />
              )}
              {activeNote && (
                <NoteViewer
                  note={activeNote}
                  onUpdated={onNoteUpdated}
                  onDeleted={onNoteDeleted}
                  view="center"
                  studyMode={studyMode}
                  onStudyModeChange={setStudyMode}
                  onRequestOutput={handleRequestOutput}
                />
              )}
            </section>
          </TabsContent>

          <TabsContent value="chat" className="flex-1 min-h-0 mt-3 data-[state=inactive]:hidden">
            <div className="glass rounded-2xl flex flex-col min-h-0 h-full overflow-hidden">
              <div className="px-4 pt-3 pb-1 flex items-center gap-2 shrink-0">
                <div className="h-7 w-7 rounded-lg bg-foreground/5 grid place-items-center">
                  <MessageSquare className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold tracking-tight">AI Tutor</div>
                  <div className="text-[10px] text-muted-foreground truncate">
                    {activeNote ? `Context: ${activeNote.title}` : "Pick a note to start"}
                  </div>
                </div>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-4 pb-3">
                {activeNote ? (
                  <NoteViewer
                    key={`m-chat-${activeNote.id}`}
                    note={activeNote}
                    onUpdated={onNoteUpdated}
                    onDeleted={onNoteDeleted}
                    view="chat"
                  />
                ) : (
                  <RailEmpty
                    icon={MessageSquare}
                    text="Open a note to chat with it. The tutor only answers from this note."
                  />
                )}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="outputs" className="flex-1 min-h-0 mt-3 data-[state=inactive]:hidden">
            <div className="glass rounded-2xl flex flex-col min-h-0 h-full overflow-hidden">
              <div className="px-4 pt-3 pb-1 flex items-center gap-2 shrink-0">
                <div className="h-7 w-7 rounded-lg bg-foreground/5 grid place-items-center">
                  <Wand2 className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold tracking-tight">AI Outputs</div>
                  <div className="text-[10px] text-muted-foreground truncate">
                    Quizzes · Flashcards · Mind maps · Tables
                  </div>
                </div>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto flex flex-col">
                {activeNote ? (
                  <NoteViewer
                    key={`m-outputs-${activeNote.id}-${outputsNonce}`}
                    note={activeNote}
                    onUpdated={onNoteUpdated}
                    onDeleted={onNoteDeleted}
                    view="outputs"
                    studyMode={studyMode}
                  />
                ) : (
                  <div className="flex-1 grid place-items-center px-4 pb-4">
                    <RailEmpty
                      icon={Wand2}
                      text="Open a note to generate flashcards, mind maps and more."
                    />
                  </div>
                )}
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>

      <NewSubjectDialog open={newSubjectOpen} onOpenChange={setNewSubjectOpen} onCreated={handleSubjectCreated} />
      <NewNoteDialog
        open={newNoteOpen}
        onOpenChange={setNewNoteOpen}
        subjectId={activeSubject === "all" ? null : activeSubject}
        onCreated={handleNoteCreated}
      />
      <Suspense fallback={null}>
        <TopicQuizDialog open={topicQuizOpen} onOpenChange={setTopicQuizOpen} />
      </Suspense>
    </div>
  );
};

const SubjectButton = ({
  active,
  onClick,
  emoji,
  name,
}: {
  active: boolean;
  onClick: () => void;
  emoji: string;
  name: string;
}) => (
  <button
    onClick={onClick}
    className={cn(
      "w-full text-left flex items-center gap-2.5 rounded-xl px-3 py-2 transition-all",
      active
        ? "bg-foreground/10 text-foreground"
        : "hover:bg-foreground/5 text-muted-foreground hover:text-foreground",
    )}
  >
    <span className="text-base leading-none">{emoji}</span>
    <span className="text-sm font-medium truncate">{name}</span>
  </button>
);

const EmptyCenter = ({ onCreate }: { onCreate: () => void }) => (
  <div className="flex-1 grid place-items-center p-8">
    <div className="max-w-sm text-center">
      <div className="h-14 w-14 rounded-2xl bg-foreground/5 text-foreground/70 grid place-items-center mx-auto">
        <Sparkles className="h-6 w-6" />
      </div>
      <h3 className="mt-5 text-lg font-semibold tracking-tight">Pick a note to study</h3>
      <p className="mt-1.5 text-sm text-muted-foreground">
        Or create a new one — AI will summarize, quiz, and tutor you on it.
      </p>
      <Button className="mt-6 rounded-full" onClick={onCreate}>
        <Plus className="h-4 w-4 mr-1.5" /> Create new note
      </Button>
    </div>
  </div>
);

const RailEmpty = ({
  icon: Icon,
  text,
}: {
  icon: typeof MessageSquare;
  text: string;
}) => (
  <div className="grid place-items-center text-center min-h-[120px] py-6">
    <div>
      <div className="h-10 w-10 rounded-xl bg-foreground/5 text-foreground/70 grid place-items-center mx-auto">
        <Icon className="h-4 w-4" />
      </div>
      <p className="mt-3 text-xs text-muted-foreground max-w-[220px] mx-auto leading-relaxed">
        {text}
      </p>
    </div>
  </div>
);

const ShortcutRow = ({
  label,
  keys,
  disabled = false,
}: {
  label: string;
  keys: string[];
  disabled?: boolean;
}) => (
  <div className={cn("flex items-center justify-between gap-3", disabled && "opacity-50")}>
    <span className="text-foreground/80">{label}</span>
    <div className="flex items-center gap-1">
      {keys.length === 0 ? (
        <span className="text-[10px] text-muted-foreground italic">Off</span>
      ) : (
        keys.map((k) => (
          <kbd
            key={k}
            className="rounded-md border border-border bg-foreground/5 px-1.5 py-0.5 text-[10px] font-mono text-foreground/80 min-w-[20px] text-center"
          >
            {k}
          </kbd>
        ))
      )}
    </div>
  </div>
);

export default Notes;
