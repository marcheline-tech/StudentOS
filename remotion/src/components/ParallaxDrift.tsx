import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate } from "remotion";

/**
 * Subtle camera-like parallax drift wrapper.
 * Slowly pans + scales the wrapped scene content over its duration so nothing ever feels static.
 * Variants give each scene a slightly different drift direction for variety.
 */
type Variant = "tl-br" | "tr-bl" | "bl-tr" | "br-tl" | "l-r" | "r-l" | "in" | "out";

const PRESETS: Record<Variant, { x: [number, number]; y: [number, number]; s: [number, number] }> = {
  "tl-br": { x: [-14, 14], y: [-10, 10], s: [1.04, 1.08] },
  "tr-bl": { x: [14, -14], y: [-10, 10], s: [1.04, 1.08] },
  "bl-tr": { x: [-14, 14], y: [10, -10], s: [1.04, 1.08] },
  "br-tl": { x: [14, -14], y: [10, -10], s: [1.04, 1.08] },
  "l-r": { x: [-18, 18], y: [0, 0], s: [1.05, 1.05] },
  "r-l": { x: [18, -18], y: [0, 0], s: [1.05, 1.05] },
  in: { x: [0, 0], y: [0, 0], s: [1.0, 1.08] },
  out: { x: [0, 0], y: [0, 0], s: [1.08, 1.0] },
};

export const ParallaxDrift: React.FC<{
  children: React.ReactNode;
  variant?: Variant;
  /** Multiplier to dial the effect up/down. Default 1. */
  intensity?: number;
}> = ({ children, variant = "tl-br", intensity = 1 }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const p = PRESETS[variant];

  // Smooth ease-in-out so the drift feels like a slow camera, not a linear slide
  const tLin = Math.min(1, Math.max(0, frame / Math.max(1, durationInFrames - 1)));
  const t = tLin * tLin * (3 - 2 * tLin); // smoothstep

  const x = interpolate(t, [0, 1], [p.x[0] * intensity, p.x[1] * intensity]);
  const y = interpolate(t, [0, 1], [p.y[0] * intensity, p.y[1] * intensity]);
  const s = interpolate(t, [0, 1], [
    1 + (p.s[0] - 1) * intensity,
    1 + (p.s[1] - 1) * intensity,
  ]);

  return (
    <AbsoluteFill
      style={{
        transform: `translate3d(${x}px, ${y}px, 0) scale(${s})`,
        transformOrigin: "50% 50%",
        willChange: "transform",
      }}
    >
      {children}
    </AbsoluteFill>
  );
};
