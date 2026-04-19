import { useEffect, type ReactNode } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import { AppSidebar } from "./AppSidebar";
import { AppTopBar } from "./AppTopBar";
import { JellyBackground } from "./JellyBackground";
import { useAnimatedBackground } from "@/hooks/useAnimatedBackground";

/**
 * Authenticated app shell.
 *
 * Layout (desktop ≥ md):
 *   ┌──────────────────────────────────────────────┐
 *   │ Top Bar (frosted, sticky)                    │
 *   ├────────┬─────────────────────────────────────┤
 *   │ Side   │ Page content                        │
 *   │ bar    │                                     │
 *   └────────┴─────────────────────────────────────┘
 *
 * Mobile (<md):
 *   - Top bar stays at top.
 *   - Sidebar collapses into a slim bottom dock.
 */
export const AppShell = ({ children }: { children: ReactNode }) => {
  const isMobile = useIsMobile();
  const { enabled: bgEnabled } = useAnimatedBackground();

  // Tag the html element so CSS can react to the active layout.
  useEffect(() => {
    document.documentElement.dataset.shell = isMobile ? "mobile" : "desktop";
    return () => {
      delete document.documentElement.dataset.shell;
    };
  }, [isMobile]);

  return (
    <div className="min-h-screen relative">
      {bgEnabled && <JellyBackground />}

      {/* Desktop sidebar — fixed left column */}
      {!isMobile && (
        <aside className="hidden md:block fixed top-3 bottom-3 left-3 z-40 w-[208px]">
          <AppSidebar variant="vertical" />
        </aside>
      )}

      {/* Right column: top bar + page content */}
      <div className={isMobile ? "" : "md:pl-[224px]"}>
        <AppTopBar />

        <main className="px-3 pt-4 pb-24 md:pb-6">{children}</main>
      </div>

      {/* Mobile bottom dock */}
      {isMobile && (
        <div className="fixed left-0 right-0 bottom-3 px-3 z-40 container max-w-5xl mx-auto">
          <AppSidebar variant="horizontal" />
        </div>
      )}
    </div>
  );
};
