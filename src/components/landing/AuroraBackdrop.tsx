import { useEffect, useRef } from "react";

/**
 * AuroraBackdrop — graphite smoke composed of many soft blobs that drift with
 * the cursor. The dark core stays anchored on the left while smaller satellite
 * blobs scatter outward, creating an organic cloud-like field.
 */

type Blob = {
  /** % position from left */
  x: number;
  /** % position from top */
  y: number;
  /** size in vmax */
  size: number;
  /** core opacity 0-1 */
  alpha: number;
  /** parallax strength (higher = moves more with cursor) */
  depth: number;
  /** blur in px */
  blur: number;
  /** ambient drift radius in px */
  driftR: number;
  /** drift period in seconds (x axis) */
  periodX: number;
  /** drift period in seconds (y axis) */
  periodY: number;
  /** phase offset 0..1 to desynchronize */
  phase: number;
};

// Hand-tuned cluster: dense dark core on the left, scattered softer satellites
const BLOBS: Blob[] = [
  // Core (anchored, minimal movement + slow drift)
  { x: 18, y: 32, size: 90, alpha: 0.95, depth: 6,  blur: 8,  driftR: 14, periodX: 22, periodY: 28, phase: 0.00 },
  { x: 22, y: 45, size: 75, alpha: 0.85, depth: 8,  blur: 10, driftR: 18, periodX: 26, periodY: 19, phase: 0.18 },
  { x: 12, y: 55, size: 70, alpha: 0.75, depth: 10, blur: 12, driftR: 16, periodX: 24, periodY: 31, phase: 0.42 },
  { x: 28, y: 28, size: 55, alpha: 0.65, depth: 12, blur: 10, driftR: 20, periodX: 30, periodY: 23, phase: 0.65 },
  // Mid-cloud (medium movement + medium drift)
  { x: 35, y: 50, size: 60, alpha: 0.45, depth: 18, blur: 14, driftR: 28, periodX: 18, periodY: 27, phase: 0.10 },
  { x: 30, y: 70, size: 65, alpha: 0.50, depth: 20, blur: 14, driftR: 26, periodX: 21, periodY: 17, phase: 0.55 },
  { x: 8,  y: 75, size: 50, alpha: 0.55, depth: 16, blur: 12, driftR: 22, periodX: 25, periodY: 32, phase: 0.32 },
  { x: 42, y: 38, size: 45, alpha: 0.30, depth: 22, blur: 16, driftR: 32, periodX: 16, periodY: 22, phase: 0.78 },
  // Drifting satellites (most movement + biggest drift)
  { x: 50, y: 60, size: 55, alpha: 0.20, depth: 30, blur: 20, driftR: 44, periodX: 14, periodY: 20, phase: 0.05 },
  { x: 45, y: 20, size: 40, alpha: 0.18, depth: 28, blur: 18, driftR: 40, periodX: 19, periodY: 13, phase: 0.62 },
  { x: 15, y: 88, size: 45, alpha: 0.25, depth: 26, blur: 18, driftR: 36, periodX: 23, periodY: 29, phase: 0.27 },
  { x: 38, y: 82, size: 50, alpha: 0.22, depth: 32, blur: 20, driftR: 42, periodX: 17, periodY: 24, phase: 0.83 },
  { x: 55, y: 45, size: 40, alpha: 0.14, depth: 36, blur: 22, driftR: 48, periodX: 12, periodY: 18, phase: 0.48 },
  { x: 25, y: 12, size: 38, alpha: 0.20, depth: 24, blur: 16, driftR: 30, periodX: 20, periodY: 26, phase: 0.71 },
];

const TWO_PI = Math.PI * 2;

export const AuroraBackdrop = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const blobRefs = useRef<(HTMLDivElement | null)[]>([]);
  const targetRef = useRef({ x: 0, y: 0 });
  const currentRef = useRef({ x: 0, y: 0 });
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number>(performance.now());

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      // Normalize to -1..1 from screen center
      targetRef.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      targetRef.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };

    const tick = (now: number) => {
      // Ease cursor toward target
      currentRef.current.x += (targetRef.current.x - currentRef.current.x) * 0.06;
      currentRef.current.y += (targetRef.current.y - currentRef.current.y) * 0.06;

      const mx = currentRef.current.x;
      const my = currentRef.current.y;
      const t = (now - startRef.current) / 1000; // seconds

      for (let i = 0; i < BLOBS.length; i++) {
        const el = blobRefs.current[i];
        if (!el) continue;
        const b = BLOBS[i];
        // Ambient drift via independent sine waves on each axis
        const ax = Math.sin(((t / b.periodX) + b.phase) * TWO_PI) * b.driftR;
        const ay = Math.cos(((t / b.periodY) + b.phase) * TWO_PI) * b.driftR;
        // Cursor parallax
        const cx = mx * b.depth;
        const cy = my * b.depth;
        el.style.transform = `translate3d(calc(-50% + ${(ax + cx).toFixed(2)}px), calc(-50% + ${(ay + cy).toFixed(2)}px), 0)`;
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    window.addEventListener("mousemove", onMove);
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener("mousemove", onMove);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-background"
    >
      {BLOBS.map((b, i) => (
        <div
          key={i}
          ref={(el) => {
            blobRefs.current[i] = el;
          }}
          className="absolute rounded-full will-change-transform"
          style={{
            left: `${b.x}%`,
            top: `${b.y}%`,
            width: `${b.size}vmax`,
            height: `${b.size}vmax`,
            transform: `translate3d(-50%, -50%, 0)`,
            background: `radial-gradient(circle at 50% 50%, hsl(0 0% 0% / ${b.alpha}), hsl(0 0% 0% / ${(b.alpha * 0.45).toFixed(2)}) 30%, hsl(0 0% 0% / ${(b.alpha * 0.18).toFixed(2)}) 55%, hsl(0 0% 0% / ${(b.alpha * 0.05).toFixed(2)}) 78%, transparent 100%)`,
            filter: `blur(${b.blur}px)`,
          }}
        />
      ))}

      {/* Subtle brushed streaks for metallic anisotropy */}
      <div className="aurora-brushed" />
    </div>
  );
};
