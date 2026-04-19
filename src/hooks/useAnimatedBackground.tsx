// Per-user preferences for the animated "jelly" background.
// - `enabled`: whether to render the background at all.
// - `palette`: which color scheme to use ("silk" | "aurora" | ...).
// - `intensity`: 0.2 .. 1.6 multiplier for blob opacity (default 1).
// Stored in localStorage keyed by user id so each account keeps its own choice.
// Components subscribe via a custom event so changes apply instantly app-wide.
import { useEffect, useState, useCallback, useRef } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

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
  | "haze";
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
];

export const INTENSITY_MIN = 0.2;
export const INTENSITY_MAX = 1.6;
export const INTENSITY_DEFAULT = 1;

const EVENT_NAME = "studentos:animated-bg-changed";
const enabledKeyFor = (userId: string | null | undefined) =>
  `studentos.animatedBg.${userId ?? "anon"}`;
const paletteKeyFor = (userId: string | null | undefined) =>
  `studentos.animatedBg.palette.${userId ?? "anon"}`;
const intensityKeyFor = (userId: string | null | undefined) =>
  `studentos.animatedBg.intensity.${userId ?? "anon"}`;

const clampIntensity = (n: number): number => {
  if (!Number.isFinite(n)) return INTENSITY_DEFAULT;
  return Math.min(INTENSITY_MAX, Math.max(INTENSITY_MIN, n));
};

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

const readIntensity = (userId: string | null | undefined): number => {
  if (typeof window === "undefined") return INTENSITY_DEFAULT;
  const v = localStorage.getItem(intensityKeyFor(userId));
  if (v === null) return INTENSITY_DEFAULT;
  return clampIntensity(parseFloat(v));
};

type Detail = {
  userId: string | null;
  enabled: boolean;
  palette: BackgroundPalette;
  intensity: number;
};

export const useAnimatedBackground = () => {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [enabled, setEnabledState] = useState<boolean>(() => readEnabled(userId));
  const [palette, setPaletteState] = useState<BackgroundPalette>(() => readPalette(userId));
  const [intensity, setIntensityState] = useState<number>(() => readIntensity(userId));

  // Re-read whenever the user changes (login / logout / account switch).
  useEffect(() => {
    setEnabledState(readEnabled(userId));
    setPaletteState(readPalette(userId));
    setIntensityState(readIntensity(userId));
  }, [userId]);

  // Listen for cross-component updates so any change reflects everywhere.
  useEffect(() => {
    const onChange = (e: Event) => {
      const detail = (e as CustomEvent<Detail>).detail;
      if (detail?.userId !== userId) return;
      setEnabledState(detail.enabled);
      setPaletteState(detail.palette);
      setIntensityState(detail.intensity);
    };
    window.addEventListener(EVENT_NAME, onChange);
    return () => window.removeEventListener(EVENT_NAME, onChange);
  }, [userId]);

  const broadcast = useCallback(
    (nextEnabled: boolean, nextPalette: BackgroundPalette, nextIntensity: number) => {
      window.dispatchEvent(
        new CustomEvent<Detail>(EVENT_NAME, {
          detail: { userId, enabled: nextEnabled, palette: nextPalette, intensity: nextIntensity },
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
      broadcast(next, palette, intensity);
    },
    [userId, palette, intensity, broadcast],
  );

  const setPalette = useCallback(
    (next: BackgroundPalette) => {
      try {
        localStorage.setItem(paletteKeyFor(userId), next);
      } catch {
        /* ignore quota errors */
      }
      setPaletteState(next);
      broadcast(enabled, next, intensity);
    },
    [userId, enabled, intensity, broadcast],
  );

  const setIntensity = useCallback(
    (next: number) => {
      const clamped = clampIntensity(next);
      try {
        localStorage.setItem(intensityKeyFor(userId), String(clamped));
      } catch {
        /* ignore quota errors */
      }
      setIntensityState(clamped);
      broadcast(enabled, palette, clamped);
    },
    [userId, enabled, palette, broadcast],
  );

  return { enabled, setEnabled, palette, setPalette, intensity, setIntensity };
};
