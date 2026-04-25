import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Logo } from "@/components/Logo";
import { GlobalSearch } from "@/components/GlobalSearch";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AccountMenu } from "./AccountMenu";
import { PremiumUpgradeButton } from "@/components/billing/PremiumUpgradeButton";
import { useAuth } from "@/hooks/useAuth";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

type Props = {
  className?: string;
  /** Optional page-specific actions rendered just before the lang/theme/account cluster. */
  actions?: ReactNode;
};

/**
 * Global frosted top bar shown on every authenticated page.
 *
 * Desktop: [ Logo ]  [ Centered search ]  [ actions · lang · theme · account ]
 * Mobile:  [ Logo ]              [ search(icon) · actions · lang · theme ]
 *          (Account lives in the bottom dock on mobile)
 */
export const AppTopBar = ({ className, actions }: Props) => {
  const isMobile = useIsMobile();
  const { profile } = useAuth();
  const isPremium = !!(
    profile?.is_premium ||
    (profile?.premium_until && new Date(profile.premium_until).getTime() > Date.now())
  );

  return (
    <header
      className={cn(
        "sticky z-30 mx-4 mt-3 md:mx-3 md:mt-3",
        // Push the bar below the iOS notch on mobile.
        "top-[max(0.75rem,env(safe-area-inset-top))]",
        className,
      )}
    >
      <div className="glass-bar rounded-2xl px-2 py-2 flex items-center gap-1.5 md:px-3 md:py-2 md:gap-3">
        <Link
          to="/dashboard"
          aria-label="StudentOS home"
          className="shrink-0 h-11 w-11 md:h-10 md:w-10 grid place-items-center rounded-xl glow-hover"
        >
          <Logo />
        </Link>

        {isMobile ? (
          // Mobile: keep it minimal — search, page actions, upgrade, account.
          // Language + theme + palette live inside the AccountMenu.
          <div className="flex-1 flex items-center justify-end min-w-0 gap-1">
            <GlobalSearch compact />
            {actions}
            {!isPremium && <PremiumUpgradeButton />}
            <AccountMenu compact />
          </div>
        ) : (
          <>
            <div className="flex-1 flex items-center justify-center min-w-0">
              <div className="w-full max-w-md">
                <GlobalSearch />
              </div>
            </div>
            <div className="shrink-0 flex items-center gap-1">
              {actions}
              {!isPremium && <PremiumUpgradeButton />}
              <LanguageSwitcher />
              <ThemeToggle />
              <AccountMenu compact />
            </div>
          </>
        )}
      </div>
    </header>
  );
};
