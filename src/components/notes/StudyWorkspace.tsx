import { useEffect, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileText,
  Image as ImageIcon,
  Link as LinkIcon,
  Loader2,
  MessageSquare,
  Mic,
  Plus,
  Video as VideoIcon,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ResizablePanelGroup, ResizablePanel, ResizableHandle } from "@/components/ui/resizable";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { NoteViewer, type Note, type StudyMode } from "@/components/notes/NoteViewer";
import { PomodoroTimer } from "@/components/notes/PomodoroTimer";
import { useAuth } from "@/hooks/useAuth";
import { cacheNote, getCachedNotes, removeCachedNote } from "@/lib/offlineNotesCache";
import { cn } from "@/lib/utils";

type Props = {
  noteIds: string[];
  /** Exit study mode (returns to picker / browse). */
  onExit: () => void;
  /** Add another note to the running session (opens picker again). */
  onAddMore: () => void;
};

type LoadedNote = Note;

/**
 * Fullscreen, distraction-minimized workspace for an active study session.
 * - Resizable 3-panel split (Note · AI Outputs · AI Tutor)
 * - Each panel can be collapsed/expanded
 * - Pomodoro timer pinned in the header (XP + streak integrated)
 * - When multiple notes are picked, a small switcher lets the user move
 *   through them without leaving the session.
 */
