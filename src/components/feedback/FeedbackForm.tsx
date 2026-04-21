import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Loader2, Send, Star, Bug, Lightbulb, HelpCircle, Heart, MessageSquare } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface FeedbackFormProps {
  onSent?: () => void;
  compact?: boolean;
}

type FeedbackCategory = "bug" | "idea" | "question" | "praise" | "other";

const CATEGORIES: { value: FeedbackCategory; icon: typeof Bug }[] = [
  { value: "bug", icon: Bug },
  { value: "idea", icon: Lightbulb },
  { value: "question", icon: HelpCircle },
  { value: "praise", icon: Heart },
  { value: "other", icon: MessageSquare },
];

const MAX_MESSAGE = 5000;
const MAX_SUBJECT = 200;

export function FeedbackForm({ onSent, compact }: FeedbackFormProps) {
  const { t } = useTranslation();
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [rating, setRating] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [category, setCategory] = useState<FeedbackCategory>("idea");
  const [sending, setSending] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = message.trim();
    if (!trimmed) {
      toast.error(t("pages.feedback.form.writeFirst"));
      return;
    }
    if (trimmed.length > MAX_MESSAGE) {
      toast.error(t("pages.feedback.form.tooLong", { max: MAX_MESSAGE }));
      return;
    }
    setSending(true);
    try {
      const { data, error } = await supabase.functions.invoke("send-feedback", {
        body: {
          subject: subject.trim() || undefined,
          message: trimmed,
          rating,
          category,
        },
      });
      if (error) throw error;
      if (data && (data as any).ok === false) {
        throw new Error((data as any).error ?? t("pages.feedback.form.failed"));
      }
      toast.success(t("pages.feedback.form.sent"));
      setSubject("");
      setMessage("");
      setRating(null);
      setCategory("idea");
      onSent?.();
    } catch (err) {
      console.error("send-feedback failed:", err);
      const msg = err instanceof Error ? err.message : t("pages.feedback.form.failed");
      toast.error(msg);
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={submit} className={cn("space-y-4", compact && "space-y-3")}>
      <div className="space-y-1.5">
        <Label htmlFor="feedback-category" className="text-xs text-muted-foreground">
          {t("pages.feedback.form.categoryLabel")}
        </Label>
        <Select value={category} onValueChange={(v) => setCategory(v as FeedbackCategory)}>
          <SelectTrigger id="feedback-category" variant="glow">
            <SelectValue placeholder={t("pages.feedback.form.categoryPlaceholder")} />
          </SelectTrigger>
          <SelectContent>
            {CATEGORIES.map(({ value, icon: Icon }) => (
              <SelectItem key={value} value={value}>
                <span className="flex items-center gap-2">
                  <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                  {t(`pages.feedback.categories.${value}`)}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">{t("pages.feedback.form.ratingLabel")}</Label>
        <div className="flex items-center gap-1" role="radiogroup" aria-label={t("pages.feedback.form.ratingAria")}>
          {[1, 2, 3, 4, 5].map((n) => {
            const active = (hover ?? rating ?? 0) >= n;
            return (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={rating === n}
                aria-label={t("pages.feedback.form.starsAria", { count: n })}
                onMouseEnter={() => setHover(n)}
                onMouseLeave={() => setHover(null)}
                onClick={() => setRating(rating === n ? null : n)}
                className="p-1 rounded-md hover:bg-accent transition-colors"
              >
                <Star
                  className={cn(
                    "h-5 w-5 transition-colors",
                    active ? "fill-primary text-primary" : "text-muted-foreground/40",
                  )}
                />
              </button>
            );
          })}
          {rating !== null && (
            <span className="ml-2 text-xs text-muted-foreground">{rating}/5</span>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="feedback-subject" className="text-xs text-muted-foreground">
          {t("pages.feedback.form.subjectLabel")} <span className="text-muted-foreground/60">{t("pages.feedback.form.subjectOptional")}</span>
        </Label>
        <Input
          id="feedback-subject"
          value={subject}
          onChange={(e) => setSubject(e.target.value.slice(0, MAX_SUBJECT))}
          placeholder={t("pages.feedback.form.subjectPlaceholder")}
          maxLength={MAX_SUBJECT}
          variant="glow"
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="feedback-message" className="text-xs text-muted-foreground">
          {t("pages.feedback.form.messageLabel")}
        </Label>
        <Textarea
          id="feedback-message"
          value={message}
          onChange={(e) => setMessage(e.target.value.slice(0, MAX_MESSAGE))}
          placeholder={t("pages.feedback.form.messagePlaceholder")}
          rows={compact ? 4 : 6}
          required
          maxLength={MAX_MESSAGE}
          variant="glow"
        />
        <div className="flex justify-end text-[11px] text-muted-foreground">
          {message.length}/{MAX_MESSAGE}
        </div>
      </div>

      <Button type="submit" disabled={sending || !message.trim()} variant="premium" className="w-full">
        {sending ? (
          <>
            <Loader2 className="h-4 w-4 mr-2 animate-spin" /> {t("pages.feedback.form.sending")}
          </>
        ) : (
          <>
            <Send className="h-4 w-4 mr-2" /> {t("pages.feedback.form.send")}
          </>
        )}
      </Button>
    </form>
  );
}
