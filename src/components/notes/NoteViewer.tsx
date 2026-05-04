import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Sparkles,
  Loader2,
  FileText,
  Trash2,
  Image as ImageIcon,
  Mic,
  Link as LinkIcon,
  Video as VideoIcon,
  ChevronDown,
  ChevronUp,
  Layers,
  ListChecks,
  Network,
  Brain,
  Repeat,
  Lightbulb,
  Eye,
  EyeOff,
  Send,
  Plus,
  Upload,
  Maximize2,
  Minimize2,
  Expand,
  Shrink,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Markdown } from "./Markdown";
import { StudySet } from "./StudySet";
import { NoteChat } from "./NoteChat";
import { WeakSpots } from "./WeakSpots";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";

export type Note = {
  id: string;
  title: string;
  content: string | null;
  source_type: "text" | "pdf" | "image" | "audio" | "video" | "link";
  file_path: string | null;
  file_name: string | null;
  summary: string | null;
  subject_id?: string | null;
  /** Last picked study technique for this note. Persisted on `notes.study_mode`. */
  study_mode?: string | null;
};

export type StudyMode =
  | "standard"
  | "active_recall"
  | "spaced_repetition"
  | "feynman"
  | "blurting";

type NoteSourceKind = "text" | "pdf" | "image" | "audio" | "video" | "link";

type NoteSource = {
  id: string;
  note_id: string;
  source_type: NoteSourceKind;
  title: string;
  content: string | null;
  url: string | null;
  file_path: string | null;
  file_name: string | null;
  file_size: number | null;
  position: number;
};

type Props = {
  note: Note;
  onUpdated: (n: Note) => void;
  onDeleted: (id: string) => void;
  /**
   * Which slice of the workspace to render.
   * - "center":  hero — summary (sticky/collapsible) + quick actions + study mode + content.
   * - "chat":    persistent AI chat panel only.
   * - "outputs": AI outputs (study sets, weak spots) only.
   * - "source":  legacy — original note card.
   * - "ai":      legacy — tabbed AI surface.
   * - undefined: legacy stacked layout.
   */
  view?: "center" | "chat" | "outputs" | "source" | "ai";
  /** Study mode lifted to the page so center + outputs stay in sync. */
  studyMode?: StudyMode;
  onStudyModeChange?: (m: StudyMode) => void;
  /** Open Outputs panel on a specific output (e.g. "Generate quiz" CTA). */
  onRequestOutput?: (mode: "flashcards" | "mcq" | "open" | "mindmap" | "table") => void;
};

type SummaryMode = "normal" | "tall" | "fullscreen";
const summaryModeStorageKey = (noteId: string) => `notes:summary-mode:${noteId}`;
const summaryHeightStorageKey = (noteId: string) => `notes:summary-height:${noteId}`;
const summaryOpenStorageKey = (noteId: string) => `notes:summary-open:${noteId}`;
// Legacy boolean key — migrated on first load so existing users keep their preference.
const legacySummaryFocusStorageKey = (noteId: string) => `notes:summary-focus:${noteId}`;

const STUDY_MODES: {
  value: StudyMode;
  label: string;
  blurb: string;
  icon: typeof Brain;
}[] = [
  { value: "standard", label: "Standard", blurb: "Read freely", icon: Sparkles },
  { value: "active_recall", label: "Active recall", blurb: "Hides summary — quiz first", icon: Brain },
  { value: "spaced_repetition", label: "Spaced rep", blurb: "Prioritize flashcards", icon: Repeat },
  { value: "feynman", label: "Feynman", blurb: "Explain it in your own words", icon: Lightbulb },
  { value: "blurting", label: "Blurting", blurb: "Hide note — recall everything", icon: EyeOff },
];

