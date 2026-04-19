import {
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  ListTodo,
  MessageSquare,
  Sparkles,
  Trophy,
  Wand2,
  PanelLeft,
  PanelRight,
  PanelBottom,
  Ticket,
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
import { useAuth } from "@/hooks/useAuth";
import { AccountMenu } from "./AccountMenu";
import { ProfileCard } from "./ProfileCard";
import type { DockPosition } from "./AppShell";

const OWNER_EMAIL = "setiawanmarcheline@gmail.com";

type AccentKey = "mint" | "lavender" | "peach";

type NavItem = {
  to: string;
  i18n: string;
  icon: typeof LayoutDashboard;
  accent?: AccentKey;
};

type NavGroup = {
  i18n: string;
  items: NavItem[];
};

// Accent mapping mirrors the dashboard widget categorization:
//   Mint     → progress / learning surfaces
//   Lavender → knowledge / planning surfaces
//   Peach    → action / value surfaces
const NAV_GROUPS: NavGroup[] = [
  {
    i18n: "sidebar.groupCore",
    items: [
      { to: "/dashboard", i18n: "nav.dashboard", icon: LayoutDashboard },
      { to: "/notes", i18n: "nav.notes", icon: BookOpen, accent: "lavender" },
    ],
  },
  {
    i18n: "sidebar.groupTools",
    items: [
      { to: "/study-plan", i18n: "nav.studyPlan", icon: Sparkles, accent: "mint" },
      { to: "/tasks", i18n: "nav.tasks", icon: ListTodo, accent: "peach" },
      { to: "/calendar", i18n: "nav.calendar", icon: CalendarDays, accent: "lavender" },
      { to: "/solver", i18n: "nav.solver", icon: Wand2, accent: "peach" },
    ],
  },
  {
    i18n: "sidebar.groupOther",
    items: [
      { to: "/challenges", i18n: "nav.challenges", icon: Trophy, accent: "mint" },
      { to: "/feedback", i18n: "nav.feedback", icon: MessageSquare, accent: "peach" },
    ],
  },
];

// Flat list for the bottom dock (mobile / horizontal mode)
const FLAT_NAV: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

type Props = {
  dock: DockPosition;
  setDock: (d: DockPosition) => void;
  collapsed: boolean;
  setCollapsed: (c: boolean) => void;
};

export const AppSidebar = ({ dock, setDock, collapsed, setCollapsed }: Props) => {
  const { t } = useTranslation();
  const location = useLocation();
  const { user } = useAuth();
  const isActive = (to: string) => location.pathname === to || location.pathname.startsWith(to + "/");

  // Owner sees an extra "Promo codes" entry in the Other group.
  const isOwner = !!user?.email && user.email.toLowerCase() === OWNER_EMAIL;
  const navGroups: NavGroup[] = isOwner
    ? NAV_GROUPS.map((g) =>
        g.i18n === "sidebar.groupOther"
          ? {
              ...g,
              items: [
                ...g.items,
                { to: "/admin/promo-codes", i18n: "Promo codes", icon: Ticket, accent: "lavender" },
              ],
            }
          : g,
      )
    : NAV_GROUPS;
  const flatNav = navGroups.flatMap((g) => g.items);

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
        <div className="h-6 w-px bg-border/60 mx-1 shrink-0" />
        <nav className="flex items-center gap-0.5 min-w-0 flex-1 overflow-x-auto no-scrollbar">
          {flatNav.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? "page" : undefined}
                data-accent={item.accent}
                title={t(item.i18n)}
                className={cn(
                  "shrink-0 inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition-all",
                  active
                    ? "bg-accent text-foreground shadow-soft"
                    : "text-muted-foreground hover:text-foreground hover:bg-accent/60",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t(item.i18n)}</span>
              </Link>
            );
          })}
        </nav>
        <div className="h-6 w-px bg-border/60 mx-1 shrink-0" />
        <div className="flex items-center gap-0.5 shrink-0">
          <DockMenu dock={dock} setDock={setDock} t={t} />
          <LanguageSwitcher />
          <ThemeToggle />
          <AccountMenu compact />
        </div>
      </aside>
    );
  }

  // ---------- Left/Right dock: vertical column with grouped sections ----------
  return (
    <aside
      aria-label="Primary"
      className={cn(
        "glass-strong rounded-2xl flex flex-col p-2 transition-[width] duration-300 ease-out h-full",
        collapsed ? "w-[64px]" : "w-56",
      )}
    >
      <div
        className={cn(
          "flex items-center px-1 pt-1 pb-3",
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
          className="rounded-full h-8 w-8 text-muted-foreground hover:text-foreground"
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

      <nav className="flex-1 flex flex-col gap-3 overflow-y-auto no-scrollbar">
        {navGroups.map((group, gi) => (
          <div key={group.i18n} className="flex flex-col gap-0.5">
            {!collapsed && (
              <div className="px-2.5 pt-1 pb-1 text-[10px] uppercase tracking-[0.14em] text-muted-foreground/70 font-mono font-medium">
                {t(group.i18n)}
              </div>
            )}
            {collapsed && gi > 0 && (
              <div className="mx-3 my-1 h-px bg-border/50" />
            )}
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={active ? "page" : undefined}
                  data-accent={item.accent}
                  title={collapsed ? t(item.i18n) : undefined}
                  className={cn(
                    "group inline-flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium transition-all",
                    active
                      ? "bg-accent text-foreground shadow-soft"
                      : "text-muted-foreground hover:text-foreground hover:bg-accent/60",
                    collapsed && "justify-center",
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-colors",
                      active ? "text-foreground" : "text-muted-foreground group-hover:text-foreground",
                    )}
                  />
                  {!collapsed && <span className="truncate">{t(item.i18n)}</span>}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div
        className={cn(
          "mt-3 pt-3 border-t border-border/60 flex flex-col gap-2",
        )}
      >
        <div
          className={cn(
            "flex items-center gap-1",
            collapsed ? "flex-col" : "flex-wrap justify-between",
          )}
        >
          <DockMenu dock={dock} setDock={setDock} t={t} />
          <LanguageSwitcher />
          <ThemeToggle />
          <AccountMenu compact />
        </div>
        <ProfileCard compact={collapsed} />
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
          className="rounded-full h-8 w-8 text-muted-foreground hover:text-foreground"
          aria-label={t("sidebar.dock")}
        >
          <Icon className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuLabel className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-mono font-medium">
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
