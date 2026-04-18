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
import { Loader2, FileText, Upload } from "lucide-react";

type Props = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  subjectId: string | null;
  onCreated: (noteId: string) => void;
};

const MAX_PDF_BYTES = 15 * 1024 * 1024; // 15MB

export const NewNoteDialog = ({ open, onOpenChange, subjectId, onCreated }: Props) => {
  const { user } = useAuth();
  const [tab, setTab] = useState<"text" | "pdf">("text");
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
    if (tab === "pdf" && !file) return toast.error("Choose a PDF");
    if (tab === "pdf" && file && file.size > MAX_PDF_BYTES) return toast.error("PDF too large (15MB max)");
    if (tab === "pdf" && file && file.type !== "application/pdf") return toast.error("Only PDF files are supported here");

    setBusy(true);
    try {
      let file_path: string | null = null;
      let file_name: string | null = null;
      let file_size: number | null = null;

      if (tab === "pdf" && file) {
        const safeName = file.name.replace(/[^a-zA-Z0-9_.-]/g, "_");
        file_path = `${user.id}/${crypto.randomUUID()}-${safeName}`;
        file_name = file.name;
        file_size = file.size;
        const { error: upErr } = await supabase.storage
          .from("notes")
          .upload(file_path, file, { contentType: "application/pdf", upsert: false });
        if (upErr) throw upErr;
      }

      const { data, error } = await supabase
        .from("notes")
        .insert({
          user_id: user.id,
          subject_id: subjectId,
          title: title.trim().slice(0, 200),
          content: tab === "text" ? content.trim() : null,
          source_type: tab,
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
          <DialogDescription>Type it out or upload a PDF — AI can summarize it next.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label htmlFor="note-title" className="text-xs text-muted-foreground">Title</Label>
            <Input id="note-title" value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1 h-11 rounded-xl" placeholder="Cell respiration — Ch. 7" />
          </div>

          <Tabs value={tab} onValueChange={(v) => setTab(v as "text" | "pdf")}>
            <TabsList className="rounded-full">
              <TabsTrigger value="text" className="rounded-full"><FileText className="h-4 w-4 mr-1.5" />Typed</TabsTrigger>
              <TabsTrigger value="pdf" className="rounded-full"><Upload className="h-4 w-4 mr-1.5" />PDF</TabsTrigger>
            </TabsList>
            <TabsContent value="text" className="mt-3">
              <Textarea value={content} onChange={(e) => setContent(e.target.value)} placeholder="Paste or write your notes…" rows={9} className="rounded-xl resize-none" />
            </TabsContent>
            <TabsContent value="pdf" className="mt-3">
              <label className="block rounded-xl border border-dashed border-border bg-secondary/40 p-6 text-center cursor-pointer hover:bg-secondary transition">
                <input
                  type="file"
                  accept="application/pdf"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
                <Upload className="h-5 w-5 mx-auto text-muted-foreground" />
                <div className="mt-2 text-sm">
                  {file ? <span className="font-medium">{file.name}</span> : "Click to choose a PDF"}
                </div>
                <div className="text-xs text-muted-foreground mt-1">Up to 15MB</div>
              </label>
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
