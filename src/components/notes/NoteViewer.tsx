import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  Sparkles,
  Loader2,
  FileText,
  Trash2,
  Image as ImageIcon,
  Mic,
  Link as LinkIcon,
  Video as VideoIcon,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Markdown } from "./Markdown";
import { StudySet } from "./StudySet";
import { NoteChat } from "./NoteChat";
import { WeakSpots } from "./WeakSpots";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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

export type Note = {
  id: string;
  title: string;
  content: string | null;
  source_type: "text" | "pdf" | "image" | "audio" | "video" | "link";
  file_path: string | null;
  file_name: string | null;
  summary: string | null;
};

type Props = {
  note: Note;
  onUpdated: (n: Note) => void;
  onDeleted: (id: string) => void;
  /**
   * Which half of the split viewer to render.
   * - "source": original note (header, media preview, raw content) + summarize / delete actions.
   * - "ai":      tabbed AI surface — Summary, Study set, Weak spots, Chat.
   * - undefined: legacy single-column layout (everything stacked).
   */
  view?: "source" | "ai";
};

export const NoteViewer = ({ note, onUpdated, onDeleted, view }: Props) => {
  const [summarizing, setSummarizing] = useState(false);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [searchParams] = useSearchParams();
  const autoStartReview = searchParams.get("review") === "1";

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
    const { error } = await supabase.from("notes").delete().eq("id", note.id);
    if (error) return toast.error(error.message);
    toast.success("Note deleted");
    onDeleted(note.id);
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
              ? "Regenerate"
              : "Summarize";

  // ---------------- Source view (original note + media + raw content) ----------------
  const sourceBlock = (
    <div className="animate-fade-in">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs text-muted-foreground uppercase tracking-wide">{note.source_type}</div>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight truncate">{note.title}</h2>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            onClick={summarize}
            disabled={summarizing}
            size="sm"
            className="rounded-full shadow-soft"
          >
            {summarizing ? (
              <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
            ) : (
              <Sparkles className="h-4 w-4 mr-1.5" />
            )}
            <span className="hidden sm:inline">{summarizeLabel}</span>
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="rounded-full text-muted-foreground hover:text-destructive h-8 w-8"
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
      </div>

      {note.file_name && note.source_type !== "text" && (
        note.source_type === "link" ? (
          <a
            href={note.file_name}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-secondary text-secondary-foreground hover:bg-secondary/80 transition-colors text-xs px-3 py-1.5 max-w-full"
          >
            <LinkIcon className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{note.file_name}</span>
          </a>
        ) : (
          <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-secondary text-secondary-foreground text-xs px-3 py-1.5">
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

      {note.source_type === "image" && signedUrl && (
        <div className="mt-5 rounded-xl overflow-hidden border border-border bg-secondary/40">
          <img src={signedUrl} alt={note.title} className="w-full max-h-[480px] object-contain" />
        </div>
      )}

      {note.source_type === "audio" && signedUrl && (
        <div className="mt-5 rounded-xl border border-border bg-secondary/40 p-4">
          <audio src={signedUrl} controls className="w-full" />
        </div>
      )}

      {note.source_type === "video" && signedUrl && (
        <div className="mt-5 rounded-xl overflow-hidden border border-border bg-black">
          <video src={signedUrl} controls className="w-full max-h-[480px] bg-black" />
        </div>
      )}

      {note.content && (
        <div className="mt-6">
          <h3 className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground font-mono">
            Original note
          </h3>
          <pre className="mt-2 whitespace-pre-wrap break-words text-sm text-foreground/85 font-sans leading-relaxed">
            {note.content}
          </pre>
        </div>
      )}

      {!note.content && note.source_type === "text" && (
        <div className="mt-6 rounded-xl border border-dashed border-border/60 p-6 text-center text-sm text-muted-foreground">
          No content. Use the AI tools to generate a summary or study set.
        </div>
      )}
    </div>
  );

  // ---------------- AI view (tabbed: summary / study set / weak spots / chat) -------
  const aiBlock = (
    <Tabs defaultValue="summary" className="flex flex-col h-full animate-fade-in">
      <TabsList className="rounded-xl bg-foreground/5 p-1 self-start">
        <TabsTrigger value="summary" className="rounded-lg text-xs">
          Summary
        </TabsTrigger>
        <TabsTrigger value="study" className="rounded-lg text-xs">
          Study set
        </TabsTrigger>
        <TabsTrigger value="weak" className="rounded-lg text-xs">
          Weak spots
        </TabsTrigger>
        <TabsTrigger value="chat" className="rounded-lg text-xs">
          Chat
        </TabsTrigger>
      </TabsList>

      <TabsContent value="summary" className="mt-4 flex-1 min-h-0 data-[state=inactive]:hidden">
        {note.summary ? (
          <div className="rounded-xl bg-foreground/5 border border-border/60 p-5">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              <Sparkles className="h-3.5 w-3.5" /> AI Summary
            </div>
            <div className="mt-2">
              <Markdown>{note.summary}</Markdown>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-border/60 p-8 text-center text-sm text-muted-foreground">
            No summary yet. Tap{" "}
            <button
              onClick={summarize}
              disabled={summarizing}
              className="text-foreground font-medium underline-offset-2 hover:underline"
            >
              {summarizeLabel}
            </button>{" "}
            to generate one with AI.
          </div>
        )}
      </TabsContent>

      <TabsContent value="study" className="mt-4 flex-1 min-h-0 data-[state=inactive]:hidden">
        <StudySet
          noteId={note.id}
          hasSummary={!!note.summary || !!note.content}
          autoStartReview={autoStartReview}
        />
      </TabsContent>

      <TabsContent value="weak" className="mt-4 flex-1 min-h-0 data-[state=inactive]:hidden">
        <WeakSpots noteId={note.id} />
      </TabsContent>

      <TabsContent value="chat" className="mt-4 flex-1 min-h-0 data-[state=inactive]:hidden">
        <NoteChat noteId={note.id} hasContext={!!note.summary || !!note.content} />
      </TabsContent>
    </Tabs>
  );

  // ---------------- Render based on `view` prop ------------------------------------
  if (view === "source") return sourceBlock;
  if (view === "ai") return aiBlock;

  // Legacy fallback: stacked single-column layout (kept for any other consumer).
  return (
    <div className="glass rounded-2xl p-6 md:p-8 animate-fade-in">
      {sourceBlock}
      <div className="mt-8">{aiBlock}</div>
    </div>
  );
};
