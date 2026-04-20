import { useEffect, type ReactNode } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import { AppSidebar } from "./AppSidebar";
import { AppTopBar } from "./AppTopBar";
import { JellyBackground } from "./JellyBackground";
import { useAnimatedBackground } from "@/hooks/useAnimatedBackground";
import { TopBarProvider, useTopBar } from "./TopBarContext";
import { useAuth } from "@/hooks/useAuth";

const ShellInner = ({ children }: { children: ReactNode }) => {
  const isMobile = useIsMobile();
  const { enabled: bgEnabled } = useAnimatedBackground();
  const ctx = useTopBar();
  const { profile } = useAuth();
  const isPremium =
    !!profile?.is_premium ||
    (!!profile?.premium_until &&
      new Date(profile.premium_until).getTime() > Date.now());

  useEffect(() => {
    document.documentElement.dataset.shell = isMobile ? "mobile" : "desktop";
    return () => {
      delete document.documentElement.dataset.shell;
    };
  }, [isMobile]);

  useEffect(() => {
    if (isPremium) {
      document.documentElement.dataset.premium = "true";
    } else {
      delete document.documentElement.dataset.premium;
    }
    return () => {
      delete document.documentElement.dataset.premium;
    };
  }, [isPremium]);

  return (
    <div className="min-h-screen relative">
      {bgEnabled && <JellyBackground />}

      {!isMobile && (
        <aside className="hidden md:block fixed top-3 bottom-3 left-3 z-40 w-[208px]">
          <AppSidebar variant="vertical" />
        </aside>
      )}

      <div className={isMobile ? "" : "md:pl-[224px]"}>
        <AppTopBar actions={ctx?.actions} />
        <main className="px-3 pt-4 pb-24 md:pb-6">{children}</main>
      </div>

      {isMobile && (
        <div className="fixed left-0 right-0 bottom-3 px-3 z-40 container max-w-5xl mx-auto">
          <AppSidebar variant="horizontal" />
        </div>
      )}
    </div>
  );
};

/**
 * Authenticated app shell — slim glass sidebar + sticky frosted top bar.
 * Pages can inject controls into the top bar via {@link useTopBarActions}.
 */
export const AppShell = ({ children }: { children: ReactNode }) => (
  <TopBarProvider>
    <ShellInner>{children}</ShellInner>
  </TopBarProvider>
);
