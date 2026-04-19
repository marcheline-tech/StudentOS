import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import { TransitionSeries, springTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadInstrument } from "@remotion/google-fonts/InstrumentSerif";

import { COLORS } from "./theme";
import { Scene1Hook } from "./scenes/Scene1Hook";
import { Scene2Notes } from "./scenes/Scene2Notes";
import { Scene3StudySets } from "./scenes/Scene3StudySets";
import { Scene4Solver } from "./scenes/Scene4Solver";
import { Scene5Calendar } from "./scenes/Scene5Calendar";
import { Scene6Challenges } from "./scenes/Scene6Challenges";
import { Scene7Ecosystem } from "./scenes/Scene7Ecosystem";
import { Scene8Outro } from "./scenes/Scene8Outro";
import { ParallaxDrift } from "./components/ParallaxDrift";

loadInter("normal", { weights: ["400", "500", "600", "700"], subsets: ["latin"] });
loadInstrument("normal", { weights: ["400"], subsets: ["latin"] });

export const FPS = 30;
// 8 scenes, 7 fade overlaps of 28 frames each (smoother, more cinematic crossfades).
// Scene durations bumped to keep per-scene visible time roughly the same after wider overlaps.
// Sum: 88+108+118+113+113+113+113+93 = 859, minus 7*28 = 196 → 663 frames (~22.1s)
const TRANSITION_FRAMES = 28;
type DriftVariant = "tl-br" | "tr-bl" | "bl-tr" | "br-tl" | "l-r" | "r-l" | "in" | "out";
const SCENES: { Comp: React.FC; dur: number; drift: DriftVariant; intensity?: number }[] = [
  { Comp: Scene1Hook, dur: 88, drift: "in", intensity: 0.9 },
  { Comp: Scene2Notes, dur: 108, drift: "tl-br", intensity: 1 },
  { Comp: Scene3StudySets, dur: 118, drift: "r-l", intensity: 1 },
  { Comp: Scene4Solver, dur: 113, drift: "bl-tr", intensity: 1 },
  { Comp: Scene5Calendar, dur: 113, drift: "tr-bl", intensity: 0.9 },
  { Comp: Scene6Challenges, dur: 113, drift: "l-r", intensity: 1 },
  { Comp: Scene7Ecosystem, dur: 113, drift: "br-tl", intensity: 1 },
  { Comp: Scene8Outro, dur: 93, drift: "out", intensity: 1 },
];

export const DURATION = SCENES.reduce((a, s) => a + s.dur, 0) - (SCENES.length - 1) * TRANSITION_FRAMES;

const PersistentBg: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const t = frame / durationInFrames;
  const x = interpolate(t, [0, 1], [30, 70]);
  const y = interpolate(t, [0, 1], [20, 60]);
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(ellipse 80% 60% at ${x}% ${y}%, rgba(201,190,235,0.10), transparent 60%), ${COLORS.bg}`,
      }}
    />
  );
};

const Grain: React.FC = () => (
  <AbsoluteFill
    style={{
      pointerEvents: "none",
      opacity: 0.09,
      mixBlendMode: "overlay",
      backgroundImage:
        "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)' opacity='0.85'/></svg>\")",
    }}
  />
);

// Two-layer vignette: a soft inner falloff + a stronger corner darkening for depth.
const Vignette: React.FC = () => (
  <>
    <AbsoluteFill
      style={{
        pointerEvents: "none",
        background:
          "radial-gradient(ellipse 90% 80% at 50% 50%, transparent 45%, rgba(0,0,0,0.45) 90%, rgba(0,0,0,0.7) 100%)",
      }}
    />
    <AbsoluteFill
      style={{
        pointerEvents: "none",
        background:
          "radial-gradient(ellipse 130% 100% at 50% 55%, transparent 60%, rgba(10,6,20,0.35) 100%)",
        mixBlendMode: "multiply",
      }}
    />
  </>
);

export const MainVideo: React.FC = () => {
  return (
    <AbsoluteFill style={{ background: COLORS.bg, fontFamily: "Inter, sans-serif", color: COLORS.text }}>
      <PersistentBg />
      <TransitionSeries>
        {SCENES.map(({ Comp, dur, drift, intensity }, i) => (
          <React.Fragment key={i}>
            <TransitionSeries.Sequence durationInFrames={dur}>
              <ParallaxDrift variant={drift} intensity={intensity ?? 1}>
                <Comp />
              </ParallaxDrift>
            </TransitionSeries.Sequence>
            {i < SCENES.length - 1 && (
              <TransitionSeries.Transition
                presentation={fade()}
                timing={springTiming({
                  config: { damping: 200, stiffness: 60, mass: 1.2 },
                  durationInFrames: TRANSITION_FRAMES,
                })}
              />
            )}
          </React.Fragment>
        ))}
      </TransitionSeries>
      <Vignette />
      <Grain />
    </AbsoluteFill>
  );
};
