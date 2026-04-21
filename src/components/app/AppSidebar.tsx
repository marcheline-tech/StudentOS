import {
  BookOpen,
  CalendarDays,
  LayoutDashboard,
  ListTodo,
  MessageSquare,
  Sparkles,
  Trophy,
  Wand2,
  Ticket,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { ProfileCard } from "./ProfileCard";
import { AccountMenu } from "./AccountMenu";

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
      { to: "/tasks", i18n: "nav.tasks", icon: ListTodo, accent: "peach" },
      { to: "/calendar", i18n: "nav.calendar", icon: CalendarDays, accent: "lavender" },
    ],
  },
  {
    i18n: "sidebar.groupTools",
    items: [
      { to: "/study-plan", i18n: "nav.studyPlan", icon: Sparkles, accent: "mint" },
      { to: "/solver", i18n: "nav.solver", icon: Wand2, accent: "peach" },
      { to: "/challenges", i18n: "nav.challenges", icon: Trophy, accent: "mint" },
    ],
  },
  {
    i18n: "sidebar.groupOther",
    items: [
      { to: "/feedback", i18n: "nav.feedback", icon: MessageSquare, accent: "peach" },
    ],
  },
];

type Props = {
  /** vertical = desktop left column; horizontal = mobile bottom dock. */
  variant: "vertical" | "horizontal";
};

export const AppSidebar = ({ variant }: Props) => {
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

  if (variant === "horizontal") {
    const flatNav = navGroups.flatMap((g) => g.items);
    return (
      <aside
        aria-label="Primary"
        className="glass-bar rounded-2xl px-1.5 py-1.5 flex items-center gap-1"
      >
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
                  "shrink-0 inline-flex flex-col items-center gap-0.5 rounded-xl px-2 py-1.5 text-[10px] font-medium transition-all",
                  active
                    ? "bg-foreground/10 text-foreground"
                    : "text-muted-foreground hover:text-foreground hover:bg-foreground/5",
                )}
              >
                <Icon className="h-4 w-4" />
                <span className="leading-none">{t(item.i18n)}</span>
              </Link>
            );
          })}
        </nav>
        <div className="shrink-0 pl-1 ml-0.5 border-l border-border/50">
          <AccountMenu compact />
        </div>
      </aside>
    );
  }

  // ---------- Vertical: slim glass column ----------
  return (
    <aside
      aria-label="Primary"
      className="glass-bar rounded-2xl flex flex-col p-2 h-full"
    >
      <nav className="flex-1 flex flex-col gap-4 overflow-y-auto no-scrollbar pt-1">
        {navGroups.map((group) => (
          <div key={group.i18n} className="flex flex-col gap-0.5">
            <div className="px-3 pt-1 pb-1 text-[10px] uppercase tracking-[0.16em] text-muted-foreground/70 font-mono font-medium">
              {t(group.i18n)}
            </div>
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={active ? "page" : undefined}
                  data-accent={item.accent}
                  className={cn(
                    "group inline-flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-all",
                    active
                      ? "bg-foreground/10 text-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-foreground/5",
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-colors",
                      active ? "text-foreground" : "text-muted-foreground group-hover:text-foreground",
                    )}
                  />
                  <span className="truncate">{t(item.i18n)}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="mt-3 pt-3 border-t border-border/50">
        <ProfileCard compact={false} />
      </div>
    </aside>
  );
};
