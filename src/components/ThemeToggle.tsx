import { Moon, Sun, Monitor, Check, Palette } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTheme, type Pastel, type ThemeMode } from "@/hooks/useTheme";
import { cn } from "@/lib/utils";

const MODES: { v: ThemeMode; label: string; icon: typeof Sun }[] = [
  { v: "light", label: "Light", icon: Sun },
  { v: "dark", label: "Dark", icon: Moon },
  { v: "system", label: "System", icon: Monitor },
];

const ACCENTS: { v: Pastel; label: string; swatch: string }[] = [
  { v: null, label: "Default", swatch: "linear-gradient(135deg, hsl(265 60% 55%), hsl(205 75% 55%))" },
  { v: "mint", label: "Mint", swatch: "hsl(158 55% 70%)" },
  { v: "lavender", label: "Lavender", swatch: "hsl(265 70% 78%)" },
  { v: "peach", label: "Peach", swatch: "hsl(18 80% 72%)" },
  { v: "sky", label: "Sky", swatch: "hsl(205 80% 72%)" },
];

export const ThemeToggle = ({ className }: { className?: string }) => {
  const { mode, pastel, setMode, setPastel } = useTheme();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Toggle theme"
          className={cn("rounded-full", className)}
        >
          <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
          <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60 p-3">
        <DropdownMenuLabel className="px-1 pb-2 text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-mono font-medium">
          Appearance
        </DropdownMenuLabel>
        <div className="grid grid-cols-3 gap-1.5">
          {MODES.map(({ v, label, icon: Icon }) => {
            const active = mode === v;
            return (
              <button
                key={v}
                onClick={() => setMode(v)}
                aria-pressed={active}
                className={cn(
                  "group flex flex-col items-center gap-1.5 rounded-xl px-2 py-2.5 text-[11px] font-medium transition-all",
                  "border",
                  active
                    ? "border-foreground/20 bg-accent text-foreground shadow-soft"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:bg-accent/60",
                )}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            );
          })}
        </div>

        <DropdownMenuSeparator className="my-3" />

        <DropdownMenuLabel className="px-1 pb-2 text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-mono font-medium flex items-center gap-1.5">
          <Palette className="h-3 w-3" /> Accent
        </DropdownMenuLabel>
        <div className="grid grid-cols-5 gap-1.5">
          {ACCENTS.map(({ v, label, swatch }) => {
            const active = pastel === v;
            return (
              <button
                key={String(v)}
                onClick={() => setPastel(v)}
                aria-pressed={active}
                title={label}
                className={cn(
                  "relative flex flex-col items-center gap-1 rounded-lg p-1.5 transition-all",
                  active ? "bg-accent" : "hover:bg-accent/60",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "h-7 w-7 rounded-full border transition-all",
                    active
                      ? "border-foreground/40 ring-2 ring-foreground/15 ring-offset-2 ring-offset-popover scale-105"
                      : "border-border",
                  )}
                  style={{ background: swatch }}
                />
                <span className="text-[9.5px] text-muted-foreground leading-none">{label}</span>
                {active && (
                  <Check className="absolute top-1 right-1 h-2.5 w-2.5 text-foreground" />
                )}
              </button>
            );
          })}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
