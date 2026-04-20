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
};

// Hand-tuned cluster: dense dark core on the left, scattered softer satellites
const BLOBS: Blob[] = [
  // Core (anchored, minimal movement)
  { x: 18, y: 32, size: 90, alpha: 0.95, depth: 6, blur: 8 },
  { x: 22, y: 45, size: 75, alpha: 0.85, depth: 8, blur: 10 },
  { x: 12, y: 55, size: 70, alpha: 0.75, depth: 10, blur: 12 },
  { x: 28, y: 28, size: 55, alpha: 0.65, depth: 12, blur: 10 },
  // Mid-cloud (medium movement)
  { x: 35, y: 50, size: 60, alpha: 0.45, depth: 18, blur: 14 },
  { x: 30, y: 70, size: 65, alpha: 0.50, depth: 20, blur: 14 },
  { x: 8, y: 75, size: 50, alpha: 0.55, depth: 16, blur: 12 },
  { x: 42, y: 38, size: 45, alpha: 0.30, depth: 22, blur: 16 },
  // Drifting satellites (most movement, softer)
  { x: 50, y: 60, size: 55, alpha: 0.20, depth: 30, blur: 20 },
  { x: 45, y: 20, size: 40, alpha: 0.18, depth: 28, blur: 18 },
  { x: 15, y: 88, size: 45, alpha: 0.25, depth: 26, blur: 18 },
  { x: 38, y: 82, size: 50, alpha: 0.22, depth: 32, blur: 20 },
  { x: 55, y: 45, size: 40, alpha: 0.14, depth: 36, blur: 22 },
  { x: 25, y: 12, size: 38, alpha: 0.20, depth: 24, blur: 16 },
];

export const AuroraBackdrop = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef({ x: 0, y: 0 });
  const currentRef = useRef({ x: 0, y: 0 });
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      // Normalize to -1..1 from screen center
      targetRef.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      targetRef.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };

    const tick = () => {
      // Ease toward target
      currentRef.current.x += (targetRef.current.x - currentRef.current.x) * 0.06;
      currentRef.current.y += (targetRef.current.y - currentRef.current.y) * 0.06;

      const el = containerRef.current;
      if (el) {
        el.style.setProperty("--mx", currentRef.current.x.toFixed(3));
        el.style.setProperty("--my", currentRef.current.y.toFixed(3));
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
      style={{ ["--mx" as string]: "0", ["--my" as string]: "0" }}
    >
      {BLOBS.map((b, i) => (
        <div
          key={i}
          className="absolute rounded-full will-change-transform"
          style={{
            left: `${b.x}%`,
            top: `${b.y}%`,
            width: `${b.size}vmax`,
            height: `${b.size}vmax`,
            transform: `translate3d(calc(-50% + (var(--mx) * ${b.depth}px)), calc(-50% + (var(--my) * ${b.depth}px)), 0)`,
            background: `radial-gradient(circle at 50% 50%, hsl(0 0% 0% / ${b.alpha}), hsl(0 0% 0% / ${(b.alpha * 0.45).toFixed(2)}) 30%, hsl(0 0% 0% / ${(b.alpha * 0.18).toFixed(2)}) 55%, hsl(0 0% 0% / ${(b.alpha * 0.05).toFixed(2)}) 78%, transparent 100%)`,
            filter: `blur(${b.blur}px)`,
            transition: "transform 0.1s linear",
          }}
        />
      ))}

      {/* Subtle brushed streaks for metallic anisotropy */}
      <div className="aurora-brushed" />
    </div>
  );
};
