import {
  LayoutDashboard,
  BookOpen,
  Target,
  ListTodo,
  CalendarDays,
  Wand2,
  Trophy,
  type LucideIcon,
} from "lucide-react";

export type SpotlightKey =
  | "dashboard"
  | "notes"
  | "plan"
  | "tasks"
  | "calendar"
  | "solver"
  | "challenges"
  | null;

type NavItem = { key: Exclude<SpotlightKey, null>; label: string; icon: LucideIcon };

const NAV: NavItem[] = [
  { key: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { key: "notes", label: "Notes", icon: BookOpen },
  { key: "plan", label: "Study Plan", icon: Target },
  { key: "tasks", label: "Tasks", icon: ListTodo },
  { key: "calendar", label: "Calendar", icon: CalendarDays },
  { key: "solver", label: "Solver", icon: Wand2 },
  { key: "challenges", label: "Challenges", icon: Trophy },
];

/**
 * Tiny mock app shell. Whole frame is dimmed; the active nav item
 * gets a glowing spotlight ring + crisp colors, "pointing" the user
 * at the real UI element this tour step is about.
 */
export const SpotlightAppFrame = ({ activeKey }: { activeKey: SpotlightKey }) => {
  return (
    <div className="pointer-events-none absolute bottom-3 right-3 md:bottom-4 md:right-4 w-[58%] max-w-[320px] aspect-[16/10] z-10 animate-fade-in">
      <div className="relative h-full w-full rounded-xl overflow-hidden border border-border/70 bg-background/85 backdrop-blur-md shadow-2xl">
        {/* fake titlebar */}
        <div className="flex items-center gap-1.5 px-2.5 py-1.5 border-b border-border/60 bg-foreground/[0.03]">
          <span className="h-2 w-2 rounded-full bg-foreground/20" />
          <span className="h-2 w-2 rounded-full bg-foreground/20" />
          <span className="h-2 w-2 rounded-full bg-foreground/20" />
          <span className="ml-2 text-[8px] tracking-wide text-muted-foreground/80">studentos</span>
        </div>

        <div className="flex h-[calc(100%-22px)]">
          {/* sidebar */}
          <div className="relative w-[42%] border-r border-border/60 p-1.5 space-y-1 bg-foreground/[0.015]">
            {NAV.map(({ key, label, icon: Icon }) => {
              const active = key === activeKey;
              return (
                <div
                  key={key}
                  className={`relative flex items-center gap-1.5 rounded-md px-1.5 py-1 text-[9px] leading-none transition ${
                    active
                      ? "bg-background text-foreground font-medium shadow-sm ring-1 ring-foreground/15"
                      : "text-foreground/45"
                  }`}
                >
                  <Icon className="h-2.5 w-2.5 shrink-0" />
                  <span className="truncate">{label}</span>
                  {active && (
                    <span
                      aria-hidden
                      className="absolute -inset-1 rounded-lg ring-2 ring-brand-mint/70"
                      style={{ animation: "spot-pulse 1.8s ease-in-out infinite" }}
                    />
                  )}
                </div>
              );
            })}
          </div>

          {/* content placeholder */}
          <div className="flex-1 p-2 space-y-1.5">
            <div className="h-1.5 w-2/3 rounded-full bg-foreground/15" />
            <div className="h-1 w-1/2 rounded-full bg-foreground/10" />
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              <div className="aspect-[5/3] rounded-md bg-foreground/[0.06]" />
              <div className="aspect-[5/3] rounded-md bg-foreground/[0.06]" />
              <div className="aspect-[5/3] rounded-md bg-foreground/[0.06]" />
              <div className="aspect-[5/3] rounded-md bg-foreground/[0.06]" />
            </div>
          </div>
        </div>

        {/* global dim veil — sits above content but BELOW the spotlight ring on the active item */}
        <div className="pointer-events-none absolute inset-0 bg-background/55 mix-blend-normal" />

        {/* spotlight cutout: a soft radial highlight aimed at the sidebar's active row */}
        <SpotlightBeam activeKey={activeKey} />

        {/* caption */}
        <div className="absolute bottom-1.5 left-2 right-2 flex items-center justify-between text-[8px] uppercase tracking-[0.18em] text-muted-foreground/90">
          <span>Where to find it</span>
          {activeKey && <span className="text-foreground/70">↖ {labelFor(activeKey)}</span>}
        </div>
      </div>

      <style>{`
        @keyframes spot-pulse {
          0%, 100% { opacity: 0.55; transform: scale(1); }
          50%      { opacity: 1;    transform: scale(1.04); }
        }
      `}</style>
    </div>
  );
};

const labelFor = (k: Exclude<SpotlightKey, null>) =>
  NAV.find((n) => n.key === k)?.label ?? "";

/** Soft radial spotlight aimed at the active sidebar row to "undo" the dim veil there. */
const SpotlightBeam = ({ activeKey }: { activeKey: SpotlightKey }) => {
  if (!activeKey) return null;
  const idx = NAV.findIndex((n) => n.key === activeKey);
  if (idx < 0) return null;

  // sidebar starts at ~22px (titlebar) + ~6px padding; each row ~ 14px tall + 4px gap
  const rowH = 18;
  const topPct = ((22 + 6 + idx * rowH + rowH / 2) / 180) * 100; // approx — frame ~180px tall

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0"
      style={{
        background: `radial-gradient(circle at 21% ${topPct}%, transparent 0, transparent 28px, hsl(var(--background) / 0.55) 70px)`,
      }}
    />
  );
};

export default SpotlightAppFrame;