export const NoteViewer = ({
  note,
  onUpdated,
  onDeleted,
  view,
  studyMode = "standard",
  onStudyModeChange,
  onRequestOutput,
}: Props) => {
  const { user } = useAuth();
  const [summarizing, setSummarizing] = useState(false);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [sources, setSources] = useState<NoteSource[]>([]);
  const [sourcesLoading, setSourcesLoading] = useState(false);
  const [selectedSourceIds, setSelectedSourceIds] = useState<string[]>([note.id]);
  const [sourceDialogOpen, setSourceDialogOpen] = useState(false);
  const [addingSource, setAddingSource] = useState(false);
  const [sourceTab, setSourceTab] = useState<NoteSourceKind>("text");
  const [sourceTitle, setSourceTitle] = useState("");
  const [sourceText, setSourceText] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [searchParams] = useSearchParams();
  const autoStartReview = searchParams.get("review") === "1";

  // Per-mode UI toggles
  const [summaryOpen, setSummaryOpen] = useState(true);
  // Tri-state focus: "normal" (inline), "tall" (fills the center column),
  // "fullscreen" (overlay over the whole viewport, other columns hidden).
  const [summaryMode, setSummaryMode] = useState<SummaryMode>("normal");
  const summaryFocus = summaryMode !== "normal";
  const [combinedSourcesOpen, setCombinedSourcesOpen] = useState(true);
  const [revealNote, setRevealNote] = useState(false);
  const summaryTouchStartY = useRef<number | null>(null);
  const summaryTouchStartX = useRef<number | null>(null);
  const summaryCardRef = useRef<HTMLDivElement | null>(null);
  const [summaryHeight, setSummaryHeight] = useState<number | null>(null);
  // Scroll position inside the summary body — preserved across mode swaps.
  const inlineSummaryScrollRef = useRef<HTMLDivElement | null>(null);
  const fullscreenSummaryScrollRef = useRef<HTMLDivElement | null>(null);
  const savedSummaryScroll = useRef(0);

  // Reset per-note transient UI state
  useEffect(() => {
    // Restore open/collapsed state per note (defaults to open).
    const storedOpen = localStorage.getItem(summaryOpenStorageKey(note.id));
    setSummaryOpen(storedOpen === null ? true : storedOpen !== "false");
    // Restore mode (with one-time migration from the old boolean key).
    const stored = localStorage.getItem(summaryModeStorageKey(note.id));
    if (stored === "normal" || stored === "tall" || stored === "fullscreen") {
      setSummaryMode(stored);
    } else {
      const legacy = localStorage.getItem(legacySummaryFocusStorageKey(note.id));
      setSummaryMode(legacy === "true" ? "tall" : "normal");
    }
    const storedH = localStorage.getItem(summaryHeightStorageKey(note.id));
    const parsed = storedH ? Number.parseInt(storedH, 10) : NaN;
    setSummaryHeight(Number.isFinite(parsed) && parsed > 0 ? parsed : null);
    setCombinedSourcesOpen(true);
    setRevealNote(false);
    setSourceDialogOpen(false);
  }, [note.id]);

  useEffect(() => {
    localStorage.setItem(summaryModeStorageKey(note.id), summaryMode);
  }, [note.id, summaryMode]);

  useEffect(() => {
    localStorage.setItem(summaryOpenStorageKey(note.id), String(summaryOpen));
  }, [note.id, summaryOpen]);

  // Persist user-driven height changes (drag handle on the card) per note.
  // Only listen while the user is actively dragging the resize handle —
  // otherwise the ResizeObserver feeds back into the inline style we set
  // and causes the scroll container to jitter.
  useEffect(() => {
    if (summaryFocus) return; // focus modes use larger fixed heights
    const el = summaryCardRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    let dragging = false;
    let raf = 0;

    const observer = new ResizeObserver((entries) => {
      if (!dragging) return;
      const entry = entries[0];
      if (!entry) return;
      const next = Math.round(entry.contentRect.height);
      if (next <= 0) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        setSummaryHeight((prev) => (prev === next ? prev : next));
        try {
          localStorage.setItem(summaryHeightStorageKey(note.id), String(next));
        } catch {
          /* storage quota — non-fatal */
        }
      });
    });

    const onPointerDown = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      // Native resize handle sits in the bottom-right ~16px corner.
      if (e.clientX > rect.right - 20 && e.clientY > rect.bottom - 20) {
        dragging = true;
      }
    };
    const onPointerUp = () => {
      dragging = false;
    };

    el.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointerup", onPointerUp);
    observer.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      el.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [note.id, summaryFocus, note.summary]);

  // Capture scroll position before mode flips, restore it in the new container
  // so going inline ↔ fullscreen ↔ tall keeps the user where they were reading.
  const prevSummaryModeRef = useRef<SummaryMode>(summaryMode);
  useLayoutEffect(() => {
    const prev = prevSummaryModeRef.current;
    if (prev === summaryMode) return;
    const fromEl = prev === "fullscreen" ? fullscreenSummaryScrollRef.current : inlineSummaryScrollRef.current;
    if (fromEl) savedSummaryScroll.current = fromEl.scrollTop;
    const toEl = summaryMode === "fullscreen" ? fullscreenSummaryScrollRef.current : inlineSummaryScrollRef.current;
    if (toEl) toEl.scrollTop = savedSummaryScroll.current;
    prevSummaryModeRef.current = summaryMode;
  }, [summaryMode]);

  // Esc exits fullscreen / tall focus, and lock body scroll while fullscreen.
  useEffect(() => {
    if (summaryMode === "normal") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, [contenteditable=true]")) return;
      e.preventDefault();
      setSummaryMode("normal");
    };
    window.addEventListener("keydown", onKey);
    if (summaryMode === "fullscreen" && typeof document !== "undefined") {
      const prev = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = prev;
        window.removeEventListener("keydown", onKey);
      };
    }
    return () => window.removeEventListener("keydown", onKey);
  }, [summaryMode]);

  useEffect(() => {
    let cancelled = false;
    setSourcesLoading(true);
    supabase
      .from("note_sources")
      .select("id, note_id, source_type, title, content, url, file_path, file_name, file_size, position")
      .eq("note_id", note.id)
      .order("position", { ascending: true })
      .order("created_at", { ascending: true })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) console.error("load note sources:", error);
        const loadedSources = ((data ?? []) as NoteSource[]).filter((source) => source.note_id === note.id);
        setSources(loadedSources);
        setSelectedSourceIds((prev) => {
          const allowed = new Set([note.id, ...loadedSources.map((source) => source.id)]);
          const kept = prev.filter((id) => allowed.has(id));
          return kept.length ? kept : [note.id, ...loadedSources.map((source) => source.id)];
        });
        setSourcesLoading(false);
      });
    return () => { cancelled = true; };
  }, [note.id]);

  // Listen for global "request summarize" events (keyboard shortcut)
  useEffect(() => {
    if (view !== "center") return;
    const handler = (e: Event) => {
      const ce = e as CustomEvent<{ noteId?: string }>;
      if (ce.detail?.noteId && ce.detail.noteId !== note.id) return;
      summarize();
    };
    window.addEventListener("notes:summarize", handler);
    return () => window.removeEventListener("notes:summarize", handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note.id, view]);

  // Generate a short-lived signed URL for image/audio/video previews
  useEffect(() => {
    let cancelled = false;
    setSignedUrl(null);
    if (
      note.file_path &&
      (note.source_type === "image" || note.source_type === "audio" || note.source_type === "video")
    ) {
      supabase.storage.from("notes").createSignedUrl(note.file_path, 60 * 30).then(({ data }) => {
        if (!cancelled) setSignedUrl(data?.signedUrl ?? null);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [note.file_path, note.source_type]);

  const summarize = async () => {
    setSummarizing(true);
    try {
      const { data, error } = await supabase.functions.invoke("summarize-note", {
        body: { noteId: note.id },
      });
      if (error) throw error;
      const summary = (data as { summary?: string })?.summary;
      if (!summary) throw new Error("No summary returned");
      onUpdated({ ...note, summary });
      toast.success("Summary ready ✨");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to summarize";
      toast.error(msg);
    } finally {
      setSummarizing(false);
    }
  };

  const remove = async () => {
    if (note.file_path) {
      await supabase.storage.from("notes").remove([note.file_path]);
    }
    const sourcePaths = sources.map((source) => source.file_path).filter(Boolean) as string[];
    if (sourcePaths.length) await supabase.storage.from("notes").remove(sourcePaths);
    const { error } = await supabase.from("notes").delete().eq("id", note.id);
    if (error) return toast.error(error.message);
    toast.success("Note deleted");
    onDeleted(note.id);
  };

  const resetSourceForm = () => {
    setSourceTitle("");
    setSourceText("");
    setSourceUrl("");
    setSourceFile(null);
    setSourceTab("text");
  };

  const addSource = async () => {
    if (!user) return;
    const title = sourceTitle.trim();
    if (!title) return toast.error("Add a source title");
    if (sourceTab === "text" && !sourceText.trim()) return toast.error("Paste source text first");
    if (sourceTab === "link") {
      try {
        const u = new URL(sourceUrl.trim());
        if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error("Invalid URL");
      } catch {
        return toast.error("Enter a valid source URL");
      }
    }
    if (["pdf", "image", "audio", "video"].includes(sourceTab) && !sourceFile) return toast.error("Choose a file first");

    setAddingSource(true);
    try {
      let file_path: string | null = null;
      let file_name: string | null = null;
      let file_size: number | null = null;
      if (sourceFile && sourceTab !== "text" && sourceTab !== "link") {
        const safeName = sourceFile.name.replace(/[^a-zA-Z0-9_.-]/g, "_");
        file_path = `${user.id}/${note.id}/sources/${crypto.randomUUID()}-${safeName}`;
        file_name = sourceFile.name;
        file_size = sourceFile.size;
        const { error: uploadError } = await supabase.storage
          .from("notes")
          .upload(file_path, sourceFile, { contentType: sourceFile.type || undefined, upsert: false });
        if (uploadError) throw uploadError;
      }

      const { data, error } = await supabase
        .from("note_sources")
        .insert({
          user_id: user.id,
          note_id: note.id,
          source_type: sourceTab,
          title: title.slice(0, 200),
          content: sourceTab === "text" ? sourceText.trim() : null,
          url: sourceTab === "link" ? sourceUrl.trim() : null,
          file_path,
          file_name: sourceTab === "link" ? sourceUrl.trim() : file_name,
          file_size,
          position: sources.length,
        })
        .select("id, note_id, source_type, title, content, url, file_path, file_name, file_size, position")
        .single();
      if (error) throw error;
      setSources((prev) => [...prev, data as NoteSource]);
      resetSourceForm();
      setSourceDialogOpen(false);
      toast.success("Source added");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add source");
    } finally {
      setAddingSource(false);
    }
  };

  const removeSource = async (source: NoteSource) => {
    if (source.file_path) await supabase.storage.from("notes").remove([source.file_path]);
    const { error } = await supabase.from("note_sources").delete().eq("id", source.id);
    if (error) return toast.error(error.message);
    setSources((prev) => prev.filter((item) => item.id !== source.id));
    setSelectedSourceIds((prev) => prev.filter((id) => id !== source.id));
    toast.success("Source removed");
  };

  const primarySource = useMemo<NoteSource>(() => ({
    id: note.id,
    note_id: note.id,
    source_type: note.source_type,
    title: note.title,
    content: note.content,
    url: note.source_type === "link" ? note.file_name : null,
    file_path: note.file_path,
    file_name: note.file_name,
    file_size: null,
    position: -1,
  }), [note.content, note.file_name, note.file_path, note.id, note.source_type, note.title]);
  const sourceItems = useMemo(() => [primarySource, ...sources], [primarySource, sources]);
  const allSourceIds = useMemo(() => sourceItems.map((source) => source.id), [sourceItems]);
  const selectedSourcesForPreview = useMemo(
    () => sourceItems.filter((source) => selectedSourceIds.includes(source.id)),
    [selectedSourceIds, sourceItems],
  );
  const selectedCount = selectedSourceIds.filter((id) => allSourceIds.includes(id)).length;
  const toggleSourceSelection = (sourceId: string) => {
    setSelectedSourceIds((prev) => {
      if (prev.includes(sourceId)) {
        const next = prev.filter((id) => id !== sourceId);
        return next.length ? next : prev;
      }
      return [...prev, sourceId];
    });
  };

  const summarizeLabel =
    note.source_type === "image"
      ? "Extract & summarize"
      : note.source_type === "audio"
        ? "Transcribe & summarize"
        : note.source_type === "video"
          ? "Transcribe & summarize"
          : note.source_type === "link"
            ? "Summarize"
            : note.summary
              ? "Regenerate summary"
              : "Summarize";

  const hasContext = !!note.summary || !!note.content || sources.length > 0;

  const handleSummaryTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    if (!summaryFocus) return;
    const touch = event.touches[0];
    summaryTouchStartY.current = touch.clientY;
    summaryTouchStartX.current = touch.clientX;
  };

  const handleSummaryTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    if (!summaryFocus || summaryTouchStartY.current === null || summaryTouchStartX.current === null) return;
    const touch = event.changedTouches[0];
    const deltaY = touch.clientY - summaryTouchStartY.current;
    const deltaX = Math.abs(touch.clientX - summaryTouchStartX.current);
    summaryTouchStartY.current = null;
    summaryTouchStartX.current = null;
    if (deltaY > 80 && deltaX < 80) setSummaryMode("normal");
  };

  // Behavior flags driven by study technique
  const hideSummaryInitially = studyMode === "active_recall";
  const hideNoteInitially = studyMode === "blurting";

  // ---------------- CENTER VIEW (new hero workspace) ----------------
  const centerBlock = (
    <div className="flex flex-col h-full animate-fade-in">
      {/* Header — title + meta + delete */}
      <div className={cn("px-4 pt-4 pb-3 sm:px-6 sm:pt-6 flex items-start justify-between gap-3 shrink-0", summaryFocus && "hidden")}>
        <div className="min-w-0">
          <div className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground font-mono">
            {note.source_type}
          </div>
          <h2 className="mt-1 text-xl md:text-2xl font-semibold tracking-tight truncate">
            {note.title}
          </h2>
        </div>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="rounded-full text-muted-foreground hover:text-destructive h-8 w-8 shrink-0"
              aria-label="Delete note"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent className="rounded-2xl">
            <AlertDialogHeader>
              <AlertDialogTitle>Delete this note?</AlertDialogTitle>
              <AlertDialogDescription>This can't be undone.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={remove}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      {/* Quick actions — generate / summarize */}
      <div className={cn("px-4 pb-3 sm:px-6 flex flex-wrap items-center gap-2 shrink-0", summaryFocus && "hidden")}>
        <Button
          size="sm"
          onClick={summarize}
          disabled={summarizing}
          className="rounded-full shadow-soft"
        >
          {summarizing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
          ) : (
            <Sparkles className="h-3.5 w-3.5 mr-1.5" />
          )}
          {summarizeLabel}
        </Button>
        <QuickActionBtn
          icon={ListChecks}
          label="Generate quiz"
          disabled={!hasContext}
          onClick={() => onRequestOutput?.("mcq")}
        />
        <QuickActionBtn
          icon={Layers}
          label="Flashcards"
          disabled={!hasContext}
          onClick={() => onRequestOutput?.("flashcards")}
        />
        <QuickActionBtn
          icon={Network}
          label="Mind map"
          disabled={!hasContext}
          onClick={() => onRequestOutput?.("mindmap")}
        />
        <Button
          size="sm"
          variant="outline"
          onClick={() => setSourceDialogOpen(true)}
          className="rounded-full text-xs gap-1.5"
        >
          <Plus className="h-3.5 w-3.5" /> Add source
        </Button>
      </div>

      <Dialog open={sourceDialogOpen} onOpenChange={(open) => { if (!addingSource) setSourceDialogOpen(open); if (!open) resetSourceForm(); }}>
        <DialogContent className="sm:max-w-xl rounded-2xl">
          <DialogHeader>
            <DialogTitle>Add source</DialogTitle>
            <DialogDescription>Add another text, link, or file source to this note.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Input value={sourceTitle} onChange={(e) => setSourceTitle(e.target.value)} placeholder="Source title" className="h-11 rounded-xl" />
            <Tabs value={sourceTab} onValueChange={(value) => { setSourceTab(value as NoteSourceKind); setSourceFile(null); }}>
              <TabsList className="rounded-full flex-wrap h-auto">
                <TabsTrigger value="text" className="rounded-full"><FileText className="h-4 w-4 mr-1.5" />Text</TabsTrigger>
                <TabsTrigger value="link" className="rounded-full"><LinkIcon className="h-4 w-4 mr-1.5" />Link</TabsTrigger>
                <TabsTrigger value="pdf" className="rounded-full"><Upload className="h-4 w-4 mr-1.5" />PDF</TabsTrigger>
                <TabsTrigger value="image" className="rounded-full"><ImageIcon className="h-4 w-4 mr-1.5" />Image</TabsTrigger>
                <TabsTrigger value="audio" className="rounded-full"><Mic className="h-4 w-4 mr-1.5" />Audio</TabsTrigger>
                <TabsTrigger value="video" className="rounded-full"><VideoIcon className="h-4 w-4 mr-1.5" />Video</TabsTrigger>
              </TabsList>
              <TabsContent value="text" className="mt-3">
                <Textarea value={sourceText} onChange={(e) => setSourceText(e.target.value)} placeholder="Paste source text…" rows={7} className="rounded-xl resize-none" />
              </TabsContent>
              <TabsContent value="link" className="mt-3">
                <Input type="url" inputMode="url" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="https://…" className="h-11 rounded-xl" />
              </TabsContent>
              {(["pdf", "image", "audio", "video"] as const).map((kind) => (
                <TabsContent key={kind} value={kind} className="mt-3">
                  <label className="block rounded-xl border border-dashed border-border bg-secondary/40 p-6 text-center cursor-pointer hover:bg-secondary transition">
                    <input type="file" accept={kind === "pdf" ? "application/pdf" : `${kind}/*`} className="hidden" onChange={(e) => setSourceFile(e.target.files?.[0] ?? null)} />
                    <Upload className="h-5 w-5 mx-auto text-muted-foreground" />
                    <div className="mt-2 text-sm">{sourceFile ? <span className="font-medium">{sourceFile.name}</span> : `Choose ${kind} file`}</div>
                  </label>
                </TabsContent>
              ))}
            </Tabs>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setSourceDialogOpen(false)} disabled={addingSource}>Cancel</Button>
            <Button onClick={addSource} disabled={addingSource} className="rounded-full">
              {addingSource && <Loader2 className="h-4 w-4 animate-spin mr-1.5" />} Add source
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Study mode selector */}
      {onStudyModeChange && (
        <div className={cn("px-4 pb-4 sm:px-6 shrink-0", summaryFocus && "hidden")}>
          <div className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground font-mono mb-2">
            Study mode
          </div>
          <div className="flex flex-wrap gap-1.5">
            {STUDY_MODES.map((m) => {
              const Icon = m.icon;
              const active = studyMode === m.value;
              return (
                <button
                  key={m.value}
                  onClick={() => onStudyModeChange(m.value)}
                  title={m.blurb}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition border",
                    active
                      ? "bg-foreground text-background border-foreground"
                      : "border-border/60 bg-foreground/5 text-foreground/75 hover:bg-foreground/10",
                  )}
                >
                  <Icon className="h-3 w-3" />
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Scrollable body — sticky summary on top, then content */}
      <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-4 pb-5 sm:px-6 sm:pb-6 space-y-5">
        <div className={cn("glass-soft rounded-xl p-3", summaryFocus && "hidden")}>
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground font-mono">
                Sources
              </h3>
              <p className="mt-0.5 text-[11px] text-muted-foreground">{selectedCount} selected for study generation</p>
            </div>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="sm" onClick={() => setSelectedSourceIds(allSourceIds)} className="h-7 rounded-full text-xs">
                All
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setSourceDialogOpen(true)} className="h-7 rounded-full text-xs gap-1">
                <Plus className="h-3.5 w-3.5" /> Add
              </Button>
            </div>
          </div>
          <div className="mt-2 space-y-1.5">
            <SourceRow
              source={primarySource}
              primary
              selected={selectedSourceIds.includes(note.id)}
              onToggle={() => toggleSourceSelection(note.id)}
            />
            {sources.map((source) => (
              <SourceRow
                key={source.id}
                source={source}
                selected={selectedSourceIds.includes(source.id)}
                onToggle={() => toggleSourceSelection(source.id)}
                onRemove={() => removeSource(source)}
              />
            ))}
            {sourcesLoading && <div className="text-xs text-muted-foreground px-2 py-1">Loading sources…</div>}
          </div>
          <div className="glass-soft mt-3 overflow-hidden rounded-xl">
            <button
              type="button"
              onClick={() => setCombinedSourcesOpen((open) => !open)}
              className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left transition-colors hover:bg-foreground/5"
            >
              <h4 className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground font-mono">
                Combined Sources
              </h4>
              <span className="flex items-center gap-2">
                <span className="rounded-full bg-foreground/10 px-2 py-0.5 text-[10px] text-muted-foreground">
                  {selectedSourcesForPreview.length} included
                </span>
                {combinedSourcesOpen ? (
                  <ChevronUp className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                )}
              </span>
            </button>
            <div
              className={cn(
                "grid transition-[grid-template-rows,opacity] duration-300 ease-out",
                combinedSourcesOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
              )}
            >
              <div className="min-h-0 overflow-hidden">
                <div className="grid min-h-24 max-h-[48dvh] resize-y gap-1.5 overflow-auto px-3 pb-3 pt-0 overscroll-contain">
                  {selectedSourcesForPreview.map((source) => (
                    <CombinedSourcePreview key={source.id} source={source} primary={source.id === note.id} />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Sticky summary (inline) — hidden while fullscreen overlay is active */}
        {note.summary && summaryMode !== "fullscreen" && (
          <div
              className={cn(
                "sticky top-0 z-10 isolate mb-3 -mx-4 px-4 sm:-mx-6 sm:px-6",
                // Subtle translucent veil — keeps the card from visually
                // merging with content scrolling underneath without making
                // the summary panel look opaque.
                "bg-gradient-to-b from-background/40 via-background/20 to-transparent backdrop-blur-sm",
                summaryMode === "tall" ? "pt-4 pb-5 min-h-full" : "pt-2 pb-4",
            )}
            onTouchStart={handleSummaryTouchStart}
            onTouchEnd={handleSummaryTouchEnd}
          >
            <div
              ref={summaryCardRef}
              style={
                summaryMode === "tall" || !summaryOpen || summaryHeight == null
                  ? undefined
                  : { height: summaryHeight }
              }
              className={cn(
                "glass flex flex-col rounded-2xl transition-[height,max-height,min-height] duration-300 ease-out",
                summaryMode === "tall"
                  ? "min-h-[calc(100dvh-7rem)]"
                  : summaryOpen
                    ? "min-h-44 max-h-[72dvh] resize-y overflow-hidden sm:max-h-[78dvh]"
                    : "min-h-0 max-h-14 overflow-hidden",
              )}
            >
              {summaryMode === "tall" && <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-foreground/20 sm:hidden" />}
              <SummaryHeader
                mode={summaryMode}
                open={summaryOpen}
                onToggleOpen={() => setSummaryOpen((o) => !o)}
                onSetMode={(m) => {
                  setSummaryOpen(true);
                  setSummaryMode(m);
                }}
                hideSummaryInitially={hideSummaryInitially}
              />
              {summaryOpen && !hideSummaryInitially && (
                <div
                  ref={inlineSummaryScrollRef}
                  className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-5 sm:px-5", summaryMode === "tall" && "text-base leading-relaxed sm:text-lg")}
                >
                  <Markdown>{note.summary}</Markdown>
                </div>
              )}
              {summaryOpen && hideSummaryInitially && (
                <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pb-4">
                  <p className="text-sm text-muted-foreground">
                    Try the quiz on the right first — then come back to check yourself.
                  </p>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mt-2 -ml-2"
                    onClick={() => onStudyModeChange?.("standard")}
                  >
                    <Eye className="h-3.5 w-3.5 mr-1.5" /> Reveal anyway
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Placeholder so other columns stay where they were while the
            fullscreen overlay is open — preserves scroll position. */}
        {note.summary && summaryMode === "fullscreen" && (
          <div className="mb-3 -mx-4 sm:-mx-6 px-4 sm:px-6">
            <button
              type="button"
              onClick={() => setSummaryMode("normal")}
              className="glass flex w-full items-center justify-between gap-2 rounded-2xl px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground hover:text-foreground"
            >
              <span className="flex items-center gap-2">
                <Sparkles className="h-3.5 w-3.5" /> AI Summary
                <span className="rounded-full bg-foreground/10 px-1.5 py-0.5 text-[10px] normal-case tracking-normal">
                  Open in fullscreen
                </span>
              </span>
              <Shrink className="h-4 w-4" />
            </button>
          </div>
        )}

        {!note.summary && hasContext && (
          <div className="rounded-xl border border-dashed border-border/60 p-5 text-center text-sm text-muted-foreground">
            No summary yet.{" "}
            <button
              onClick={summarize}
              disabled={summarizing}
              className="text-foreground font-medium underline-offset-2 hover:underline"
            >
              {summarizeLabel}
            </button>{" "}
            to pin one here.
          </div>
        )}

        {/* Feynman prompt */}
        {studyMode === "feynman" && hasContext && !summaryFocus && (
          <FeynmanPanel noteId={note.id} noteTitle={note.title} />
        )}

        {/* Media preview */}
        {note.file_name && note.source_type !== "text" && !summaryFocus && (
          note.source_type === "link" ? (
            <a
              href={note.file_name}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-secondary text-secondary-foreground hover:bg-secondary/80 transition-colors text-xs px-3 py-1.5 max-w-full"
            >
              <LinkIcon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{note.file_name}</span>
            </a>
          ) : (
            <div className="inline-flex items-center gap-2 rounded-full bg-secondary text-secondary-foreground text-xs px-3 py-1.5">
              {note.source_type === "image" ? (
                <ImageIcon className="h-3.5 w-3.5" />
              ) : note.source_type === "audio" ? (
                <Mic className="h-3.5 w-3.5" />
              ) : note.source_type === "video" ? (
                <VideoIcon className="h-3.5 w-3.5" />
              ) : (
                <FileText className="h-3.5 w-3.5" />
              )}
              {note.file_name}
            </div>
          )
        )}

        {note.source_type === "image" && signedUrl && !summaryFocus && (
          <div className="rounded-xl overflow-hidden border border-border bg-secondary/40">
            <img src={signedUrl} alt={note.title} className="w-full max-h-[480px] object-contain" />
          </div>
        )}

        {note.source_type === "audio" && signedUrl && !summaryFocus && (
          <div className="rounded-xl border border-border bg-secondary/40 p-4">
            <audio src={signedUrl} controls className="w-full" />
          </div>
        )}

        {note.source_type === "video" && signedUrl && !summaryFocus && (
          <div className="rounded-xl overflow-hidden border border-border bg-black">
            <video src={signedUrl} controls className="w-full max-h-[480px] bg-black" />
          </div>
        )}

        {/* Original content */}
        {note.content && !summaryFocus && (
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground font-mono">
                Original note
              </h3>
              {hideNoteInitially && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setRevealNote((r) => !r)}
                  className="h-7 text-xs"
                >
                  {revealNote ? (
                    <><EyeOff className="h-3.5 w-3.5 mr-1.5" /> Hide</>
                  ) : (
                    <><Eye className="h-3.5 w-3.5 mr-1.5" /> Reveal note</>
                  )}
                </Button>
              )}
            </div>
            {hideNoteInitially && !revealNote ? (
              <div className="mt-2 rounded-xl border border-dashed border-border/60 p-6 text-center text-sm text-muted-foreground">
                <Lightbulb className="h-4 w-4 mx-auto mb-2 opacity-70" />
                Note hidden. Try to recall everything you know — then reveal to compare.
              </div>
            ) : (
              <pre className="mt-2 whitespace-pre-wrap break-words text-sm text-foreground/85 font-sans leading-relaxed">
                {note.content}
              </pre>
            )}
          </div>
        )}

        {!note.content && note.source_type === "text" && (
          <div className="rounded-xl border border-dashed border-border/60 p-6 text-center text-sm text-muted-foreground">
            No content. Use the AI tools to generate a summary or study set.
          </div>
        )}
      </div>
    </div>
  );

  // ---------------- CHAT VIEW (panel) ----------------
  const chatBlock = (
    <div className="flex flex-col h-full animate-fade-in min-h-0">
      <NoteChat noteId={note.id} hasContext={hasContext} embedded />
    </div>
  );

  // ---------------- OUTPUTS VIEW (study set + weak spots, tabbed) ----------------
  const outputInitial = useMemo<"flashcards" | "mcq" | "open" | "mindmap" | "table">(() => {
    if (studyMode === "spaced_repetition") return "flashcards";
    if (studyMode === "active_recall") return "mcq";
    if (studyMode === "feynman" || studyMode === "blurting") return "open";
    return "flashcards";
  }, [studyMode]);

  const outputsBlock = (
    <Tabs defaultValue="study" className="flex flex-col h-full animate-fade-in">
      <TabsList className="rounded-xl bg-foreground/5 p-1 self-start mx-4 mt-4">
        <TabsTrigger value="study" className="rounded-lg text-xs">
          Study set
        </TabsTrigger>
        <TabsTrigger value="weak" className="rounded-lg text-xs">
          Weak spots
        </TabsTrigger>
      </TabsList>
      <TabsContent value="study" className="mt-2 flex-1 min-h-0 overflow-y-auto no-scrollbar px-4 pb-4 data-[state=inactive]:hidden">
        <StudySet
          key={`${note.id}-${outputInitial}`}
          noteId={note.id}
          hasSummary={hasContext}
          autoStartReview={autoStartReview}
          initialMode={outputInitial}
          selectedSourceIds={selectedSourceIds}
        />
      </TabsContent>
      <TabsContent value="weak" className="mt-2 flex-1 min-h-0 overflow-y-auto no-scrollbar px-4 pb-4 data-[state=inactive]:hidden">
        <WeakSpots noteId={note.id} />
      </TabsContent>
    </Tabs>
  );

  // ---------------- LEGACY blocks (kept for compatibility) ----------------
  const sourceBlock = (
    <div className="animate-fade-in">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs text-muted-foreground uppercase tracking-wide">{note.source_type}</div>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight truncate">{note.title}</h2>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button onClick={summarize} disabled={summarizing} size="sm" className="rounded-full shadow-soft">
            {summarizing ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : <Sparkles className="h-4 w-4 mr-1.5" />}
            <span className="hidden sm:inline">{summarizeLabel}</span>
          </Button>
        </div>
      </div>
      {note.content && (
        <pre className="mt-6 whitespace-pre-wrap break-words text-sm text-foreground/85 font-sans leading-relaxed">
          {note.content}
        </pre>
      )}
    </div>
  );

  const aiBlock = (
    <Tabs defaultValue="summary" className="flex flex-col h-full animate-fade-in">
      <TabsList className="rounded-xl bg-foreground/5 p-1 self-start">
        <TabsTrigger value="summary" className="rounded-lg text-xs">Summary</TabsTrigger>
        <TabsTrigger value="study" className="rounded-lg text-xs">Study set</TabsTrigger>
        <TabsTrigger value="weak" className="rounded-lg text-xs">Weak spots</TabsTrigger>
        <TabsTrigger value="chat" className="rounded-lg text-xs">Chat</TabsTrigger>
      </TabsList>
      <TabsContent value="summary" className="mt-4 flex-1 min-h-0 data-[state=inactive]:hidden">
        {note.summary ? <Markdown>{note.summary}</Markdown> : <p className="text-sm text-muted-foreground">No summary.</p>}
      </TabsContent>
      <TabsContent value="study" className="mt-4 flex-1 min-h-0 data-[state=inactive]:hidden">
        <StudySet noteId={note.id} hasSummary={hasContext} autoStartReview={autoStartReview} selectedSourceIds={selectedSourceIds} />
      </TabsContent>
      <TabsContent value="weak" className="mt-4 flex-1 min-h-0 data-[state=inactive]:hidden">
        <WeakSpots noteId={note.id} />
      </TabsContent>
      <TabsContent value="chat" className="mt-4 flex-1 min-h-0 data-[state=inactive]:hidden">
        <NoteChat noteId={note.id} hasContext={hasContext} />
      </TabsContent>
    </Tabs>
  );

  // Fullscreen overlay — rendered to document.body so it floats above the
  // entire app shell while leaving inline component state intact.
  const fullscreenOverlay =
    note.summary && summaryMode === "fullscreen" && typeof document !== "undefined"
      ? createPortal(
          <div
            className="fixed inset-0 z-[100] flex flex-col bg-background/70 backdrop-blur-2xl animate-fade-in"
            role="dialog"
            aria-modal="true"
            aria-label="AI Summary fullscreen"
            onMouseDown={(e) => {
              // Click anywhere outside the card returns to inline summary.
              if (e.target === e.currentTarget) setSummaryMode("normal");
            }}
          >
            <div
              className="mx-auto my-6 flex w-full max-w-4xl flex-1 min-h-0 flex-col px-4 sm:my-10 sm:px-6"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget) setSummaryMode("normal");
              }}
            >
              <div
                className="glass flex flex-col rounded-2xl flex-1 min-h-0 overflow-hidden"
                onMouseDown={(e) => e.stopPropagation()}
              >
                <SummaryHeader
                  mode={summaryMode}
                  open={summaryOpen}
                  onToggleOpen={() => setSummaryOpen((o) => !o)}
                  onSetMode={(m) => {
                    setSummaryOpen(true);
                    setSummaryMode(m);
                  }}
                  hideSummaryInitially={hideSummaryInitially}
                />
                {summaryOpen && !hideSummaryInitially && (
                  <div
                    ref={fullscreenSummaryScrollRef}
                    className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-8 text-base leading-relaxed sm:px-10 sm:text-lg"
                  >
                    <Markdown>{note.summary}</Markdown>
                  </div>
                )}
                {summaryOpen && hideSummaryInitially && (
                  <div className="min-h-0 overflow-y-auto overscroll-contain px-6 pb-6">
                    <p className="text-sm text-muted-foreground">
                      Try the quiz first — then come back to check yourself.
                    </p>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="mt-2 -ml-2"
                      onClick={() => onStudyModeChange?.("standard")}
                    >
                      <Eye className="h-3.5 w-3.5 mr-1.5" /> Reveal anyway
                    </Button>
                  </div>
                )}
              </div>
              <p className="mt-3 text-center text-[11px] text-muted-foreground">
                Press <kbd className="rounded border border-border/60 bg-foreground/5 px-1.5 py-0.5 font-mono text-[10px]">Esc</kbd> to exit
              </p>
            </div>
          </div>,
          document.body,
        )
      : null;

  // ---------------- Dispatch ----------------
  const block =
    view === "center" ? centerBlock
    : view === "chat" ? chatBlock
    : view === "outputs" ? outputsBlock
    : view === "source" ? sourceBlock
    : view === "ai" ? aiBlock
    : (
      <div className="glass rounded-2xl p-6 md:p-8 animate-fade-in">
        {sourceBlock}
        <div className="mt-8">{aiBlock}</div>
      </div>
    );

  return (
    <>
      {block}
      {fullscreenOverlay}
    </>
  );
};

/* ---------------- AI Summary header (collapse + tall + fullscreen) ---------------- */
const SummaryHeader = ({
  mode,
  open,
  onToggleOpen,
  onSetMode,
  hideSummaryInitially,
}: {
  mode: SummaryMode;
  open: boolean;
  onToggleOpen: () => void;
  onSetMode: (m: SummaryMode) => void;
  hideSummaryInitially: boolean;
}) => {
  const cycleTall = () => onSetMode(mode === "tall" ? "normal" : "tall");
  const cycleFullscreen = () => onSetMode(mode === "fullscreen" ? "normal" : "fullscreen");
  return (
    <div className="flex w-full items-center justify-between gap-2 px-4 py-3 sm:px-5">
      <button
        type="button"
        onClick={onToggleOpen}
        className="flex min-w-0 flex-1 items-center gap-2 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground hover:text-foreground"
      >
        <Sparkles className="h-3.5 w-3.5 shrink-0" /> AI Summary
        {hideSummaryInitially && (
          <span className="ml-1 rounded-full bg-foreground/10 px-1.5 py-0.5 text-[10px] normal-case tracking-normal">
            Hidden in active recall
          </span>
        )}
      </button>
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={cycleTall}
          className={cn(
            "grid h-8 w-8 place-items-center rounded-full text-muted-foreground transition hover:bg-foreground/10 hover:text-foreground",
            mode === "tall" && "bg-foreground/10 text-foreground",
          )}
          aria-pressed={mode === "tall"}
          aria-label={mode === "tall" ? "Exit tall mode" : "Fill column"}
          title={mode === "tall" ? "Exit tall mode" : "Fill column"}
        >
          {mode === "tall" ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>
        <button
          type="button"
          onClick={cycleFullscreen}
          className={cn(
            "grid h-8 w-8 place-items-center rounded-full text-muted-foreground transition hover:bg-foreground/10 hover:text-foreground",
            mode === "fullscreen" && "bg-foreground/10 text-foreground",
          )}
          aria-pressed={mode === "fullscreen"}
          aria-label={mode === "fullscreen" ? "Exit fullscreen" : "Open fullscreen"}
          title={mode === "fullscreen" ? "Exit fullscreen (Esc)" : "Open fullscreen"}
        >
          {mode === "fullscreen" ? <X className="h-4 w-4" /> : <Expand className="h-4 w-4" />}
        </button>
        <button
          type="button"
          onClick={onToggleOpen}
          className="grid h-8 w-8 place-items-center rounded-full text-muted-foreground transition hover:bg-foreground/10 hover:text-foreground"
          aria-label={open ? "Collapse summary" : "Expand summary"}
        >
          {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
};

/* ---------------- Quick action button ---------------- */
const SourceRow = ({
  source,
  primary,
  selected = true,
  onToggle,
  onRemove,
}: {
  source: NoteSource;
  primary?: boolean;
  selected?: boolean;
  onToggle?: () => void;
  onRemove?: () => void;
}) => {
  const Icon = source.source_type === "pdf" ? FileText
    : source.source_type === "image" ? ImageIcon
    : source.source_type === "audio" ? Mic
    : source.source_type === "video" ? VideoIcon
    : source.source_type === "link" ? LinkIcon
    : FileText;
  const href = source.url ?? (source.source_type === "link" ? source.file_name : null);
  return (
    <div className="glass-soft flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm">
      {onToggle && (
        <Checkbox checked={selected} onCheckedChange={onToggle} variant="glow" aria-label={`Use ${source.title} for study generation`} />
      )}
      <span className="h-7 w-7 rounded-md bg-foreground/5 grid place-items-center shrink-0">
        <Icon className="h-3.5 w-3.5 text-muted-foreground" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate font-medium">{source.title}</span>
          {primary && <span className="shrink-0 rounded-full bg-foreground/10 px-1.5 py-0.5 text-[10px] text-muted-foreground">main</span>}
        </div>
        <div className="text-[11px] text-muted-foreground truncate">
          {href ? <a href={href} target="_blank" rel="noopener noreferrer" className="hover:text-foreground">{href}</a> : source.file_name ?? source.source_type}
        </div>
      </div>
      {onRemove && (
        <Button variant="ghost" size="icon" onClick={onRemove} className="h-7 w-7 rounded-full text-muted-foreground hover:text-destructive" aria-label="Remove source">
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      )}
    </div>
  );
};

const CombinedSourcePreview = ({ source, primary }: { source: NoteSource; primary?: boolean }) => {
  const Icon = source.source_type === "pdf" ? FileText
    : source.source_type === "image" ? ImageIcon
    : source.source_type === "audio" ? Mic
    : source.source_type === "video" ? VideoIcon
    : source.source_type === "link" ? LinkIcon
    : FileText;
  const detail = source.file_name ?? source.url ?? source.source_type;
  const preview = source.content?.trim().replace(/\s+/g, " ");

  return (
    <div className="glass-soft flex items-start gap-2 rounded-md px-2.5 py-2">
      <span className="mt-0.5 h-6 w-6 rounded-md bg-foreground/5 grid place-items-center shrink-0">
        <Icon className="h-3.5 w-3.5 text-muted-foreground" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-xs font-medium">
          <span className="truncate">{source.title}</span>
          {primary && <span className="shrink-0 rounded-full bg-foreground/10 px-1.5 py-0.5 text-[10px] text-muted-foreground">main</span>}
        </div>
        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{preview || detail}</p>
      </div>
    </div>
  );
};

const QuickActionBtn = ({
  icon: Icon,
  label,
  onClick,
  disabled,
}: {
  icon: typeof Sparkles;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) => (
  <Button
    size="sm"
    variant="ghost"
    onClick={onClick}
    disabled={disabled}
    className="rounded-full text-xs gap-1.5 hover:bg-foreground/5 disabled:opacity-50"
  >
    <Icon className="h-3.5 w-3.5" />
    {label}
  </Button>
);

/* ---------------- Feynman explainer ---------------- */
const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chat-with-note`;

const FeynmanPanel = ({ noteId, noteTitle }: { noteId: string; noteTitle: string }) => {
  const [input, setInput] = useState("");
  const [feedback, setFeedback] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    const text = input.trim();
    if (!text || loading) return;
    setLoading(true);
    setFeedback("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      const resp = await fetch(CHAT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token ?? import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        },
        body: JSON.stringify({
          noteId,
          messages: [
            {
              role: "user",
              content:
                `I'm using the Feynman technique to study "${noteTitle}". ` +
                `Here's my plain-language explanation:\n\n${text}\n\n` +
                `Grade my explanation against the note. Be a kind tutor:\n` +
                `1. **Clarity score** out of 10 (one short sentence why).\n` +
                `2. **What I got right** — quick bullet list.\n` +
                `3. **Gaps or fuzzy spots** — concrete things I missed or oversimplified.\n` +
                `4. **One sharper way to say it** — a single improved sentence I could memorise.\n` +
                `Use markdown headings.`,
            },
          ],
        }),
      });

      if (!resp.ok || !resp.body) {
        if (resp.status === 429) throw new Error("Rate limit reached. Try again shortly.");
        if (resp.status === 402) throw new Error("AI credits exhausted.");
        const j = await resp.json().catch(() => ({}));
        throw new Error(j?.error ?? "Couldn't get feedback");
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let acc = "";
      let done = false;
      while (!done) {
        const { done: d, value } = await reader.read();
        if (d) break;
        buf += decoder.decode(value, { stream: true });
        let idx: number;
        while ((idx = buf.indexOf("\n")) !== -1) {
          let line = buf.slice(0, idx);
          buf = buf.slice(idx + 1);
          if (line.endsWith("\r")) line = line.slice(0, -1);
          if (!line || line.startsWith(":")) continue;
          if (!line.startsWith("data: ")) continue;
          const json = line.slice(6).trim();
          if (json === "[DONE]") { done = true; break; }
          try {
            const parsed = JSON.parse(json);
            const c = parsed?.choices?.[0]?.delta?.content as string | undefined;
            if (c) {
              acc += c;
              setFeedback(acc);
            }
          } catch {
            buf = line + "\n" + buf;
            break;
          }
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Feynman feedback failed";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-xl border border-amber-400/30 bg-amber-400/5 p-4">
      <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-amber-700 dark:text-amber-300">
        <Lightbulb className="h-3.5 w-3.5" /> Feynman — explain it like you're teaching it
      </div>
      <Textarea
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            submit();
          }
        }}
        placeholder="In plain words, explain this note like you're teaching a friend who's never seen it…"
        rows={4}
        className="mt-3 resize-none bg-background/60"
      />
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-[11px] text-muted-foreground">⌘/Ctrl + Enter to send</span>
        <Button size="sm" onClick={submit} disabled={!input.trim() || loading} className="rounded-full">
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <Send className="h-3.5 w-3.5 mr-1.5" />}
          Get feedback
        </Button>
      </div>
      {(loading || feedback) && (
        <div className="mt-3 rounded-lg border border-border/60 bg-background/60 p-3">
          {feedback ? (
            <Markdown>{feedback}</Markdown>
          ) : (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Thinking…
            </div>
          )}
        </div>
      )}
    </div>
  );
};
