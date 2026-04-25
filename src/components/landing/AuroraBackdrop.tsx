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

  // Layer 1 — anchored core cluster, mid-gray, low movement.
  // Spread across the whole canvas instead of hugging the upper-left.
  const coreCount = 8;
  for (let i = 0; i < coreCount; i++) {
    blobs.push({
      x: 8 + rand() * 84,        // 8% – 92%
      y: 10 + rand() * 75,       // 10% – 85%
      size: 26 + rand() * 22,    // 26 – 48 vmax
      alpha: 0.42 + rand() * 0.20, // 0.42 – 0.62
      light: 8 + rand() * 10,    // L 8 – 18 (deep gray / near-black)
      depth: 8 + rand() * 10,
      blur: 14 + rand() * 10,
      driftR: 22 + rand() * 18,
      periodX: 16 + rand() * 14,
      periodY: 16 + rand() * 14,
      phase: rand(),
    });
  }

  // Layer 2 — mid-cloud silver puffs scattered everywhere
  const midCount = 14;
  for (let i = 0; i < midCount; i++) {
    blobs.push({
      x: 2 + rand() * 96,        // 2% – 98%
      y: 4 + rand() * 92,        // 4% – 96%
      size: 18 + rand() * 22,    // 18 – 40 vmax
      alpha: 0.24 + rand() * 0.16, // 0.24 – 0.40
      light: 22 + rand() * 16,   // L 22 – 38 (dark gray)
      depth: 18 + rand() * 14,
      blur: 18 + rand() * 14,
      driftR: 32 + rand() * 22,
      periodX: 12 + rand() * 14,
      periodY: 12 + rand() * 14,
      phase: rand(),
    });
  }

  // Layer 3 — wispy satellites that drift across the canvas
  const wispCount = 14;
  for (let i = 0; i < wispCount; i++) {
    blobs.push({
      x: 2 + rand() * 96,        // 2% – 98%
      y: 2 + rand() * 96,        // 2% – 98%
      size: 12 + rand() * 18,    // 12 – 30 vmax
      alpha: 0.14 + rand() * 0.12, // 0.14 – 0.26
      light: 32 + rand() * 22,   // L 32 – 54 (mid gray)
      depth: 28 + rand() * 22,
      blur: 22 + rand() * 16,
      driftR: 44 + rand() * 26,
      periodX: 9 + rand() * 12,
      periodY: 9 + rand() * 12,
      phase: rand(),
    });
  }

  // Layer 4 — 4 prominent "feature" blobs anchored to the four quadrants.
  // Slower, larger, and the most cursor-reactive — these are the ones the
  // viewer should notice tracking their cursor.
  const anchors: Array<{ x: number; y: number }> = [
    { x: 18, y: 22 },  // top-left
    { x: 82, y: 24 },  // top-right
    { x: 22, y: 78 },  // bottom-left
    { x: 80, y: 76 },  // bottom-right
  ];
  for (const a of anchors) {
    blobs.push({
      x: a.x,
      y: a.y,
      size: 38 + rand() * 14,    // 38 – 52 vmax
      alpha: 0.36 + rand() * 0.14, // 0.36 – 0.50
      light: 12 + rand() * 14,   // L 12 – 26 (deep)
      depth: 38 + rand() * 14,   // strongest parallax
      blur: 18 + rand() * 8,
      driftR: 36 + rand() * 18,
      periodX: 22 + rand() * 10,
      periodY: 22 + rand() * 10,
      phase: rand(),
    });
  }

  return blobs;
}


// Inline SVG noise — turbulence + alpha tweak. Encoded as a data URL so the
// browser can tile it without a network request. Kept very light; we mask it
// to the blob area so body copy is unaffected.
const NOISE_SVG = `<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'>
  <filter id='n'>
    <feTurbulence type='fractalNoise' baseFrequency='1.0' numOctaves='2' stitchTiles='stitch'/>
    <feColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.65 0'/>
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
    const finePointer = window.matchMedia("(pointer: fine)").matches;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!finePointer || reduceMotion) return;

    const onMove = (e: MouseEvent) => {
      targetRef.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      targetRef.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };

    const tick = (now: number) => {
      // Faster easing toward the cursor target so motion feels reactive.
      currentRef.current.x += (targetRef.current.x - currentRef.current.x) * 0.12;
      currentRef.current.y += (targetRef.current.y - currentRef.current.y) * 0.12;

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

    window.addEventListener("mousemove", onMove, { passive: true });
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("mousemove", onMove);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [blobs]);

  // Subtle vignette so the grain feels filmic at the edges but doesn't punch
  // through body copy. Covers the full canvas now that blobs span the page.
  const grainMask =
    "radial-gradient(ellipse 90% 95% at 50% 50%, black 0%, rgba(0,0,0,0.92) 55%, rgba(0,0,0,0.7) 80%, rgba(0,0,0,0.4) 95%, transparent 100%)";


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

      {/* Grainy film texture across the whole canvas */}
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

