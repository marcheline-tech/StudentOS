import { Moon, Sun, Monitor, Check, Palette } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTheme, type Pastel, type ThemeMode } from "@/hooks/useTheme";

const MODES: { v: ThemeMode; label: string; icon: typeof Sun }[] = [
  { v: "light", label: "Light", icon: Sun },
  { v: "dark", label: "Dark", icon: Moon },
  { v: "system", label: "System", icon: Monitor },
];

const PASTELS: { v: Exclude<Pastel, null>; label: string; swatch: string }[] = [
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
          className={`rounded-full ${className ?? ""}`}
        >
          <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
          <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuLabel className="text-xs text-muted-foreground font-normal">
          Appearance
        </DropdownMenuLabel>
        {MODES.map(({ v, label, icon: Icon }) => (
          <DropdownMenuItem
            key={v}
            onSelect={() => setMode(v)}
            className="flex items-center justify-between"
          >
            <span className="flex items-center gap-2">
              <Icon className="h-3.5 w-3.5" />
              {label}
            </span>
            {mode === v && <Check className="h-3.5 w-3.5 text-foreground" />}
          </DropdownMenuItem>
        ))}

        <DropdownMenuSeparator />

        <DropdownMenuLabel className="text-xs text-muted-foreground font-normal flex items-center gap-1.5">
          <Palette className="h-3 w-3" /> Pastel
        </DropdownMenuLabel>
        <DropdownMenuItem
          onSelect={() => setPastel(null)}
          className="flex items-center justify-between"
        >
          <span className="flex items-center gap-2">
            <span
              aria-hidden
              className="h-3.5 w-3.5 rounded-full border border-border bg-background"
            />
            Default
          </span>
          {pastel === null && <Check className="h-3.5 w-3.5 text-foreground" />}
        </DropdownMenuItem>
        {PASTELS.map(({ v, label, swatch }) => (
          <DropdownMenuItem
            key={v}
            onSelect={() => setPastel(v)}
            className="flex items-center justify-between"
          >
            <span className="flex items-center gap-2">
              <span
                aria-hidden
                className="h-3.5 w-3.5 rounded-full border border-border"
                style={{ background: swatch }}
              />
              {label}
            </span>
            {pastel === v && <Check className="h-3.5 w-3.5 text-foreground" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
