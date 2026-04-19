import { useEffect, useState, type ReactNode } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import { AppSidebar } from "./AppSidebar";
import { JellyBackground } from "./JellyBackground";
import { useAnimatedBackground } from "@/hooks/useAnimatedBackground";
import { cn } from "@/lib/utils";

export type DockPosition = "left" | "right" | "bottom";
const DOCK_KEY = "studentos.sidebar.dock";
const COLLAPSED_KEY = "studentos.sidebar.collapsed";

const readDock = (): DockPosition => {
  if (typeof window === "undefined") return "left";
  const v = localStorage.getItem(DOCK_KEY);
  return v === "left" || v === "right" || v === "bottom" ? v : "left";
};

/**
 * Wraps protected app routes with a dockable sidebar.
 * - Position (left / right / bottom) persisted per-user in localStorage.
 * - On mobile (<md) the sidebar always docks to the bottom for thumb reach.
 * - Each page keeps its own top header — the sidebar is *additive* nav.
 */
export const AppShell = ({ children }: { children: ReactNode }) => {
  const isMobile = useIsMobile();
  const { enabled: bgEnabled } = useAnimatedBackground();
  const [dock, setDockState] = useState<DockPosition>(readDock);
  const [collapsed, setCollapsedState] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem(COLLAPSED_KEY) === "1";
  });

  const setDock = (d: DockPosition) => {
    localStorage.setItem(DOCK_KEY, d);
    setDockState(d);
  };
  const setCollapsed = (c: boolean) => {
    localStorage.setItem(COLLAPSED_KEY, c ? "1" : "0");
    setCollapsedState(c);
  };

  // Force bottom dock on mobile but don't overwrite the saved preference.
  const effectiveDock: DockPosition = isMobile ? "bottom" : dock;

  // Help screen readers and CSS know the current shell layout.
  useEffect(() => {
    document.documentElement.dataset.dock = effectiveDock;
    return () => {
      delete document.documentElement.dataset.dock;
    };
  }, [effectiveDock]);

  if (effectiveDock === "bottom") {
    return (
      <div className="min-h-screen flex flex-col">
        {bgEnabled && <JellyBackground />}
        <div className="flex-1 pb-24 md:pb-28">{children}</div>
        <div
          className={cn(
            "fixed left-0 right-0 bottom-3 px-3 z-40",
            "container max-w-5xl mx-auto",
          )}
        >
          <AppSidebar
            dock={effectiveDock}
            setDock={setDock}
            collapsed={collapsed}
            setCollapsed={setCollapsed}
          />
        </div>
      </div>
    );
  }

  // Left / Right dock — fixed column, content gets matching padding.
  const sidebarSide = effectiveDock === "left" ? "left-3" : "right-3";
  const contentPad =
    effectiveDock === "left"
      ? collapsed
        ? "md:pl-[84px]"
        : "md:pl-[244px]"
      : collapsed
        ? "md:pr-[84px]"
        : "md:pr-[244px]";

  return (
    <div className="min-h-screen relative">
      {bgEnabled && <JellyBackground />}
      <aside
        className={cn(
          "hidden md:block fixed top-3 bottom-3 z-40 transition-[left,right] duration-300",
          sidebarSide,
        )}
      >
        <AppSidebar
          dock={effectiveDock}
          setDock={setDock}
          collapsed={collapsed}
          setCollapsed={setCollapsed}
        />
      </aside>
      <div className={cn("transition-[padding] duration-300", contentPad)}>{children}</div>
    </div>
  );
};
