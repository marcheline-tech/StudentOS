import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  Check,
  FileText,
  Image as ImageIcon,
  Link as LinkIcon,
  Loader2,
  Mic,
  Plus,
  Search,
  Sparkles,
  Target,
  Video as VideoIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Checkbox } from "@/components/ui/checkbox";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { NewNoteDialog } from "@/components/notes/NewNoteDialog";
import { cn } from "@/lib/utils";

type NoteListItem = {
  id: string;
  title: string;
  source_type: "text" | "pdf" | "image" | "audio" | "video" | "link";
  updated_at: string;
  summary: string | null;
};

type Props = {
  /** Called with selected note ids when user clicks "Start studying". */
  onStart: (noteIds: string[]) => void;
  /** User wants to leave study mode and go back to browsing. */
  onCancel: () => void;
};

/**
 * Full-screen picker shown when the user enters Study mode.
 * Lets them multi-select existing notes and/or add a brand-new note to the
 * session before launching the fullscreen study workspace.
 */
export const StudySessionPicker = ({ onStart, onCancel }: Props) => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState<NoteListItem[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [newNoteOpen, setNewNoteOpen] = useState(false);

  useEffect(() => {
    if (!user) return;
    (async () => {
      setLoading(true);
      const { data } = await supabase
        .from("notes")
        .select("id, title, source_type, updated_at, summary")
        .order("updated_at", { ascending: false });
      setNotes((data as NoteListItem[]) ?? []);
      setLoading(false);
    })();
  }, [user]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter((n) => n.title.toLowerCase().includes(q));
  }, [notes, search]);

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const onNoteCreated = async (id: string) => {
    // Refresh list and auto-select the new note.
    const { data } = await supabase
      .from("notes")
      .select("id, title, source_type, updated_at, summary")
      .order("updated_at", { ascending: false });
    setNotes((data as NoteListItem[]) ?? []);
    setSelected((prev) => new Set(prev).add(id));
  };

  return (
    <div className="container max-w-3xl px-4 py-8 animate-fade-up">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 mb-6">
        <Button variant="ghost" size="sm" onClick={onCancel} className="rounded-full gap-1.5">
          <ArrowLeft className="h-3.5 w-3.5" /> Back
        </Button>
        <div className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground font-mono">
          Study session
        </div>
        <div className="w-[68px]" />
      </div>

      <div className="text-center mb-8">
        <div className="mx-auto h-12 w-12 rounded-2xl bg-foreground text-background grid place-items-center">
          <Target className="h-5 w-5" />
        </div>
        <h1 className="mt-4 text-2xl md:text-3xl font-semibold tracking-tight">
          Pick what you'd like to study
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Select one or more notes from your library, or add a new one.
        </p>
      </div>

      {/* Search + New note */}
      <div className="flex items-center gap-2 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search your notes…"
            className="pl-9 h-10 rounded-xl"
          />
        </div>
        <Button
          variant="outline"
          className="rounded-xl gap-1.5 h-10"
          onClick={() => setNewNoteOpen(true)}
        >
          <Plus className="h-3.5 w-3.5" /> New note
        </Button>
      </div>

      {/* Notes list */}
      <div className="glass rounded-2xl p-2">
        <ScrollArea className="h-[42vh] min-h-[280px] pr-2">
          {loading && (
            <div className="grid place-items-center py-16">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          )}
          {!loading && filtered.length === 0 && (
            <div className="grid place-items-center py-16 px-6 text-center">
              <BookOpen className="h-6 w-6 text-muted-foreground mb-3" />
              <p className="text-sm text-muted-foreground max-w-xs">
                {notes.length === 0
                  ? "You don't have any notes yet. Add a new one to start studying."
                  : "No notes match your search."}
              </p>
            </div>
          )}
          <div className="space-y-1">
            {filtered.map((n) => {
              const isSelected = selected.has(n.id);
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => toggle(n.id)}
                  className={cn(
                    "w-full text-left rounded-xl border p-3 transition-all flex items-center gap-3",
                    isSelected
                      ? "border-foreground/30 bg-foreground/5"
                      : "border-transparent hover:bg-foreground/5 hover:border-border/60",
                  )}
                >
                  <div
                    className={cn(
                      "h-5 w-5 shrink-0 rounded-md border grid place-items-center transition-colors",
                      isSelected
                        ? "bg-foreground border-foreground text-background"
                        : "border-border",
                    )}
                  >
                    {isSelected && <Check className="h-3 w-3" />}
                  </div>
                  <span className="h-9 w-9 rounded-lg bg-foreground/5 text-foreground/70 grid place-items-center shrink-0">
                    <SourceIcon kind={n.source_type} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium truncate">{n.title}</div>
                    <div className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                      {n.summary && <Sparkles className="h-3 w-3" />}
                      {new Date(n.updated_at).toLocaleDateString()}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </ScrollArea>
      </div>

      {/* CTA */}
      <div className="mt-6 flex items-center justify-between gap-3 sticky bottom-4">
        <div className="text-xs text-muted-foreground">
          {selected.size === 0
            ? "Select at least one note to begin."
            : `${selected.size} note${selected.size === 1 ? "" : "s"} selected`}
        </div>
        <Button
          size="lg"
          className="rounded-full shadow-soft px-6"
          disabled={selected.size === 0}
          onClick={() => onStart(Array.from(selected))}
        >
          <Target className="h-4 w-4 mr-1.5" /> Start studying
        </Button>
      </div>

      <NewNoteDialog
        open={newNoteOpen}
        onOpenChange={setNewNoteOpen}
        subjectId={null}
        onCreated={onNoteCreated}
      />
    </div>
  );
};

const SourceIcon = ({ kind }: { kind: NoteListItem["source_type"] }) => {
  const cls = "h-3.5 w-3.5";
  if (kind === "pdf") return <FileText className={cls} />;
  if (kind === "image") return <ImageIcon className={cls} />;
  if (kind === "audio") return <Mic className={cls} />;
  if (kind === "video") return <VideoIcon className={cls} />;
  if (kind === "link") return <LinkIcon className={cls} />;
  return <BookOpen className={cls} />;
};
