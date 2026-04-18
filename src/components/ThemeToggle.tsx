import { Moon, Sun, Monitor, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTheme } from "@/hooks/useTheme";

export const ThemeToggle = ({ className }: { className?: string }) => {
  const { theme, setTheme } = useTheme();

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
      <DropdownMenuContent align="end" className="w-36">
        {([
          { v: "light",  label: "Light",  icon: Sun },
          { v: "dark",   label: "Dark",   icon: Moon },
          { v: "system", label: "System", icon: Monitor },
        ] as const).map(({ v, label, icon: Icon }) => (
          <DropdownMenuItem
            key={v}
            onSelect={() => setTheme(v)}
            className="flex items-center justify-between"
          >
            <span className="flex items-center gap-2"><Icon className="h-3.5 w-3.5" />{label}</span>
            {theme === v && <Check className="h-3.5 w-3.5 text-foreground" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
