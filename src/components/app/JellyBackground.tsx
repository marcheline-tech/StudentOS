import { useEffect, useRef } from "react";
import { useAnimatedBackground } from "@/hooks/useAnimatedBackground";

/**
 * Ambient "jelly" background.
 * - Four soft blobs drift with a slow base animation.
 * - Three large blobs parallax with the cursor; a 4th smaller "depth" blob
 *   actively tracks the pointer for a tactile, interactive feel.
 * - A `--pulse` CSS var spikes when the user moves the mouse and decays
 *   while idle, gently scaling the blobs for a "breathing" effect.
 * - Color scheme is driven by the user's selected `palette` via a data-attribute
 *   that maps to CSS rules in index.css.
 * - Pure CSS transforms; no canvas, no layout cost. Pointer-events disabled.
 * - Respects `prefers-reduced-motion`: disables cursor parallax + pulse.
 */
export const JellyBackground = () => {
  const { palette } = useAnimatedBackground();
  const rootRef = useRef<HTMLDivElement>(null);

  // Mirror the active palette onto <html> so accent/hover tokens can tint
  // themselves to match the background (see palette accent overrides in index.css).
  useEffect(() => {
    const el = document.documentElement;
    el.setAttribute("data-bg-palette", palette);
    return () => {
      el.removeAttribute("data-bg-palette");
    };
  }, [palette]);
  const rafRef = useRef<number | null>(null);
  const targetRef = useRef({ x: 0, y: 0 });
  const currentRef = useRef({ x: 0, y: 0 });
  const pulseRef = useRef(0);
  const lastMoveRef = useRef(0);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    const onMove = (e: PointerEvent) => {
      // Normalize cursor to [-1, 1] from viewport center.
      const x = (e.clientX / window.innerWidth) * 2 - 1;
      const y = (e.clientY / window.innerHeight) * 2 - 1;
      targetRef.current = { x, y };
      lastMoveRef.current = performance.now();
      // Boost the pulse on movement (clamped at 1).
      pulseRef.current = Math.min(1, pulseRef.current + 0.18);
    };

    const tick = () => {
      // Smoothly ease current toward target (lerp).
      currentRef.current.x += (targetRef.current.x - currentRef.current.x) * 0.06;
      currentRef.current.y += (targetRef.current.y - currentRef.current.y) * 0.06;
      // Pulse decays slowly back to 0 while idle.
      pulseRef.current *= 0.965;
      root.style.setProperty("--mx", currentRef.current.x.toFixed(3));
      root.style.setProperty("--my", currentRef.current.y.toFixed(3));
      root.style.setProperty("--pulse", pulseRef.current.toFixed(3));
      rafRef.current = requestAnimationFrame(tick);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener("pointermove", onMove);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return (
    <div
      ref={rootRef}
      aria-hidden
      data-palette={palette}
      className="jelly-bg pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      <div className="jelly-blob jelly-blob--a" />
      <div className="jelly-blob jelly-blob--b" />
      <div className="jelly-blob jelly-blob--c" />
      <div className="jelly-blob jelly-blob--d" />
      <div className="jelly-grain" />
    </div>
  );
};
