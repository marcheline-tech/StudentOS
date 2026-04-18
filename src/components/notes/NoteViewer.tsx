import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Sparkles, Loader2, FileText, Trash2, Image as ImageIcon, Mic, Link as LinkIcon, Video as VideoIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Markdown } from "./Markdown";
import { StudySet } from "./StudySet";
import { NoteChat } from "./NoteChat";
import { WeakSpots } from "./WeakSpots";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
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

export const NoteViewer = ({
  note,
  onUpdated,
  onDeleted,
}: {
  note: Note;
  onUpdated: (n: Note) => void;
  onDeleted: (id: string) => void;
}) => {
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
    return () => { cancelled = true; };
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
    note.source_type === "image" ? "Extract & summarize" :
    note.source_type === "audio" ? "Transcribe & summarize" :
    note.source_type === "video" ? "Transcribe & summarize" :
    note.source_type === "link" ? "Summarize" :
    note.summary ? "Regenerate" : "Summarize";

  return (
    <div className="glass rounded-2xl p-6 md:p-8 animate-fade-in">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs text-muted-foreground uppercase tracking-wide">{note.source_type}</div>
          <h2 className="mt-1 text-2xl md:text-3xl font-semibold tracking-tight truncate">{note.title}</h2>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button onClick={summarize} disabled={summarizing} className="rounded-full shadow-soft">
            {summarizing ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : <Sparkles className="h-4 w-4 mr-1.5" />}
            {summarizeLabel}
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" size="icon" className="rounded-full text-muted-foreground hover:text-destructive">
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
                <AlertDialogAction onClick={remove} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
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
            {note.source_type === "image" ? <ImageIcon className="h-3.5 w-3.5" /> :
             note.source_type === "audio" ? <Mic className="h-3.5 w-3.5" /> :
             note.source_type === "video" ? <VideoIcon className="h-3.5 w-3.5" /> :
             <FileText className="h-3.5 w-3.5" />}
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

      {note.summary ? (
        <div className="mt-6 rounded-xl bg-primary-soft/50 border border-primary/10 p-5">
          <div className="flex items-center gap-2 text-primary text-xs font-medium uppercase tracking-wide">
            <Sparkles className="h-3.5 w-3.5" /> AI Summary
          </div>
          <div className="mt-2">
            <Markdown>{note.summary}</Markdown>
          </div>
        </div>
      ) : (
        <div className="mt-6 rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          No summary yet. Tap <span className="text-foreground font-medium">{summarizeLabel}</span> to generate one with AI.
        </div>
      )}

      {note.content && (
        <div className="mt-8">
          <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Original note</h3>
          <pre className="mt-2 whitespace-pre-wrap break-words text-sm text-foreground/85 font-sans leading-relaxed">{note.content}</pre>
        </div>
      )}

      <StudySet noteId={note.id} hasSummary={!!note.summary || !!note.content} autoStartReview={autoStartReview} />

      <WeakSpots noteId={note.id} />

      <NoteChat noteId={note.id} hasContext={!!note.summary || !!note.content} />
    </div>
  );
};
