import { BookOpen, Target } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export type NotesMode = "browse" | "study";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChoose: (mode: NotesMode) => void;
};

/**
 * First-visit modal that asks the user what they want to do in Notes.
 * Choice is remembered in sessionStorage by the parent so it doesn't ask again
 * during the same session. The header toggle lets them switch any time.
 */
export const ModePickerDialog = ({ open, onOpenChange, onChoose }: Props) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-2xl max-w-2xl">
        <DialogHeader className="text-center sm:text-center">
          <DialogTitle className="text-2xl tracking-tight">What are you here for?</DialogTitle>
          <DialogDescription>
            Browse to read and edit your notes, or jump into a focused study session.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <ModeCard
            icon={BookOpen}
            title="Browse / View"
            blurb="Skim, organize, edit notes. Keep the standard library layout."
            tone="neutral"
            onClick={() => onChoose("browse")}
          />
          <ModeCard
            icon={Target}
            title="Study Session"
            blurb="Pick notes (or add a new one), open a fullscreen workspace with Pomodoro."
            tone="primary"
            onClick={() => onChoose("study")}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
};

const ModeCard = ({
  icon: Icon,
  title,
  blurb,
  tone,
  onClick,
}: {
  icon: typeof BookOpen;
  title: string;
  blurb: string;
  tone: "neutral" | "primary";
  onClick: () => void;
}) => (
  <button
    type="button"
    onClick={onClick}
    className={cn(
      "group relative overflow-hidden rounded-2xl border p-5 text-left transition-all hover:-translate-y-0.5",
      tone === "primary"
        ? "border-foreground/20 bg-gradient-to-br from-foreground/5 to-foreground/[0.02] hover:border-foreground/40 hover:shadow-soft"
        : "border-border bg-background hover:border-foreground/30 hover:bg-foreground/5",
    )}
  >
    <div
      className={cn(
        "h-11 w-11 rounded-xl grid place-items-center transition-colors",
        tone === "primary"
          ? "bg-foreground text-background"
          : "bg-foreground/5 text-foreground group-hover:bg-foreground/10",
      )}
    >
      <Icon className="h-5 w-5" />
    </div>
    <div className="mt-4 text-base font-semibold tracking-tight">{title}</div>
    <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{blurb}</p>
  </button>
);
