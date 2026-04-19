import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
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
} from "lucide-react";
import { NewSubjectDialog } from "@/components/notes/NewSubjectDialog";
import { NewNoteDialog } from "@/components/notes/NewNoteDialog";
import { NoteViewer, type Note } from "@/components/notes/NoteViewer";
import { cn } from "@/lib/utils";

type Subject = { id: string; name: string; emoji: string };
type NoteListItem = {
  id: string;
  title: string;
  source_type: Note["source_type"];
  updated_at: string;
  summary: string | null;
};

const Notes = () => {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [activeSubject, setActiveSubject] = useState<string | "all">("all");
  const [notes, setNotes] = useState<NoteListItem[]>([]);
  const [activeNote, setActiveNote] = useState<Note | null>(null);
  const [loadingNote, setLoadingNote] = useState(false);

  const [newSubjectOpen, setNewSubjectOpen] = useState(false);
  const [newNoteOpen, setNewNoteOpen] = useState(false);

  // Initial load — subjects + notes
  useEffect(() => {
    if (!user) return;
    (async () => {
      setLoading(true);
      const [{ data: s }, { data: n }] = await Promise.all([
        supabase.from("subjects").select("id, name, emoji").order("created_at", { ascending: true }),
        supabase
          .from("notes")
          .select("id, title, source_type, updated_at, summary")
          .order("updated_at", { ascending: false }),
      ]);
      setSubjects((s as Subject[]) ?? []);
      setNotes((n as NoteListItem[]) ?? []);
      setLoading(false);
    })();
  }, [user]);

  // Filtered notes (server-side filter when a subject is active)
  const visibleNotes = useMemo(() => notes, [notes]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      let q = supabase
        .from("notes")
        .select("id, title, source_type, updated_at, summary")
        .order("updated_at", { ascending: false });
      if (activeSubject !== "all") q = q.eq("subject_id", activeSubject);
      const { data } = await q;
      setNotes((data as NoteListItem[]) ?? []);
    })();
  }, [activeSubject, user]);

  const openNote = async (id: string) => {
    setLoadingNote(true);
    setActiveNote(null);
    const { data, error } = await supabase
      .from("notes")
      .select("id, title, content, source_type, file_path, file_name, summary")
      .eq("id", id)
      .maybeSingle();
    setLoadingNote(false);
    if (error || !data) return toast.error(error?.message ?? "Couldn't open note");
    setActiveNote(data as Note);
  };

  // Auto-open note from ?note=<id> query param
  useEffect(() => {
    const noteId = searchParams.get("note");
    if (noteId && user && (!activeNote || activeNote.id !== noteId)) {
      openNote(noteId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, user]);

  const handleNoteCreated = async (id: string) => {
    const { data } = await supabase
      .from("notes")
      .select("id, title, source_type, updated_at, summary")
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
    setNotes((prev) => prev.map((p) => (p.id === n.id ? { ...p, summary: n.summary } : p)));
  };
  const onNoteDeleted = (id: string) => {
    setActiveNote(null);
    setNotes((prev) => prev.filter((p) => p.id !== id));
  };

  return (
    <div className="container max-w-7xl px-0 animate-fade-up">
      <div className="px-1 pb-4">
        <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">Notes</h1>
        <p className="mt-1 text-sm text-muted-foreground">Your study material, summarized and searchable.</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[200px_280px_minmax(0,1fr)] h-[calc(100vh-220px)] min-h-[560px]">
        {/* LEFT — Subjects */}
        <aside className="glass rounded-2xl p-4 flex flex-col min-h-0">
          <div className="flex items-center justify-between px-1 pb-3">
            <h2 className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground font-mono">
              Subjects
            </h2>
            <Button
              size="icon"
              variant="ghost"
              className="h-7 w-7 rounded-full hover:bg-foreground/5"
              onClick={() => setNewSubjectOpen(true)}
              aria-label="New subject"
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
                No subjects yet. Create one to organize.
              </p>
            )}
          </div>
        </aside>

        {/* CENTER — Notes list */}
        <section className="glass rounded-2xl p-4 flex flex-col min-h-0">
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
                No notes yet. Create your first one.
              </div>
            )}
            {visibleNotes.map((n) => (
              <button
                key={n.id}
                onClick={() => openNote(n.id)}
                className={cn(
                  "w-full text-left rounded-xl p-3 transition-all border",
                  activeNote?.id === n.id
                    ? "border-foreground/15 bg-foreground/5"
                    : "border-transparent hover:bg-foreground/5 hover:border-foreground/10",
                )}
              >
                <div className="flex items-center gap-2.5">
                  <span className="h-8 w-8 rounded-lg bg-foreground/5 text-foreground/70 grid place-items-center shrink-0">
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
                      {new Date(n.updated_at).toLocaleDateString()}
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* RIGHT — Viewer split: original on the left, AI tools on the right */}
        <section className="min-h-0 grid gap-4 grid-cols-1 xl:grid-cols-2">
          {/* Source panel */}
          <div className="glass rounded-2xl flex flex-col min-h-0 overflow-hidden">
            {loadingNote && (
              <div className="flex-1 grid place-items-center">
                <Loader2 className="h-6 w-6 animate-spin text-foreground" />
              </div>
            )}
            {!loadingNote && !activeNote && (
              <div className="flex-1 grid place-items-center p-8">
                <div className="max-w-sm text-center">
                  <div className="h-14 w-14 rounded-2xl bg-foreground/5 text-foreground/70 grid place-items-center mx-auto">
                    <Sparkles className="h-6 w-6" />
                  </div>
                  <h3 className="mt-5 text-lg font-semibold tracking-tight">Pick a note to read</h3>
                  <p className="mt-1.5 text-sm text-muted-foreground">
                    Or create a new one and let AI summarize it for you.
                  </p>
                  <Button className="mt-6 rounded-full" onClick={() => setNewNoteOpen(true)}>
                    <Plus className="h-4 w-4 mr-1.5" /> Create new note
                  </Button>
                </div>
              </div>
            )}
            {activeNote && (
              <div className="flex-1 overflow-y-auto no-scrollbar p-6">
                <NoteViewer
                  note={activeNote}
                  onUpdated={onNoteUpdated}
                  onDeleted={onNoteDeleted}
                  view="source"
                />
              </div>
            )}
          </div>

          {/* AI tools panel — independent scroll, tabs inside */}
          <div className="glass rounded-2xl flex flex-col min-h-0 overflow-hidden">
            {!activeNote ? (
              <div className="flex-1 grid place-items-center p-8 text-center">
                <div className="max-w-xs">
                  <div className="h-12 w-12 rounded-2xl bg-foreground/5 text-foreground/70 grid place-items-center mx-auto">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <p className="mt-4 text-sm text-muted-foreground">
                    Open a note to see its AI summary, study set, weak spots, and chat.
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto no-scrollbar p-6">
                <NoteViewer
                  note={activeNote}
                  onUpdated={onNoteUpdated}
                  onDeleted={onNoteDeleted}
                  view="ai"
                />
              </div>
            )}
          </div>
        </section>
      </div>

      <NewSubjectDialog open={newSubjectOpen} onOpenChange={setNewSubjectOpen} onCreated={handleSubjectCreated} />
      <NewNoteDialog
        open={newNoteOpen}
        onOpenChange={setNewNoteOpen}
        subjectId={activeSubject === "all" ? null : activeSubject}
        onCreated={handleNoteCreated}
      />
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

export default Notes;

