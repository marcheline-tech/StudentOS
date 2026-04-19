import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

type Header = { title: string; subtitle?: string } | null;

type Ctx = {
  actions: ReactNode | null;
  setActions: (node: ReactNode | null) => void;
  header: Header;
  setHeader: (h: Header) => void;
};

const TopBarContext = createContext<Ctx | null>(null);

export const TopBarProvider = ({ children }: { children: ReactNode }) => {
  const [actions, setActions] = useState<ReactNode | null>(null);
  const [header, setHeader] = useState<Header>(null);
  return (
    <TopBarContext.Provider value={{ actions, setActions, header, setHeader }}>
      {children}
    </TopBarContext.Provider>
  );
};

export const useTopBar = () => useContext(TopBarContext);

/**
 * Mount this from a page to inject extra controls into the global AppTopBar.
 * Cleans up on unmount.
 */
export const useTopBarActions = (node: ReactNode | null, deps: unknown[] = []) => {
  const ctx = useContext(TopBarContext);
  useEffect(() => {
    if (!ctx) return;
    ctx.setActions(node);
    return () => ctx.setActions(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
};

/**
 * Mount from a page to set its title (and optional subtitle) shown on the
 * left side of the global AppTopBar. Clears on unmount so the dashboard
 * (which doesn't call this) stays bare.
 */
export const usePageHeader = (title: string | null, subtitle?: string, deps: unknown[] = []) => {
  const ctx = useContext(TopBarContext);
  useEffect(() => {
    if (!ctx) return;
    ctx.setHeader(title ? { title, subtitle } : null);
    return () => ctx.setHeader(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, subtitle, ...deps]);
};
