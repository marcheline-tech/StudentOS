import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Plus, BookOpen, ArrowLeft, FileText, Sparkles, Loader2, Image as ImageIcon, Mic, Link as LinkIcon, Video as VideoIcon } from "lucide-react";
import { NewSubjectDialog } from "@/components/notes/NewSubjectDialog";
import { NewNoteDialog } from "@/components/notes/NewNoteDialog";
import { NoteViewer, type Note } from "@/components/notes/NoteViewer";
import { ThemeToggle } from "@/components/ThemeToggle";
import { GlobalSearch } from "@/components/GlobalSearch";

type Subject = { id: string; name: string; emoji: string };
type NoteListItem = { id: string; title: string; source_type: Note["source_type"]; updated_at: string; summary: string | null };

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

  // load subjects + notes
  useEffect(() => {
    if (!user) return;
    (async () => {
      setLoading(true);
      const [{ data: s }, { data: n }] = await Promise.all([
        supabase.from("subjects").select("id, name, emoji").order("created_at", { ascending: true }),
        supabase.from("notes").select("id, title, source_type, updated_at, summary").order("updated_at", { ascending: false }),
      ]);
      setSubjects((s as Subject[]) ?? []);
      setNotes((n as NoteListItem[]) ?? []);
      setLoading(false);
    })();
  }, [user]);

  const visibleNotes = useMemo(() => {
    if (activeSubject === "all") return notes;
    // we need subject filter — refetch when subject changes; for simplicity filter client-side using a separate query
    return notes;
  }, [notes, activeSubject]);

  // when activeSubject changes, refetch notes for it
  useEffect(() => {
    if (!user) return;
    (async () => {
      let q = supabase.from("notes").select("id, title, source_type, updated_at, summary").order("updated_at", { ascending: false });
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

  // Auto-open note from ?note=<id> query param (e.g. from Dashboard "Start review")
  useEffect(() => {
    const noteId = searchParams.get("note");
    if (noteId && user && (!activeNote || activeNote.id !== noteId)) {
      openNote(noteId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, user]);

  const handleNoteCreated = async (id: string) => {
    // refresh list and open it
    const { data } = await supabase
      .from("notes")
      .select("id, title, source_type, updated_at, summary")
      .order("updated_at", { ascending: false });
    setNotes((data as NoteListItem[]) ?? []);
    openNote(id);
  };

  const handleSubjectCreated = (id: string) => {
    supabase.from("subjects").select("id, name, emoji").order("created_at", { ascending: true })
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
    <main className="min-h-screen hero-bg">
      <header className="container pt-6">
        <nav className="glass rounded-2xl px-4 py-2 flex items-center justify-between">
          <Logo />
          <div className="flex items-center gap-1">
            <GlobalSearch />
            <ThemeToggle />
            <Button asChild variant="ghost" size="sm">
              <Link to="/dashboard"><ArrowLeft className="h-4 w-4 mr-1.5" /> Dashboard</Link>
            </Button>
          </div>
        </nav>
      </header>

      <section className="container pt-8 pb-2 animate-fade-up">
        <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">Notes</h1>
        <p className="mt-1 text-sm text-muted-foreground">Your study material, summarized and searchable.</p>
      </section>

      <div className="container mt-6 grid gap-4 lg:grid-cols-[260px_1fr_minmax(0,1.4fr)] pb-12">
        {/* Subjects sidebar */}
        <aside className="glass rounded-2xl p-5 h-fit">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground font-mono">Subjects</h2>
            <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setNewSubjectOpen(true)}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          <div className="mt-3 space-y-1">
            <SubjectButton active={activeSubject === "all"} onClick={() => setActiveSubject("all")} emoji="🗂️" name="All notes" />
            {subjects.map((s) => (
              <SubjectButton key={s.id} active={activeSubject === s.id} onClick={() => setActiveSubject(s.id)} emoji={s.emoji} name={s.name} />
            ))}
            {!loading && subjects.length === 0 && (
              <p className="text-xs text-muted-foreground px-2 pt-2">No subjects yet. Create one to organize.</p>
            )}
          </div>
        </aside>

        {/* Notes list */}
        <section className="glass rounded-2xl p-5">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground font-mono">Notes</h2>
            <Button size="sm" className="rounded-full shadow-soft" onClick={() => setNewNoteOpen(true)}>
              <Plus className="h-4 w-4 mr-1" /> New
            </Button>
          </div>

          <div className="mt-3 space-y-2 max-h-[70vh] overflow-y-auto pr-1">
            {loading && (
              <div className="py-10 grid place-items-center text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin" />
              </div>
            )}
            {!loading && visibleNotes.length === 0 && (
              <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                <BookOpen className="h-5 w-5 mx-auto mb-2 text-muted-foreground" />
                No notes yet. Create your first one.
              </div>
            )}
            {visibleNotes.map((n) => (
              <button
                key={n.id}
                onClick={() => openNote(n.id)}
                className={`w-full text-left rounded-xl p-3 transition border ${activeNote?.id === n.id ? "border-foreground/20 bg-accent" : "border-transparent hover:bg-secondary"}`}
              >
                <div className="flex items-center gap-2">
                  <span className="h-7 w-7 rounded-md bg-secondary text-foreground/70 grid place-items-center shrink-0">
                    {n.source_type === "pdf" ? <FileText className="h-3.5 w-3.5" /> :
                     n.source_type === "image" ? <ImageIcon className="h-3.5 w-3.5" /> :
                     n.source_type === "audio" ? <Mic className="h-3.5 w-3.5" /> :
                     n.source_type === "video" ? <VideoIcon className="h-3.5 w-3.5" /> :
                     n.source_type === "link" ? <LinkIcon className="h-3.5 w-3.5" /> :
                     <BookOpen className="h-3.5 w-3.5" />}
                  </span>
                  <div className="min-w-0">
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

        {/* Viewer */}
        <section className="min-h-[60vh]">
          {loadingNote && (
            <div className="glass rounded-2xl p-12 grid place-items-center">
              <Loader2 className="h-6 w-6 animate-spin text-foreground" />
            </div>
          )}
          {!loadingNote && !activeNote && (
            <div className="glass rounded-2xl p-12 text-center">
              <div className="h-12 w-12 rounded-2xl bg-secondary text-foreground grid place-items-center mx-auto">
                <Sparkles className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-lg font-semibold tracking-tight">Pick a note to read</h3>
              <p className="mt-1 text-sm text-muted-foreground">Or create a new one and let AI summarize it for you.</p>
              <Button className="mt-6 rounded-full shadow-soft" onClick={() => setNewNoteOpen(true)}>
                <Plus className="h-4 w-4 mr-1" /> New note
              </Button>
            </div>
          )}
          {activeNote && <NoteViewer note={activeNote} onUpdated={onNoteUpdated} onDeleted={onNoteDeleted} />}
        </section>
      </div>

      <NewSubjectDialog open={newSubjectOpen} onOpenChange={setNewSubjectOpen} onCreated={handleSubjectCreated} />
      <NewNoteDialog
        open={newNoteOpen}
        onOpenChange={setNewNoteOpen}
        subjectId={activeSubject === "all" ? null : activeSubject}
        onCreated={handleNoteCreated}
      />
      <div className="h-16" />
    </main>
  );
};

const SubjectButton = ({ active, onClick, emoji, name }: { active: boolean; onClick: () => void; emoji: string; name: string }) => (
  <button
    onClick={onClick}
    className={`w-full text-left flex items-center gap-2 rounded-xl px-3 py-2 transition ${active ? "bg-primary text-primary-foreground shadow-soft" : "hover:bg-secondary text-foreground"}`}
  >
    <span className="text-base">{emoji}</span>
    <span className="text-sm font-medium truncate">{name}</span>
  </button>
);

export default Notes;
