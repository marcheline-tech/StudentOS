import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

type Ctx = {
  actions: ReactNode | null;
  setActions: (node: ReactNode | null) => void;
};

const TopBarContext = createContext<Ctx | null>(null);

export const TopBarProvider = ({ children }: { children: ReactNode }) => {
  const [actions, setActions] = useState<ReactNode | null>(null);
  return (
    <TopBarContext.Provider value={{ actions, setActions }}>{children}</TopBarContext.Provider>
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