export const StudyWorkspace = ({ noteIds, onExit, onAddMore }: Props) => {
  const { user } = useAuth();
  const [notes, setNotes] = useState<Map<string, LoadedNote>>(new Map());
  const [activeId, setActiveId] = useState<string | null>(noteIds[0] ?? null);
  const [loading, setLoading] = useState(true);
  const [studyMode, setStudyMode] = useState<StudyMode>("standard");
  const [outputsNonce, setOutputsNonce] = useState(0);

  // Panel collapse state — let the user solo a panel for max focus.
  const [showNote, setShowNote] = useState(true);
  const [showOutputs, setShowOutputs] = useState(true);
  const [showTutor, setShowTutor] = useState(true);

  // Load all selected notes upfront — keeps switching instant.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("notes")
        .select("id, title, content, source_type, file_path, file_name, summary, study_mode")
        .in("id", noteIds);
      if (cancelled) return;
      if (error) {
        const cached = getCachedNotes(user?.id).filter((note) => noteIds.includes(note.id));
        if (cached.length) {
          const map = new Map<string, LoadedNote>();
          cached.forEach((n) => map.set(n.id, n));
          setNotes(map);
          toast.message("Opened saved notes", { description: "Live sync will resume when your connection is back." });
        } else {
          toast.error(error.message);
        }
      } else {
        const map = new Map<string, LoadedNote>();
        (data ?? []).forEach((n) => {
          map.set(n.id, n as LoadedNote);
          cacheNote(user?.id, n as LoadedNote);
        });
        setNotes(map);
        // Restore study mode of the first note if available.
        const first = data?.find((n) => n.id === noteIds[0]) as (LoadedNote & { study_mode?: string }) | undefined;
        const valid: StudyMode[] = ["standard", "active_recall", "spaced_repetition", "feynman", "blurting"];
        if (first?.study_mode && (valid as string[]).includes(first.study_mode)) {
          setStudyMode(first.study_mode as StudyMode);
        }
      }
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [noteIds, user?.id]);

  const activeNote = activeId ? notes.get(activeId) ?? null : null;

  const onNoteUpdated = (n: Note) => {
    setNotes((prev) => {
      const next = new Map(prev);
      next.set(n.id, n);
      return next;
    });
    cacheNote(user?.id, n);
  };

  const onNoteDeleted = (id: string) => {
    setNotes((prev) => {
      const next = new Map(prev);
      next.delete(id);
      return next;
    });
    removeCachedNote(user?.id, id);
    const remaining = noteIds.filter((nid) => nid !== id && notes.has(nid));
    if (remaining.length === 0) onExit();
    else setActiveId(remaining[0]);
  };

  const handleRequestOutput = (m: "flashcards" | "mcq" | "open" | "mindmap" | "table") => {
    if (m === "flashcards") setStudyMode("spaced_repetition");
    else if (m === "mcq") setStudyMode("active_recall");
    else if (m === "open") setStudyMode("feynman");
    else setStudyMode("standard");
    setOutputsNonce((n) => n + 1);
    setShowOutputs(true);
    toast.success(`Opened ${m === "mcq" ? "quiz" : m} →`);
  };

  // Persist study mode per note when it changes.
  useEffect(() => {
    if (!activeNote) return;
    const prev = (activeNote as Note & { study_mode?: string }).study_mode;
    if (prev === studyMode) return;
    const id = activeNote.id;
    supabase.from("notes").update({ study_mode: studyMode }).eq("id", id).then(({ error }) => {
      if (error) {
        console.error("save study_mode:", error);
        return;
      }
      setNotes((prevMap) => {
        const next = new Map(prevMap);
        const current = next.get(id);
        if (current) next.set(id, { ...current, study_mode: studyMode });
        return next;
      });
    });
  }, [studyMode, activeNote]);

  // Switching active note → restore its study mode.
  const switchTo = (id: string) => {
    setActiveId(id);
    const n = notes.get(id) as (Note & { study_mode?: string }) | undefined;
    const valid: StudyMode[] = ["standard", "active_recall", "spaced_repetition", "feynman", "blurting"];
    setStudyMode(n?.study_mode && (valid as string[]).includes(n.study_mode) ? (n.study_mode as StudyMode) : "standard");
  };

  const activeIndex = activeId ? noteIds.indexOf(activeId) : -1;
  const goPrev = () => {
    if (activeIndex > 0) switchTo(noteIds[activeIndex - 1]);
  };
  const goNext = () => {
    if (activeIndex >= 0 && activeIndex < noteIds.length - 1) switchTo(noteIds[activeIndex + 1]);
  };

  // Esc to exit study mode for fast keyboard exit.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !((e.target as HTMLElement)?.closest("input, textarea, [contenteditable=true]"))) {
        onExit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onExit]);

  if (loading) {
    return (
      <div className="fixed inset-0 z-40 grid place-items-center bg-background/40 backdrop-blur-sm">
        <Loader2 className="h-6 w-6 animate-spin text-foreground" />
      </div>
    );
  }

  const openCount = [showNote, showOutputs, showTutor].filter(Boolean).length;

  return (
    <div className="fixed inset-0 z-40 flex flex-col animate-fade-in">
      {/* Top bar */}
      <header className="flex items-center gap-2 px-3 md:px-4 h-14 border-b border-border/60 bg-background/80 backdrop-blur shrink-0">
        <Button variant="ghost" size="sm" onClick={onExit} className="rounded-full gap-1.5">
          <ArrowLeft className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Exit study</span>
        </Button>

        {/* Note switcher (only when >1 note in session) */}
        {noteIds.length > 1 && (
          <div className="hidden md:flex items-center gap-1 rounded-full border border-border/60 bg-foreground/[0.03] pl-1 pr-1 h-8">
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 rounded-full"
              onClick={goPrev}
              disabled={activeIndex <= 0}
              aria-label="Previous note"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </Button>
            <span className="text-[11px] font-medium tabular-nums text-muted-foreground px-1.5">
              {activeIndex + 1} / {noteIds.length}
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 rounded-full"
              onClick={goNext}
              disabled={activeIndex < 0 || activeIndex >= noteIds.length - 1}
              aria-label="Next note"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}

        <div className="min-w-0 flex-1 hidden sm:block">
          <div className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground font-mono leading-none">
            Study session
          </div>
          <div className="mt-0.5 text-sm font-semibold tracking-tight truncate">
            {activeNote?.title ?? "—"}
          </div>
        </div>

        {/* Pomodoro */}
        <PomodoroTimer />

        {/* Add more notes */}
        <Button
          variant="outline"
          size="sm"
          className="rounded-full gap-1.5 hidden sm:inline-flex"
          onClick={onAddMore}
        >
          <Plus className="h-3.5 w-3.5" /> Add note
        </Button>
      </header>

      {/* Tabs strip on mobile when >1 note */}
      {noteIds.length > 1 && (
        <div className="md:hidden flex gap-1 overflow-x-auto no-scrollbar px-3 py-2 border-b border-border/60 shrink-0">
          {noteIds.map((id, i) => {
            const n = notes.get(id);
            const active = id === activeId;
            return (
              <button
                key={id}
                onClick={() => switchTo(id)}
                className={cn(
                  "shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition",
                  active
                    ? "bg-foreground text-background border-foreground"
                    : "border-border/60 text-muted-foreground hover:text-foreground hover:bg-foreground/5",
                )}
              >
                {n?.title ?? `Note ${i + 1}`}
              </button>
            );
          })}
        </div>
      )}

      {/* Panel toggles */}
      <div className="flex items-center gap-1 px-3 md:px-4 py-1.5 border-b border-border/60 bg-background/60 shrink-0 overflow-x-auto no-scrollbar">
        <PanelToggle
          icon={BookOpen}
          label="Note"
          active={showNote}
          onClick={() => {
            if (showNote && openCount === 1) return; // keep at least 1
            setShowNote((v) => !v);
          }}
        />
        <PanelToggle
          icon={Wand2}
          label="AI Outputs"
          active={showOutputs}
          onClick={() => {
            if (showOutputs && openCount === 1) return;
            setShowOutputs((v) => !v);
          }}
        />
        <PanelToggle
          icon={MessageSquare}
          label="AI Tutor"
          active={showTutor}
          onClick={() => {
            if (showTutor && openCount === 1) return;
            setShowTutor((v) => !v);
          }}
        />
        {activeNote && (
          <span className="ml-auto text-[10px] text-muted-foreground hidden sm:block">
            {activeNote.source_type === "text" ? "Note" : (
              <span className="inline-flex items-center gap-1">
                <SourceIcon kind={activeNote.source_type} /> {activeNote.source_type}
              </span>
            )}
            <span className="mx-1.5">·</span>
            Press <kbd className="rounded border border-border bg-foreground/5 px-1 font-mono">Esc</kbd> to exit
          </span>
        )}
      </div>

      {/* Panels */}
      <main className="flex-1 min-h-0 p-2 md:p-3">
        {!activeNote ? (
          <div className="grid place-items-center h-full text-sm text-muted-foreground">
            No note selected.
          </div>
        ) : (
          <ResizablePanelGroup direction="horizontal" className="h-full gap-2">
            {showNote && (
              <>
                <ResizablePanel defaultSize={40} minSize={20} className="!overflow-visible">
                  <section className="glass rounded-2xl flex flex-col min-h-0 h-full overflow-hidden">
                    <NoteViewer
                      key={`note-${activeNote.id}`}
                      note={activeNote}
                      onUpdated={onNoteUpdated}
                      onDeleted={onNoteDeleted}
                      view="center"
                      studyMode={studyMode}
                      onStudyModeChange={setStudyMode}
                      onRequestOutput={handleRequestOutput}
                    />
                  </section>
                </ResizablePanel>
                {(showOutputs || showTutor) && (
                  <ResizableHandle
                    withHandle
                    className="!w-1.5 !bg-transparent hover:!bg-foreground/10 rounded-full transition-colors data-[resize-handle-state=drag]:!bg-foreground/20"
                  />
                )}
              </>
            )}

            {showOutputs && (
              <>
                <ResizablePanel defaultSize={35} minSize={20} className="!overflow-visible">
                  <section className="glass rounded-2xl flex flex-col min-h-0 h-full overflow-hidden">
                    <PanelHeader icon={Wand2} title="AI Outputs" subtitle="Quizzes · Flashcards · Mind maps · Tables" />
                    <div className="flex-1 min-h-0 flex flex-col">
                      <NoteViewer
                        key={`outputs-${activeNote.id}-${outputsNonce}`}
                        note={activeNote}
                        onUpdated={onNoteUpdated}
                        onDeleted={onNoteDeleted}
                        view="outputs"
                        studyMode={studyMode}
                      />
                    </div>
                  </section>
                </ResizablePanel>
                {showTutor && (
                  <ResizableHandle
                    withHandle
                    className="!w-1.5 !bg-transparent hover:!bg-foreground/10 rounded-full transition-colors data-[resize-handle-state=drag]:!bg-foreground/20"
                  />
                )}
              </>
            )}

            {showTutor && (
              <ResizablePanel defaultSize={25} minSize={20} className="!overflow-visible">
                <section className="glass rounded-2xl flex flex-col min-h-0 h-full overflow-hidden">
                  <PanelHeader icon={MessageSquare} title="AI Tutor" subtitle={`Context: ${activeNote.title}`} />
                  <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-4 pb-3">
                    <NoteViewer
                      key={`chat-${activeNote.id}`}
                      note={activeNote}
                      onUpdated={onNoteUpdated}
                      onDeleted={onNoteDeleted}
                      view="chat"
                    />
                  </div>
                </section>
              </ResizablePanel>
            )}
          </ResizablePanelGroup>
        )}
      </main>
    </div>
  );
};

