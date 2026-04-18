import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { Loader2, FileText, Upload, Image as ImageIcon, Mic, Radio } from "lucide-react";
import { AudioRecorder } from "./AudioRecorder";

type Props = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  subjectId: string | null;
  onCreated: (noteId: string) => void;
};

type Tab = "text" | "pdf" | "image" | "audio" | "record";

const LIMITS: Record<Exclude<Tab, "text">, { bytes: number; label: string; accept: string; mimes: string[] }> = {
  pdf:    { bytes: 15 * 1024 * 1024, label: "15MB", accept: "application/pdf", mimes: ["application/pdf"] },
  image:  { bytes: 10 * 1024 * 1024, label: "10MB", accept: "image/*",         mimes: ["image/png", "image/jpeg", "image/jpg", "image/webp", "image/heic", "image/heif"] },
  audio:  { bytes: 25 * 1024 * 1024, label: "25MB", accept: "audio/*",         mimes: ["audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav", "audio/webm", "audio/ogg", "audio/m4a", "audio/mp4", "audio/x-m4a"] },
  record: { bytes: 25 * 1024 * 1024, label: "25MB", accept: "audio/*",         mimes: [] },
};

export const NewNoteDialog = ({ open, onOpenChange, subjectId, onCreated }: Props) => {
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>("text");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setTitle(""); setContent(""); setFile(null); setTab("text");
  };

  const submit = async () => {
    if (!user) return;
    if (!title.trim()) return toast.error("Add a title");
    if (tab === "text" && !content.trim()) return toast.error("Add some content");

    if (tab !== "text") {
      const lim = LIMITS[tab];
      if (!file) {
        if (tab === "record") return toast.error("Record something first");
        return toast.error(`Choose a ${tab} file`);
      }
      if (file.size > lim.bytes) return toast.error(`File too large (${lim.label} max)`);
      // Loose mime check — some browsers report odd types for audio
      if (tab !== "record" && lim.mimes.length && file.type && !lim.mimes.includes(file.type) && !file.type.startsWith(tab + "/")) {
        return toast.error(`Unsupported ${tab} format`);
      }
    }

    const sourceType: "text" | "pdf" | "image" | "audio" = tab === "record" ? "audio" : tab;

    setBusy(true);
    try {
      let file_path: string | null = null;
      let file_name: string | null = null;
      let file_size: number | null = null;

      if (tab !== "text" && file) {
        const safeName = file.name.replace(/[^a-zA-Z0-9_.-]/g, "_");
        file_path = `${user.id}/${crypto.randomUUID()}-${safeName}`;
        file_name = file.name;
        file_size = file.size;
        const { error: upErr } = await supabase.storage
          .from("notes")
          .upload(file_path, file, { contentType: file.type || undefined, upsert: false });
        if (upErr) throw upErr;
      }

      const { data, error } = await supabase
        .from("notes")
        .insert({
          user_id: user.id,
          subject_id: subjectId,
          title: title.trim().slice(0, 200),
          content: tab === "text" ? content.trim() : null,
          source_type: sourceType,
          file_path,
          file_name,
          file_size,
        })
        .select("id")
        .single();
      if (error) throw error;

      toast.success("Note created");
      reset();
      onOpenChange(false);
      onCreated(data!.id);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to create note";
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!busy) onOpenChange(v); if (!v) reset(); }}>
      <DialogContent className="sm:max-w-xl rounded-2xl">
        <DialogHeader>
          <DialogTitle>New note</DialogTitle>
          <DialogDescription>Type, upload a PDF, snap an image, or record audio — AI handles the rest.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label htmlFor="note-title" className="text-xs text-muted-foreground">Title</Label>
            <Input id="note-title" value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1 h-11 rounded-xl" placeholder="Cell respiration — Ch. 7" />
          </div>

          <Tabs value={tab} onValueChange={(v) => { setTab(v as Tab); setFile(null); }}>
            <TabsList className="rounded-full flex-wrap h-auto">
              <TabsTrigger value="text" className="rounded-full"><FileText className="h-4 w-4 mr-1.5" />Typed</TabsTrigger>
              <TabsTrigger value="pdf" className="rounded-full"><Upload className="h-4 w-4 mr-1.5" />PDF</TabsTrigger>
              <TabsTrigger value="image" className="rounded-full"><ImageIcon className="h-4 w-4 mr-1.5" />Image</TabsTrigger>
              <TabsTrigger value="audio" className="rounded-full"><Mic className="h-4 w-4 mr-1.5" />Audio</TabsTrigger>
              <TabsTrigger value="record" className="rounded-full"><Radio className="h-4 w-4 mr-1.5" />Record</TabsTrigger>
            </TabsList>

            <TabsContent value="text" className="mt-3">
              <Textarea value={content} onChange={(e) => setContent(e.target.value)} placeholder="Paste or write your notes…" rows={9} className="rounded-xl resize-none" />
            </TabsContent>

            {(["pdf", "image", "audio"] as const).map((kind) => (
              <TabsContent key={kind} value={kind} className="mt-3">
                <label className="block rounded-xl border border-dashed border-border bg-secondary/40 p-6 text-center cursor-pointer hover:bg-secondary transition">
                  <input
                    type="file"
                    accept={LIMITS[kind].accept}
                    className="hidden"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  />
                  {kind === "image" ? <ImageIcon className="h-5 w-5 mx-auto text-muted-foreground" /> :
                   kind === "audio" ? <Mic className="h-5 w-5 mx-auto text-muted-foreground" /> :
                   <Upload className="h-5 w-5 mx-auto text-muted-foreground" />}
                  <div className="mt-2 text-sm">
                    {file ? <span className="font-medium">{file.name}</span> :
                      kind === "image" ? "Click to choose an image" :
                      kind === "audio" ? "Click to choose an audio file" :
                      "Click to choose a PDF"}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    Up to {LIMITS[kind].label}
                    {kind === "image" && " · We'll extract text with AI"}
                    {kind === "audio" && " · We'll transcribe with AI"}
                  </div>
                </label>
              </TabsContent>
            ))}

            <TabsContent value="record" className="mt-3">
              <AudioRecorder
                onRecorded={setFile}
                maxBytes={LIMITS.record.bytes}
                maxLabel={LIMITS.record.label}
              />
              <div className="text-xs text-muted-foreground mt-2 text-center">
                We'll transcribe your recording with AI
              </div>
            </TabsContent>
          </Tabs>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button>
          <Button onClick={submit} disabled={busy} className="rounded-full">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create note"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
