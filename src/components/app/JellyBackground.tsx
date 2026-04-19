import { useEffect, useRef } from "react";
import { useAnimatedBackground } from "@/hooks/useAnimatedBackground";

/**
 * Ambient "jelly" background.
 * - Three soft blobs drift with a slow base animation.
 * - On pointer move (desktop) they parallax toward the cursor for a tactile feel.
 * - Color scheme is driven by the user's selected `palette` via a data-attribute
 *   that maps to CSS rules in index.css.
 * - Pure CSS transforms; no canvas, no layout cost. Pointer-events disabled.
 * - Respects `prefers-reduced-motion`: disables cursor parallax + slows drift.
 */
export const JellyBackground = () => {
  const { palette } = useAnimatedBackground();
  const rootRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const targetRef = useRef({ x: 0, y: 0 });
  const currentRef = useRef({ x: 0, y: 0 });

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
    };

    const tick = () => {
      // Smoothly ease current toward target (lerp).
      currentRef.current.x += (targetRef.current.x - currentRef.current.x) * 0.06;
      currentRef.current.y += (targetRef.current.y - currentRef.current.y) * 0.06;
      root.style.setProperty("--mx", currentRef.current.x.toFixed(3));
      root.style.setProperty("--my", currentRef.current.y.toFixed(3));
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
      <div className="jelly-grain" />
    </div>
  );
};
