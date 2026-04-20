import { useEffect, useRef, useState } from "react";

/**
 * useParallax — returns a translateY offset (in px) based on the element's
 * position relative to the viewport center. Subtle drift, capped + smoothed
 * via rAF. Respects prefers-reduced-motion.
 *
 * @param strength  0 = none, 1 = strong. Default 0.15 (subtle).
 * @param max       Max |offset| in px. Default 40.
 */
export function useParallax<T extends HTMLElement = HTMLDivElement>(
  strength = 0.15,
  max = 40
) {
  const ref = useRef<T | null>(null);
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;

    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      // distance of element center from viewport center, normalized to [-1, 1]
      const center = rect.top + rect.height / 2;
      const delta = (center - vh / 2) / vh;
      const next = Math.max(-max, Math.min(max, -delta * strength * vh));
      setOffset(next);
    };
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [strength, max]);

  return { ref, offset };
}
