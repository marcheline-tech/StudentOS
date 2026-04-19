// Per-user preference for the animated "jelly" background.
// Stored in localStorage keyed by user id so each account keeps its own choice.
// Defaults to ON. Components subscribe via a custom event so the toggle updates
// the whole app instantly without a page refresh.
import { useEffect, useState, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";

const EVENT_NAME = "studentos:animated-bg-changed";
const keyFor = (userId: string | null | undefined) =>
  `studentos.animatedBg.${userId ?? "anon"}`;

const read = (userId: string | null | undefined): boolean => {
  if (typeof window === "undefined") return true;
  const v = localStorage.getItem(keyFor(userId));
  return v === null ? true : v === "1";
};

export const useAnimatedBackground = () => {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [enabled, setEnabledState] = useState<boolean>(() => read(userId));

  // Re-read whenever the user changes (login / logout / account switch).
  useEffect(() => {
    setEnabledState(read(userId));
  }, [userId]);

  // Listen for cross-component updates (toggle in one place → reflect everywhere).
  useEffect(() => {
    const onChange = (e: Event) => {
      const detail = (e as CustomEvent<{ userId: string | null; enabled: boolean }>).detail;
      if (detail?.userId === userId) setEnabledState(detail.enabled);
    };
    window.addEventListener(EVENT_NAME, onChange);
    return () => window.removeEventListener(EVENT_NAME, onChange);
  }, [userId]);

  const setEnabled = useCallback(
    (next: boolean) => {
      try {
        localStorage.setItem(keyFor(userId), next ? "1" : "0");
      } catch {
        /* ignore quota errors */
      }
      setEnabledState(next);
      window.dispatchEvent(
        new CustomEvent(EVENT_NAME, { detail: { userId, enabled: next } }),
      );
    },
    [userId],
  );

  return { enabled, setEnabled };
};