const PanelToggle = ({
  icon: Icon,
  label,
  active,
  onClick,
}: {
  icon: typeof BookOpen;
  label: string;
  active: boolean;
  onClick: () => void;
}) => (
  <button
    type="button"
    onClick={onClick}
    className={cn(
      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition",
      active
        ? "bg-foreground text-background border-foreground"
        : "border-border/60 text-muted-foreground hover:text-foreground hover:bg-foreground/5",
    )}
  >
    <Icon className="h-3 w-3" /> {label}
  </button>
);

const PanelHeader = ({
  icon: Icon,
  title,
  subtitle,
}: {
  icon: typeof Wand2;
  title: string;
  subtitle: string;
}) => (
  <div className="px-4 pt-3 pb-1 flex items-center gap-2 shrink-0">
    <div className="h-7 w-7 rounded-lg bg-foreground/5 grid place-items-center">
      <Icon className="h-3.5 w-3.5" />
    </div>
    <div className="min-w-0">
      <div className="text-xs font-semibold tracking-tight">{title}</div>
      <div className="text-[10px] text-muted-foreground truncate">{subtitle}</div>
    </div>
  </div>
);

const SourceIcon = ({ kind }: { kind: Note["source_type"] }) => {
  const cls = "h-3 w-3 inline";
  if (kind === "pdf") return <FileText className={cls} />;
  if (kind === "image") return <ImageIcon className={cls} />;
  if (kind === "audio") return <Mic className={cls} />;
  if (kind === "video") return <VideoIcon className={cls} />;
  if (kind === "link") return <LinkIcon className={cls} />;
  return <BookOpen className={cls} />;
};
