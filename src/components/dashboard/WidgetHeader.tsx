// Shared header for all dashboard widgets — keeps label/icon/right-slot
// styling identical so the widget grid feels like one cohesive surface.
import { type LucideIcon } from "lucide-react";
import { type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type WidgetAccent = "mint" | "lavender" | "peach" | "none";

type Props = {
  icon: LucideIcon;
  label: string;
  right?: ReactNode;
  /**
   * Optional brand accent for the icon chip. When set, the icon is wrapped
   * in a soft pastel-tinted square. Text and labels stay strictly monochrome.
   * Defaults to "none" — backward compatible with the original inline glyph.
   */
  accent?: WidgetAccent;
};

const accentChip: Record<Exclude<WidgetAccent, "none">, string> = {
  mint: "bg-brand-mint/25 text-foreground ring-1 ring-brand-mint/40",
  lavender: "bg-brand-lavender/25 text-foreground ring-1 ring-brand-lavender/40",
  peach: "bg-brand-peach/30 text-foreground ring-1 ring-brand-peach/45",
};

export const WidgetHeader = ({ icon: Icon, label, right, accent = "none" }: Props) => (
  <div className="flex items-center justify-between gap-2">
    <div className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground font-mono">
      {accent === "none" ? (
        <Icon className="h-3.5 w-3.5" />
      ) : (
        <span
          className={cn(
            "grid h-6 w-6 place-items-center rounded-md",
            accentChip[accent],
          )}
        >
          <Icon className="h-3.5 w-3.5" />
        </span>
      )}
      {label}
    </div>
    {right ? <div className="shrink-0">{right}</div> : null}
  </div>
);
