// Per-user preferences for the animated "jelly" background.
// - `enabled`: whether to render the background at all.
// - `palette`: which color scheme to use ("silk" | "aurora" | "monochrome").
// Stored in localStorage keyed by user id so each account keeps its own choice.
// Components subscribe via a custom event so changes apply instantly app-wide.
import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";

export type BackgroundPalette =
  | "silk"
  | "aurora"
  | "monochrome"
  | "nocturne"
  | "ember"
  | "sandstone"
  | "oceanic"
  | "plum"
  | "forest"
  | "rose-gold"
  | "graphite"
  | "haze"
  | "smoke"
  | "midnight"
  | "twilight";
export const BACKGROUND_PALETTES: BackgroundPalette[] = [
  "silk",
  "aurora",
  "monochrome",
  "nocturne",
  "ember",
  "sandstone",
  "oceanic",
  "plum",
  "forest",
  "rose-gold",
  "graphite",
  "haze",
  "smoke",
  "midnight",
  "twilight",
];

const EVENT_NAME = "studentos:animated-bg-changed";
const enabledKeyFor = (userId: string | null | undefined) =>
  `studentos.animatedBg.${userId ?? "anon"}`;
const paletteKeyFor = (userId: string | null | undefined) =>
  `studentos.animatedBg.palette.${userId ?? "anon"}`;

const readEnabled = (userId: string | null | undefined): boolean => {
  if (typeof window === "undefined") return true;
  const v = localStorage.getItem(enabledKeyFor(userId));
  return v === null ? true : v === "1";
};

const readPalette = (userId: string | null | undefined): BackgroundPalette => {
  if (typeof window === "undefined") return "silk";
  const v = localStorage.getItem(paletteKeyFor(userId));
  return (BACKGROUND_PALETTES as string[]).includes(v ?? "")
    ? (v as BackgroundPalette)
    : "silk";
};

type Detail = {
  userId: string | null;
  enabled: boolean;
  palette: BackgroundPalette;
};

export const useAnimatedBackground = () => {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [enabled, setEnabledState] = useState<boolean>(() => readEnabled(userId));
  const [palette, setPaletteState] = useState<BackgroundPalette>(() => readPalette(userId));

  // Re-read whenever the user changes (login / logout / account switch).
  useEffect(() => {
    setEnabledState(readEnabled(userId));
    setPaletteState(readPalette(userId));
  }, [userId]);

  // Listen for cross-component updates so any change reflects everywhere.
  useEffect(() => {
    const onChange = (e: Event) => {
      const detail = (e as CustomEvent<Detail>).detail;
      if (detail?.userId !== userId) return;
      setEnabledState(detail.enabled);
      setPaletteState(detail.palette);
    };
    window.addEventListener(EVENT_NAME, onChange);
    return () => window.removeEventListener(EVENT_NAME, onChange);
  }, [userId]);

  const broadcast = useCallback(
    (nextEnabled: boolean, nextPalette: BackgroundPalette) => {
      window.dispatchEvent(
        new CustomEvent<Detail>(EVENT_NAME, {
          detail: { userId, enabled: nextEnabled, palette: nextPalette },
        }),
      );
    },
    [userId],
  );

  const setEnabled = useCallback(
    (next: boolean) => {
      try {
        localStorage.setItem(enabledKeyFor(userId), next ? "1" : "0");
      } catch {
        /* ignore quota errors */
      }
      setEnabledState(next);
      broadcast(next, palette);
    },
    [userId, palette, broadcast],
  );

  const setPalette = useCallback(
    (next: BackgroundPalette) => {
      try {
        localStorage.setItem(paletteKeyFor(userId), next);
      } catch {
        /* ignore quota errors */
      }
      setPaletteState(next);
      broadcast(enabled, next);
    },
    [userId, enabled, broadcast],
  );

  return { enabled, setEnabled, palette, setPalette };
};
