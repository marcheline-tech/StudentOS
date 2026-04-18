import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

// Base appearance modes
export type ThemeMode = "light" | "dark" | "system";
// Optional pastel accent — applied on top of mode. `null` = monochrome default.
export type Pastel = "mint" | "lavender" | "peach" | "sky" | null;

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

const apply = (mode: ThemeMode, pastel: Pastel) => {
  const root = document.documentElement;
  const resolved = mode === "system" ? getSystem() : mode;
  root.classList.toggle("dark", resolved === "dark");
  root.style.colorScheme = resolved;
  if (pastel) root.setAttribute("data-theme", pastel);
  else root.removeAttribute("data-theme");
  return resolved;
};

const readMode = (): ThemeMode => {
  if (typeof window === "undefined") return "system";
  const v = localStorage.getItem(MODE_KEY);
  return v === "light" || v === "dark" || v === "system" ? v : "system";
};
const readPastel = (): Pastel => {
  if (typeof window === "undefined") return null;
  const v = localStorage.getItem(PASTEL_KEY);
  return v === "mint" || v === "lavender" || v === "peach" || v === "sky" ? v : null;
};

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const [mode, setModeState] = useState<ThemeMode>(readMode);
  const [pastel, setPastelState] = useState<Pastel>(readPastel);
  const [resolved, setResolved] = useState<"light" | "dark">(() =>
    typeof window === "undefined" ? "light" : (mode === "system" ? getSystem() : mode),
  );

  useEffect(() => {
    setResolved(apply(mode, pastel));
  }, [mode, pastel]);

  // Follow system changes when in system mode
  useEffect(() => {
    if (mode !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => setResolved(apply("system", pastel));
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, [mode, pastel]);

  const setMode = (m: ThemeMode) => {
    localStorage.setItem(MODE_KEY, m);
    setModeState(m);
  };
  const setPastel = (p: Pastel) => {
    if (p) localStorage.setItem(PASTEL_KEY, p);
    else localStorage.removeItem(PASTEL_KEY);
    setPastelState(p);
  };

  return (
    <ThemeContext.Provider value={{ mode, pastel, resolved, setMode, setPastel }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    // Safe fallback so toolbars/toasters that mount before the provider don't crash.
    return {
      mode: "system" as ThemeMode,
      pastel: null as Pastel,
      resolved: "light" as const,
      setMode: (m: ThemeMode) => {
        try { localStorage.setItem(MODE_KEY, m); } catch { /* noop */ }
        apply(m, readPastel());
      },
      setPastel: (p: Pastel) => {
        try {
          if (p) localStorage.setItem(PASTEL_KEY, p);
          else localStorage.removeItem(PASTEL_KEY);
        } catch { /* noop */ }
        apply(readMode(), p);
      },
    };
  }
  return ctx;
};
