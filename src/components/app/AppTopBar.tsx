import { Link } from "react-router-dom";
import { Logo } from "@/components/Logo";
import { GlobalSearch } from "@/components/GlobalSearch";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AccountMenu } from "./AccountMenu";
import { cn } from "@/lib/utils";

type Props = {
  /** Extra padding to align with whichever side the sidebar is docked. */
  className?: string;
};

/**
 * Global frosted top bar shown on every authenticated page.
 *
 * Layout:
 *   [ Logo ]            [ Centered search ]            [ lang · theme · account ]
 *
 * Designed to sit above the main content; the sidebar stays beside / below it.
 */
export const AppTopBar = ({ className }: Props) => {
  return (
    <header
      className={cn(
        "sticky top-3 z-30 mx-3",
        className,
      )}
    >
      <div className="glass-bar rounded-2xl px-3 py-2 flex items-center gap-3">
        <Link
          to="/dashboard"
          aria-label="StudentOS home"
          className="shrink-0 px-1 grid place-items-center rounded-xl glow-hover"
        >
          <Logo />
        </Link>

        {/* Center: search — full-width on small screens, centered on large */}
        <div className="flex-1 flex items-center justify-center min-w-0">
          <div className="w-full max-w-md">
            <GlobalSearch />
          </div>
        </div>

        <div className="shrink-0 flex items-center gap-1">
          <LanguageSwitcher />
          <ThemeToggle />
          <AccountMenu compact />
        </div>
      </div>
    </header>
  );
};
