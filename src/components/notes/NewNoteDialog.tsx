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
import { Loader2, FileText, Upload, Image as ImageIcon, Mic, Radio, Link as LinkIcon, Video as VideoIcon, Youtube } from "lucide-react";
import { AudioRecorder } from "./AudioRecorder";
import { invokeAI, AILimitError } from "@/lib/aiInvoke";
import { useTranslation } from "react-i18next";

type Props = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  subjectId: string | null;
  onCreated: (noteId: string) => void;
};

type Tab = "text" | "pdf" | "image" | "audio" | "record" | "video" | "link";

const LIMITS: Record<Exclude<Tab, "text" | "link">, { bytes: number; label: string; accept: string; mimes: string[] }> = {
  pdf:    { bytes: 15 * 1024 * 1024, label: "15MB", accept: "application/pdf", mimes: ["application/pdf"] },
  image:  { bytes: 10 * 1024 * 1024, label: "10MB", accept: "image/*",         mimes: ["image/png", "image/jpeg", "image/jpg", "image/webp", "image/heic", "image/heif"] },
  audio:  { bytes: 25 * 1024 * 1024, label: "25MB", accept: "audio/*",         mimes: ["audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav", "audio/webm", "audio/ogg", "audio/m4a", "audio/mp4", "audio/x-m4a"] },
  record: { bytes: 25 * 1024 * 1024, label: "25MB", accept: "audio/*",         mimes: [] },
  video:  { bytes: 50 * 1024 * 1024, label: "50MB", accept: "video/*",         mimes: ["video/mp4", "video/quicktime", "video/webm", "video/x-matroska", "video/x-msvideo"] },
};

