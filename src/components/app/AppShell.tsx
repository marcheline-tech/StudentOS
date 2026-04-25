import { useEffect, type ReactNode } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import { AppSidebar } from "./AppSidebar";
import { AppTopBar } from "./AppTopBar";
import { JellyBackground } from "./JellyBackground";
import { useAnimatedBackground } from "@/hooks/useAnimatedBackground";
import { TopBarProvider, useTopBar } from "./TopBarContext";
import { UpgradeModal } from "@/components/UpgradeModal";

const ShellInner = ({ children }: { children: ReactNode }) => {
  const isMobile = useIsMobile();
  const { enabled: bgEnabled } = useAnimatedBackground();
  const ctx = useTopBar();

  useEffect(() => {
    document.documentElement.dataset.shell = isMobile ? "mobile" : "desktop";
    return () => {
      delete document.documentElement.dataset.shell;
    };
  }, [isMobile]);

  return (
    <>
      {bgEnabled && <JellyBackground />}
      <div className="min-h-screen relative z-10">
        {!isMobile && (
          <aside className="hidden md:block fixed top-3 bottom-3 left-3 z-40 w-[208px]">
            <AppSidebar variant="vertical" />
          </aside>
        )}

        <div className={isMobile ? "" : "md:pl-[224px]"}>
          <AppTopBar actions={ctx?.actions} />
          <main className="px-4 pt-3 md:px-3 md:pt-4 pb-[calc(6.25rem+env(safe-area-inset-bottom))] md:pb-6">
            {children}
          </main>
        </div>

        {isMobile && (
          <div className="fixed left-0 right-0 bottom-0 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] z-40 container max-w-5xl mx-auto pointer-events-none">
            <div className="pointer-events-auto">
              <AppSidebar variant="horizontal" />
            </div>
          </div>
        )}
      </div>
      <UpgradeModal />
    </>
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
