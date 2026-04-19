import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Logo } from "@/components/Logo";
import { GlobalSearch } from "@/components/GlobalSearch";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AccountMenu } from "./AccountMenu";
import { cn } from "@/lib/utils";

type Props = {
  className?: string;
  /** Optional page-specific actions rendered just before the lang/theme/account cluster. */
  actions?: ReactNode;
  /** Optional page title + subtitle rendered on the left, after the logo. */
  header?: { title: string; subtitle?: string } | null;
};

/**
 * Global frosted top bar shown on every authenticated page.
 *
 * Layout:
 *   [ Logo · Page title ]   [ Centered search ]   [ actions · lang · theme · account ]
 */
export const AppTopBar = ({ className, actions, header }: Props) => {
  return (
    <header className={cn("sticky top-3 z-30 mx-3", className)}>
      <div className="glass-bar rounded-2xl px-3 py-2 flex items-center gap-3">
        <Link
          to="/dashboard"
          aria-label="StudentOS home"
          className="shrink-0 px-1 grid place-items-center rounded-xl glow-hover"
        >
          <Logo />
        </Link>

        {header && (
          <>
            <span aria-hidden className="hidden sm:block h-6 w-px bg-border/60 shrink-0" />
            <div className="hidden sm:flex min-w-0 flex-col leading-tight">
              <span className="text-sm font-semibold tracking-tight truncate">
                {header.title}
              </span>
              {header.subtitle && (
                <span className="text-[11px] text-muted-foreground truncate">
                  {header.subtitle}
                </span>
              )}
            </div>
          </>
        )}

        <div className="flex-1 flex items-center justify-center min-w-0">
          <div className="w-full max-w-md">
            <GlobalSearch />
          </div>
        </div>

        <div className="shrink-0 flex items-center gap-1">
          {actions}
          <LanguageSwitcher />
          <ThemeToggle />
          <AccountMenu compact />
        </div>
      </div>
    </header>
  );
};