function isLikelyUrl(s: string): boolean {
  try {
    const u = new URL(s.trim());
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export const NewNoteDialog = ({ open, onOpenChange, subjectId, onCreated }: Props) => {
  const { user } = useAuth();
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>("text");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setTitle(""); setContent(""); setFile(null); setLinkUrl(""); setTab("text");
  };

  const submit = async () => {
    if (!user) return;

    if (tab === "link") {
      const url = linkUrl.trim();
      if (!isLikelyUrl(url)) return toast.error(t("pages.notes.newNote.validUrl"));
      setBusy(true);
      try {
        const data = await invokeAI<{ noteId: string; title: string }>("ingest-link", {
          body: {
            url,
            subjectId,
            title: title.trim() || undefined,
          },
        });
        toast.success(t("pages.notes.newNote.imported"));
        reset();
        onOpenChange(false);
        onCreated(data.noteId);
      } catch (err) {
        if (!(err instanceof AILimitError)) {
          const msg = err instanceof Error ? err.message : t("pages.notes.newNote.importFailed");
          toast.error(msg);
        }
      } finally {
        setBusy(false);
      }
      return;
    }

    if (!title.trim()) return toast.error(t("pages.notes.newNote.addTitle"));
    if (tab === "text" && !content.trim()) return toast.error(t("pages.notes.newNote.addContent"));

    if (tab !== "text") {
      const lim = LIMITS[tab];
      if (!file) {
        if (tab === "record") return toast.error(t("pages.notes.newNote.recordFirst"));
        return toast.error(t("pages.notes.newNote.chooseFile", { kind: tab }));
      }
      if (file.size > lim.bytes) return toast.error(t("pages.notes.newNote.fileTooLarge", { label: lim.label }));
      if (
        tab !== "record" &&
        lim.mimes.length &&
        file.type &&
        !lim.mimes.includes(file.type) &&
        !file.type.startsWith(tab + "/")
      ) {
        return toast.error(t("pages.notes.newNote.unsupportedFormat", { kind: tab }));
      }
    }

    const sourceType: "text" | "pdf" | "image" | "audio" | "video" =
      tab === "record" ? "audio" : (tab as "text" | "pdf" | "image" | "audio" | "video");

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

      toast.success(t("pages.notes.newNote.noteCreated"));
      reset();
      onOpenChange(false);
      onCreated(data!.id);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t("pages.notes.newNote.createFailed");
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!busy) onOpenChange(v); if (!v) reset(); }}>
      <DialogContent className="sm:max-w-xl rounded-2xl">
        <DialogHeader>
          <DialogTitle>{t("pages.notes.newNote.title")}</DialogTitle>
          <DialogDescription>{t("pages.notes.newNote.description")}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label htmlFor="note-title" className="text-xs text-muted-foreground">
              {t("pages.notes.newNote.titleLabel")} {tab === "link" && <span className="text-muted-foreground/70">{t("pages.notes.newNote.titleOptionalLink")}</span>}
            </Label>
            <Input
              id="note-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              variant="glow"
              className="mt-1 h-11 rounded-xl"
              placeholder={tab === "link" ? t("pages.notes.newNote.titlePlaceholderLink") : t("pages.notes.newNote.titlePlaceholder")}
            />
          </div>

          <Tabs value={tab} onValueChange={(v) => { setTab(v as Tab); setFile(null); }}>
            <TabsList className="rounded-full flex-wrap h-auto">
              <TabsTrigger value="text" className="rounded-full"><FileText className="h-4 w-4 mr-1.5" />{t("pages.notes.newNote.tabs.text")}</TabsTrigger>
              <TabsTrigger value="pdf" className="rounded-full"><Upload className="h-4 w-4 mr-1.5" />{t("pages.notes.newNote.tabs.pdf")}</TabsTrigger>
              <TabsTrigger value="image" className="rounded-full"><ImageIcon className="h-4 w-4 mr-1.5" />{t("pages.notes.newNote.tabs.image")}</TabsTrigger>
              <TabsTrigger value="audio" className="rounded-full"><Mic className="h-4 w-4 mr-1.5" />{t("pages.notes.newNote.tabs.audio")}</TabsTrigger>
              <TabsTrigger value="record" className="rounded-full"><Radio className="h-4 w-4 mr-1.5" />{t("pages.notes.newNote.tabs.record")}</TabsTrigger>
              <TabsTrigger value="video" className="rounded-full"><VideoIcon className="h-4 w-4 mr-1.5" />{t("pages.notes.newNote.tabs.video")}</TabsTrigger>
              <TabsTrigger value="link" className="rounded-full"><LinkIcon className="h-4 w-4 mr-1.5" />{t("pages.notes.newNote.tabs.link")}</TabsTrigger>
            </TabsList>

            <TabsContent value="text" className="mt-3">
              <Textarea value={content} onChange={(e) => setContent(e.target.value)} placeholder={t("pages.notes.newNote.textPlaceholder")} rows={9} variant="glow" className="rounded-xl resize-none" />
            </TabsContent>

            {(["pdf", "image", "audio", "video"] as const).map((kind) => (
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
                   kind === "video" ? <VideoIcon className="h-5 w-5 mx-auto text-muted-foreground" /> :
                   <Upload className="h-5 w-5 mx-auto text-muted-foreground" />}
                  <div className="mt-2 text-sm">
                    {file ? <span className="font-medium">{file.name}</span> :
                      kind === "image" ? t("pages.notes.newNote.chooseImage") :
                      kind === "audio" ? t("pages.notes.newNote.chooseAudio") :
                      kind === "video" ? t("pages.notes.newNote.chooseVideo") :
                      t("pages.notes.newNote.choosePdf")}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {t("pages.notes.newNote.upTo", { label: LIMITS[kind].label })}
                    {kind === "image" && " · " + t("pages.notes.newNote.imageHint")}
                    {kind === "audio" && " · " + t("pages.notes.newNote.audioHint")}
                    {kind === "video" && " · " + t("pages.notes.newNote.videoHint")}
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
                {t("pages.notes.newNote.recordHint")}
              </div>
            </TabsContent>

            <TabsContent value="link" className="mt-3 space-y-3">
              <div className="rounded-xl border border-dashed border-border bg-secondary/40 p-5">
                <Label htmlFor="note-link" className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <LinkIcon className="h-3.5 w-3.5" /> {t("pages.notes.newNote.pasteUrl")}
                </Label>
                <Input
                  id="note-link"
                  type="url"
                  inputMode="url"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  variant="glow"
                  className="mt-1.5 h-11 rounded-xl bg-background"
                  placeholder={t("pages.notes.newNote.linkPlaceholder")}
                />
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                  <div className="flex items-start gap-2">
                    <Youtube className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                    <span>{t("pages.notes.newNote.youtubeHint")}</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <FileText className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                    <span>{t("pages.notes.newNote.articlesHint")}</span>
                  </div>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>{t("pages.notes.newNote.cancel")}</Button>
          <Button onClick={submit} disabled={busy} variant="premium" className="rounded-full">
            {busy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                {tab === "link" ? t("pages.notes.newNote.importing") : t("pages.notes.newNote.creating")}
              </>
            ) : (
              tab === "link" ? t("pages.notes.newNote.importLink") : t("pages.notes.newNote.createNote")
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
