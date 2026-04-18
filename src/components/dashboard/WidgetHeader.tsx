// Shared header for all dashboard widgets — keeps label/icon/right-slot
// styling identical so the widget grid feels like one cohesive surface.
import { type LucideIcon } from "lucide-react";
import { type ReactNode } from "react";

type Props = {
  icon: LucideIcon;
  label: string;
  right?: ReactNode;
};

export const WidgetHeader = ({ icon: Icon, label, right }: Props) => (
  <div className="flex items-center justify-between gap-2">
    <div className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground font-mono">
      <Icon className="h-3.5 w-3.5" />
      {label}
    </div>
    {right ? <div className="shrink-0">{right}</div> : null}
  </div>
);
