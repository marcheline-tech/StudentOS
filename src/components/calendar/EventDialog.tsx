// Create / edit a calendar event. Used from both the month grid (click a day)
// and the agenda view (click an existing event).
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import {
  EVENT_KINDS, KIND_STYLES, defaultTimesForDay, fromLocalInput, toLocalInput,
  type EventKind, type EventRow,
} from "@/lib/calendar";
import { fetchGcalConnection, pushEventToGoogle } from "@/lib/gcal";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When editing an existing event. */
  event?: EventRow | null;
  /** When creating a new event from a clicked day. */
  initialDate?: Date | null;
  onSaved: (e: EventRow) => void;
  onDeleted?: (id: string) => void;
};

export const EventDialog = ({ open, onOpenChange, event, initialDate, onSaved, onDeleted }: Props) => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [kind, setKind] = useState<EventKind>("study");
  const [allDay, setAllDay] = useState(false);
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [saving, setSaving] = useState(false);

  // Reset form whenever the dialog opens with a different target.
  useEffect(() => {
    if (!open) return;
    if (event) {
      setTitle(event.title);
      setDescription(event.description ?? "");
      setKind(event.kind);
      setAllDay(event.all_day);
      setStartsAt(toLocalInput(event.starts_at));
      setEndsAt(toLocalInput(event.ends_at));
    } else {
      const base = initialDate ?? new Date();
      const { starts_at, ends_at } = defaultTimesForDay(base);
      setTitle("");
      setDescription("");
      setKind("study");
      setAllDay(false);
      setStartsAt(toLocalInput(starts_at));
      setEndsAt(toLocalInput(ends_at));
    }
  }, [open, event, initialDate]);

  const save = async () => {
    if (!user) return;
    if (!title.trim()) return toast.error(t("pages.eventDialog.needTitle"));
    if (!startsAt || !endsAt) return toast.error(t("pages.eventDialog.needTimes"));

    const startsIso = fromLocalInput(startsAt);
    const endsIso = fromLocalInput(endsAt);
    if (new Date(endsIso) < new Date(startsIso)) {
      return toast.error(t("pages.eventDialog.endAfter"));
    }

    setSaving(true);
    try {
      let saved: EventRow;
      if (event) {
        const { data, error } = await supabase
          .from("calendar_events")
          .update({
            title: title.trim(),
            description: description.trim() || null,
            kind, all_day: allDay,
            starts_at: startsIso, ends_at: endsIso,
            sync_status: event.google_event_id ? "pending" : "local",
          })
          .eq("id", event.id)
          .select()
          .single();
        if (error) throw error;
        saved = data as EventRow;
        toast.success(t("pages.eventDialog.updated"));
      } else {
        const { data, error } = await supabase
          .from("calendar_events")
          .insert({
            user_id: user.id,
            title: title.trim(),
            description: description.trim() || null,
            kind, all_day: allDay,
            starts_at: startsIso, ends_at: endsIso,
          })
          .select()
          .single();
        if (error) throw error;
        saved = data as EventRow;
        toast.success(t("pages.eventDialog.created"));
      }
      onSaved(saved);
      onOpenChange(false);

      // Fire-and-forget Google push if user has a connected calendar.
      pushIfConnected(saved.id, "upsert");
    } catch (e) {
      const msg = e instanceof Error ? e.message : t("pages.eventDialog.saveError");
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!event) return;
    setSaving(true);
    try {
      // Delete from Google FIRST (while we still have google_event_id), then delete locally.
      if (event.google_event_id) {
        try { await pushIfConnected(event.id, "delete"); } catch (e) { console.warn("gcal delete failed:", e); }
      }
      const { error } = await supabase.from("calendar_events").delete().eq("id", event.id);
      if (error) throw error;
      onDeleted?.(event.id);
      toast.success(t("pages.eventDialog.deleted"));
      onOpenChange(false);
    } catch (e) {
      const msg = e instanceof Error ? e.message : t("pages.eventDialog.deleteError");
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  // Helper: only push if the user actually has Google connected. Toast on failure
  // but never block the local save.
  const pushIfConnected = async (id: string, action: "upsert" | "delete") => {
    try {
      const conn = await fetchGcalConnection();
      if (!conn) return;
      await pushEventToGoogle(id, action);
    } catch (e) {
      console.warn("gcal push failed:", e);
      toast.error(t("pages.eventDialog.syncFailed"), {
        description: e instanceof Error ? e.message : undefined,
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px] rounded-2xl">
        <DialogHeader>
          <DialogTitle>{event ? t("pages.eventDialog.edit") : t("pages.eventDialog.new")}</DialogTitle>
          <DialogDescription>
            {event ? t("pages.eventDialog.editDesc") : t("pages.eventDialog.newDesc")}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="ev-title">{t("pages.eventDialog.title")}</Label>
            <Input
              id="ev-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("pages.eventDialog.titlePlaceholder")}
              variant="glow"
              autoFocus
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>{t("pages.eventDialog.type")}</Label>
              <Select value={kind} onValueChange={(v) => setKind(v as EventKind)}>
                <SelectTrigger variant="glow"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {EVENT_KINDS.map((k) => (
                    <SelectItem key={k} value={k}>
                      <span className="inline-flex items-center gap-2">
                        <span className={`h-2 w-2 rounded-full ${KIND_STYLES[k].dot}`} />
                        {t(`pages.calendar.kinds.${k}`)}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>{t("pages.eventDialog.allDay")}</Label>
              <div className="h-10 flex items-center px-3 rounded-md border border-input">
                <Switch variant="glow" checked={allDay} onCheckedChange={setAllDay} />
                <span className="ml-3 text-sm text-muted-foreground">{allDay ? t("pages.eventDialog.yes") : t("pages.eventDialog.no")}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="ev-start">{t("pages.eventDialog.starts")}</Label>
              <Input
                id="ev-start"
                type="datetime-local"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                variant="glow"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ev-end">{t("pages.eventDialog.ends")}</Label>
              <Input
                id="ev-end"
                type="datetime-local"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                variant="glow"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ev-desc">{t("pages.eventDialog.notes")}</Label>
            <Textarea
              id="ev-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t("pages.eventDialog.notesPlaceholder")}
              rows={3}
              variant="glow"
            />
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          {event && onDeleted && (
            <Button variant="ghost" onClick={remove} disabled={saving} className="text-destructive hover:text-destructive">
              <Trash2 className="h-4 w-4 mr-1.5" /> {t("pages.eventDialog.delete")}
            </Button>
          )}
          <div className="flex-1" />
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={saving}>{t("pages.eventDialog.cancel")}</Button>
          <Button onClick={save} disabled={saving} variant="premium">
            {saving && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}
            {event ? t("pages.eventDialog.save") : t("pages.eventDialog.create")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
