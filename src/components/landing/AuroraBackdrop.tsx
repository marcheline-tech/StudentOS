import { useEffect, useMemo, useRef } from "react";

/**
 * AuroraBackdrop — silvery smoke composed of many soft grayscale blobs that
 * drift continuously and respond to the cursor. Tuned for legibility: the
 * darkest core never exceeds ~mid-gray and falls off well before content sits.
 */

type Blob = {
  /** % position from left */
  x: number;
  /** % position from top */
  y: number;
  /** size in vmax */
  size: number;
  /** core opacity 0-1 (max ~0.55 to keep things readable) */
  alpha: number;
  /** lightness 0-100 — the gray tone of the blob */
  light: number;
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

const TWO_PI = Math.PI * 2;

// Deterministic PRNG so the blob field is stable across renders
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildBlobs(): Blob[] {
  const rand = mulberry32(7);
  const blobs: Blob[] = [];

  // Layer 1 — anchored core cluster, mid-gray, low movement
  // Concentrated in the upper-left third of the screen
  const coreCount = 8;
  for (let i = 0; i < coreCount; i++) {
    blobs.push({
      x: 8 + rand() * 28,        // 8% – 36%
      y: 18 + rand() * 45,       // 18% – 63%
      size: 28 + rand() * 22,    // 28 – 50 vmax
      alpha: 0.32 + rand() * 0.18, // 0.32 – 0.50
      light: 18 + rand() * 14,   // L 18 – 32 (dark gray)
      depth: 4 + rand() * 6,
      blur: 14 + rand() * 10,
      driftR: 14 + rand() * 14,
      periodX: 18 + rand() * 16,
      periodY: 18 + rand() * 16,
      phase: rand(),
    });
  }

  // Layer 2 — mid-cloud silver puffs scattered through the left half
  const midCount = 12;
  for (let i = 0; i < midCount; i++) {
    blobs.push({
      x: 4 + rand() * 50,        // 4% – 54%
      y: 6 + rand() * 88,        // 6% – 94%
      size: 18 + rand() * 22,    // 18 – 40 vmax
      alpha: 0.16 + rand() * 0.14, // 0.16 – 0.30
      light: 38 + rand() * 18,   // L 38 – 56 (mid gray / silver)
      depth: 12 + rand() * 12,
      blur: 18 + rand() * 14,
      driftR: 24 + rand() * 18,
      periodX: 14 + rand() * 16,
      periodY: 14 + rand() * 16,
      phase: rand(),
    });
  }

  // Layer 3 — wispy satellites that drift further across the canvas
  const wispCount = 12;
  for (let i = 0; i < wispCount; i++) {
    blobs.push({
      x: 2 + rand() * 70,        // 2% – 72%  (allowed to drift right)
      y: 4 + rand() * 92,        // 4% – 96%
      size: 12 + rand() * 18,    // 12 – 30 vmax
      alpha: 0.08 + rand() * 0.10, // 0.08 – 0.18
      light: 55 + rand() * 25,   // L 55 – 80 (light silver)
      depth: 22 + rand() * 18,
      blur: 22 + rand() * 16,
      driftR: 36 + rand() * 22,
      periodX: 10 + rand() * 14,
      periodY: 10 + rand() * 14,
      phase: rand(),
    });
  }

  return blobs;
}

// Inline SVG noise — turbulence + alpha tweak. Encoded as a data URL so the
// browser can tile it without a network request. Kept very light; we mask it
// to the blob area so body copy is unaffected.
const NOISE_SVG = `<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'>
  <filter id='n'>
    <feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/>
    <feColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.55 0'/>
  </filter>
  <rect width='100%' height='100%' filter='url(#n)'/>
</svg>`;
const NOISE_URL = `url("data:image/svg+xml;utf8,${encodeURIComponent(NOISE_SVG)}")`;

export const AuroraBackdrop = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const blobRefs = useRef<(HTMLDivElement | null)[]>([]);
  const targetRef = useRef({ x: 0, y: 0 });
  const currentRef = useRef({ x: 0, y: 0 });
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number>(performance.now());

  const blobs = useMemo(buildBlobs, []);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      targetRef.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      targetRef.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };

    const tick = (now: number) => {
      currentRef.current.x += (targetRef.current.x - currentRef.current.x) * 0.06;
      currentRef.current.y += (targetRef.current.y - currentRef.current.y) * 0.06;

      const mx = currentRef.current.x;
      const my = currentRef.current.y;
      const t = (now - startRef.current) / 1000;

      for (let i = 0; i < blobs.length; i++) {
        const el = blobRefs.current[i];
        if (!el) continue;
        const b = blobs[i];
        const ax = Math.sin(((t / b.periodX) + b.phase) * TWO_PI) * b.driftR;
        const ay = Math.cos(((t / b.periodY) + b.phase) * TWO_PI) * b.driftR;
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
  }, [blobs]);

  // Mask that confines the grain to roughly where the blob field sits — keeps
  // body text and cards on the right/center crisp and unaffected.
  const grainMask =
    "radial-gradient(ellipse 65% 75% at 25% 45%, black 0%, rgba(0,0,0,0.85) 35%, rgba(0,0,0,0.4) 65%, transparent 88%)";

  return (
    <div
      ref={containerRef}
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-background"
    >
      {blobs.map((b, i) => (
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
            background: `radial-gradient(circle at 50% 50%, hsl(0 0% ${b.light}% / ${b.alpha}), hsl(0 0% ${b.light}% / ${(b.alpha * 0.5).toFixed(2)}) 32%, hsl(0 0% ${b.light}% / ${(b.alpha * 0.2).toFixed(2)}) 58%, hsl(0 0% ${b.light}% / ${(b.alpha * 0.06).toFixed(2)}) 80%, transparent 100%)`,
            filter: `blur(${b.blur}px)`,
            mixBlendMode: "multiply",
          }}
        />
      ))}

      {/* Grainy film texture, masked to the blob area only */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: NOISE_URL,
          backgroundRepeat: "repeat",
          opacity: 0.18,
          mixBlendMode: "multiply",
          WebkitMaskImage: grainMask,
          maskImage: grainMask,
        }}
      />
    </div>
  );
};
