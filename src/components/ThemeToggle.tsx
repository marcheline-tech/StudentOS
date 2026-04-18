import { Moon, Sun, Monitor } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTheme, type ThemeMode } from "@/hooks/useTheme";
import { cn } from "@/lib/utils";

const MODES: { v: ThemeMode; label: string; icon: typeof Sun }[] = [
  { v: "light", label: "Light", icon: Sun },
  { v: "dark", label: "Dark", icon: Moon },
  { v: "system", label: "System", icon: Monitor },
];

export const ThemeToggle = ({ className }: { className?: string }) => {
  const { mode, setMode } = useTheme();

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
      <DropdownMenuContent align="end" className="w-56 p-3">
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
                  "group flex flex-col items-center gap-1.5 rounded-xl px-2 py-2.5 text-[11px] font-medium transition-all border",
                  active
                    ? "border-foreground/30 bg-accent text-foreground shadow-soft"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:bg-accent/60",
                )}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            );
          })}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
