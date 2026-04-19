import { useEffect, useMemo, useState } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetTrigger, SheetFooter } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { GripVertical, Settings2, Eye, EyeOff, RotateCcw } from "lucide-react";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import {
  DEFAULT_ORDER,
  WIDGETS,
  resolveLayout,
  widgetMeta,
  type DashboardLayout,
  type WidgetId,
} from "./widgetRegistry";

type Props = {
  layout: DashboardLayout;
  onChange: (next: DashboardLayout) => void;
};

const SortableRow = ({
  id,
  hidden,
  onToggle,
}: {
  id: WidgetId;
  hidden: boolean;
  onToggle: () => void;
}) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const meta = widgetMeta(id);
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };
  return (
    <li
      ref={setNodeRef}
      style={style}
      className="flex items-center gap-2 rounded-xl border border-border/60 bg-background p-3"
    >
      <span
        role="button"
        tabIndex={0}
        className="text-muted-foreground hover:text-foreground touch-none cursor-grab active:cursor-grabbing select-none p-1 -m-1"
        aria-label={`Drag ${meta.label}`}
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-4 w-4 pointer-events-none" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium truncate">{meta.label}</div>
        <div className="text-xs text-muted-foreground truncate">{meta.description}</div>
      </div>
      <div className="shrink-0 flex items-center gap-2">
        {hidden ? (
          <EyeOff className="h-3.5 w-3.5 text-muted-foreground" />
        ) : (
          <Eye className="h-3.5 w-3.5 text-muted-foreground" />
        )}
        <Switch checked={!hidden} onCheckedChange={onToggle} aria-label={`Show ${meta.label}`} />
      </div>
    </li>
  );
};

export const CustomizeDashboardSheet = ({ layout, onChange }: Props) => {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const resolved = useMemo(() => resolveLayout(layout), [layout]);
  const [order, setOrder] = useState<WidgetId[]>(resolved.order);
  const [hidden, setHidden] = useState<Set<WidgetId>>(resolved.hidden);
  const [saving, setSaving] = useState(false);

  // Re-sync when sheet opens or external layout changes
  useEffect(() => {
    if (!open) return;
    setOrder(resolved.order);
    setHidden(new Set(resolved.hidden));
  }, [open, resolved.order, resolved.hidden]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    setOrder((prev) => {
      const oldIndex = prev.indexOf(active.id as WidgetId);
      const newIndex = prev.indexOf(over.id as WidgetId);
      if (oldIndex < 0 || newIndex < 0) return prev;
      return arrayMove(prev, oldIndex, newIndex);
    });
  };

  const toggleHidden = (id: WidgetId) =>
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const reset = () => {
    setOrder(DEFAULT_ORDER);
    setHidden(new Set());
  };

  const save = async () => {
    if (!user) return;
    setSaving(true);
    const next: DashboardLayout = { order, hidden: Array.from(hidden) };
    const { error } = await supabase
      .from("profiles")
      .update({ dashboard_layout: next as never })
      .eq("user_id", user.id);
    setSaving(false);
    if (error) {
      console.error(error);
      toast.error("Couldn't save your layout");
      return;
    }
    onChange(next);
    toast.success("Dashboard layout saved");
    setOpen(false);
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-1.5">
          <Settings2 className="h-4 w-4" />
          <span className="hidden sm:inline">Customize</span>
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-full sm:max-w-md overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Customize dashboard</SheetTitle>
          <SheetDescription>
            Drag to reorder. Toggle to hide widgets you don't need.
          </SheetDescription>
        </SheetHeader>

        <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
          <span>{WIDGETS.length - hidden.size} of {WIDGETS.length} visible</span>
          <Button variant="ghost" size="sm" onClick={reset} className="h-7 px-2 gap-1.5">
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </Button>
        </div>

        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={order} strategy={verticalListSortingStrategy}>
            <ul className="mt-3 flex flex-col gap-2">
              {order.map((id) => (
                <SortableRow
                  key={id}
                  id={id}
                  hidden={hidden.has(id)}
                  onToggle={() => toggleHidden(id)}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>

        <SheetFooter className="mt-6 gap-2 sm:gap-2">
          <Button variant="outline" onClick={() => setOpen(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save layout"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
};
