import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

// Strict monochrome — appearance mode only. Pastel accents fully removed.
export type ThemeMode = "light" | "dark" | "system";
// Kept for backwards compatibility with any leftover imports — always null.
export type Pastel = null;

type Ctx = {
  mode: ThemeMode;
  pastel: Pastel;
  resolved: "light" | "dark";
  setMode: (m: ThemeMode) => void;
  setPastel: (p: Pastel) => void;
};

const ThemeContext = createContext<Ctx | undefined>(undefined);
const MODE_KEY = "studentos.theme";
const PASTEL_KEY = "studentos.theme.pastel";

const getSystem = (): "light" | "dark" =>
  typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";

const apply = (mode: ThemeMode) => {
  const root = document.documentElement;
  const resolved = mode === "system" ? getSystem() : mode;
  root.classList.toggle("dark", resolved === "dark");
  root.style.colorScheme = resolved;
  // Always strip any legacy pastel attribute so the monochrome theme wins.
  root.removeAttribute("data-theme");
  return resolved;
};

const readMode = (): ThemeMode => {
  if (typeof window === "undefined") return "system";
  const v = localStorage.getItem(MODE_KEY);
  return v === "light" || v === "dark" || v === "system" ? v : "system";
};

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const [mode, setModeState] = useState<ThemeMode>(readMode);
  const [resolved, setResolved] = useState<"light" | "dark">(() =>
    typeof window === "undefined" ? "light" : (mode === "system" ? getSystem() : mode),
  );

  // One-time cleanup of any persisted pastel preference from the old theme.
  useEffect(() => {
    try { localStorage.removeItem(PASTEL_KEY); } catch { /* noop */ }
  }, []);

  useEffect(() => {
    setResolved(apply(mode));
  }, [mode]);

  useEffect(() => {
    if (mode !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => setResolved(apply("system"));
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, [mode]);

  const setMode = (m: ThemeMode) => {
    localStorage.setItem(MODE_KEY, m);
    setModeState(m);
  };
  const setPastel = (_p: Pastel) => { /* no-op — monochrome only */ };

  return (
    <ThemeContext.Provider value={{ mode, pastel: null, resolved, setMode, setPastel }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      mode: "system" as ThemeMode,
      pastel: null as Pastel,
      resolved: "light" as const,
      setMode: (m: ThemeMode) => {
        try { localStorage.setItem(MODE_KEY, m); } catch { /* noop */ }
        apply(m);
      },
      setPastel: (_p: Pastel) => { /* no-op */ },
    };
  }
  return ctx;
};
