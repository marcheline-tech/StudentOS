import {
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  LayoutDashboard,
  ListTodo,
  MessageSquare,
  Trophy,
  Wand2,
  PanelLeft,
  PanelRight,
  PanelBottom,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { cn } from "@/lib/utils";
import type { DockPosition } from "./AppShell";

type NavItem = {
  to: string;
  i18n: string;
  icon: typeof LayoutDashboard;
};

const NAV_ITEMS: NavItem[] = [
  { to: "/dashboard", i18n: "nav.dashboard", icon: LayoutDashboard },
  { to: "/notes", i18n: "nav.notes", icon: BookOpen },
  { to: "/tasks", i18n: "nav.tasks", icon: ListTodo },
  { to: "/calendar", i18n: "nav.calendar", icon: CalendarDays },
  { to: "/solver", i18n: "nav.solver", icon: Wand2 },
  { to: "/challenges", i18n: "nav.challenges", icon: Trophy },
  { to: "/feedback", i18n: "nav.feedback", icon: MessageSquare },
];

type Props = {
  dock: DockPosition;
  setDock: (d: DockPosition) => void;
  collapsed: boolean;
  setCollapsed: (c: boolean) => void;
};

export const AppSidebar = ({ dock, setDock, collapsed, setCollapsed }: Props) => {
  const { t } = useTranslation();
  const location = useLocation();
  const isActive = (to: string) => location.pathname === to || location.pathname.startsWith(to + "/");

  const horizontal = dock === "bottom";

  // ---------- Bottom dock: slim horizontal bar ----------
  if (horizontal) {
    return (
      <aside
        aria-label="Primary"
        className="glass-strong rounded-2xl px-2 py-2 flex items-center gap-1 overflow-x-auto"
      >
        <Link
          to="/dashboard"
          className="shrink-0 px-2 grid place-items-center"
          aria-label="StudentOS home"
        >
          <Logo />
        </Link>
        <div className="h-6 w-px bg-border mx-1 shrink-0" />
        <nav className="flex items-center gap-0.5 min-w-0 flex-1 overflow-x-auto no-scrollbar">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? "page" : undefined}
                title={t(item.i18n)}
                className={cn(
                  "shrink-0 inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "bg-primary text-primary-foreground shadow-soft"
                    : "text-muted-foreground hover:text-foreground hover:bg-accent",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t(item.i18n)}</span>
              </Link>
            );
          })}
        </nav>
        <div className="h-6 w-px bg-border mx-1 shrink-0" />
        <div className="flex items-center gap-0.5 shrink-0">
          <DockMenu dock={dock} setDock={setDock} t={t} />
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
      </aside>
    );
  }

  // ---------- Left/Right dock: vertical column ----------
  return (
    <aside
      aria-label="Primary"
      className={cn(
        "glass-strong rounded-2xl flex flex-col p-2 transition-[width] duration-300 ease-out h-full",
        collapsed ? "w-[68px]" : "w-60",
      )}
    >
      <div
        className={cn(
          "flex items-center px-1 pt-1 pb-2",
          collapsed ? "justify-center" : "justify-between",
        )}
      >
        {!collapsed && (
          <Link to="/dashboard" aria-label="StudentOS home">
            <Logo />
          </Link>
        )}
        <Button
          variant="ghost"
          size="icon"
          className="rounded-full h-8 w-8"
          onClick={() => setCollapsed(!collapsed)}
          aria-label={collapsed ? t("sidebar.expand") : t("sidebar.collapse")}
        >
          {dock === "right"
            ? collapsed
              ? <ChevronLeft className="h-4 w-4" />
              : <ChevronRight className="h-4 w-4" />
            : collapsed
              ? <ChevronRight className="h-4 w-4" />
              : <ChevronLeft className="h-4 w-4" />}
        </Button>
      </div>

      <nav className="mt-2 flex-1 flex flex-col gap-0.5 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.to);
          return (
            <Link
              key={item.to}
              to={item.to}
              aria-current={active ? "page" : undefined}
              title={collapsed ? t(item.i18n) : undefined}
              className={cn(
                "group inline-flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-primary text-primary-foreground shadow-soft"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent",
                collapsed && "justify-center",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">{t(item.i18n)}</span>}
            </Link>
          );
        })}
      </nav>

      <div
        className={cn(
          "mt-2 pt-2 border-t border-border flex items-center gap-1",
          collapsed ? "flex-col" : "flex-wrap justify-between",
        )}
      >
        <DockMenu dock={dock} setDock={setDock} t={t} />
        <LanguageSwitcher />
        <ThemeToggle />
      </div>
    </aside>
  );
};

const DockMenu = ({
  dock,
  setDock,
  t,
}: {
  dock: DockPosition;
  setDock: (d: DockPosition) => void;
  t: (k: string) => string;
}) => {
  const Icon = dock === "left" ? PanelLeft : dock === "right" ? PanelRight : PanelBottom;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="rounded-full h-8 w-8"
          aria-label={t("sidebar.dock")}
        >
          <Icon className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuLabel className="text-xs text-muted-foreground font-normal">
          {t("sidebar.dock")}
        </DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => setDock("left")} className="gap-2">
          <PanelLeft className="h-3.5 w-3.5" /> {t("sidebar.dockLeft")}
          {dock === "left" && <span className="ml-auto text-xs">•</span>}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => setDock("right")} className="gap-2">
          <PanelRight className="h-3.5 w-3.5" /> {t("sidebar.dockRight")}
          {dock === "right" && <span className="ml-auto text-xs">•</span>}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => setDock("bottom")} className="gap-2">
          <PanelBottom className="h-3.5 w-3.5" /> {t("sidebar.dockBottom")}
          {dock === "bottom" && <span className="ml-auto text-xs">•</span>}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

// re-export for parent
export { ChevronDown, ChevronUp };
