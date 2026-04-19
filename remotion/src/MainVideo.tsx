import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import { TransitionSeries, springTiming, linearTiming, type TransitionPresentation, type TransitionPresentationComponentProps } from "@remotion/transitions";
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

export const FPS = 60;
// 8 scenes connected by blur+fade transitions. Each transition is ~1.33s so each
// feature gets a clear "settle" before the next one defocuses in.
const TRANSITION_FRAMES = 80;
type DriftVariant = "tl-br" | "tr-bl" | "bl-tr" | "br-tl" | "l-r" | "r-l" | "in" | "out";
// Scene durations bumped by ~24 frames each (vs the previous fade-only version) to
// absorb the longer transition overlap and preserve overall ~22s pacing.
const SCENES: { Comp: React.FC; dur: number; drift: DriftVariant; intensity?: number }[] = [
  { Comp: Scene1Hook, dur: 196, drift: "in", intensity: 0.9 },
  { Comp: Scene2Notes, dur: 240, drift: "tl-br", intensity: 1 },
  { Comp: Scene3StudySets, dur: 260, drift: "r-l", intensity: 1 },
  { Comp: Scene4Solver, dur: 250, drift: "bl-tr", intensity: 1 },
  { Comp: Scene5Calendar, dur: 250, drift: "tr-bl", intensity: 0.9 },
  { Comp: Scene6Challenges, dur: 250, drift: "l-r", intensity: 1 },
  { Comp: Scene7Ecosystem, dur: 250, drift: "br-tl", intensity: 1 },
  { Comp: Scene8Outro, dur: 206, drift: "out", intensity: 1 },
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
      opacity: 0.06,
      mixBlendMode: "overlay",
      backgroundImage:
        "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)' opacity='0.7'/></svg>\")",
    }}
  />
);

const Vignette: React.FC = () => (
  <AbsoluteFill
    style={{
      pointerEvents: "none",
      background: "radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.55) 100%)",
    }}
  />
);

// Loop-back tail: an empty scene that just shows the persistent background. The outro
// crossfades INTO this so the very last frame of the video matches the very first frame
// (which is also just background — Scene1Hook's text hasn't started sliding in yet).
// When the browser <video loop> restarts at frame 0, there is no visible seam.
const LoopTail: React.FC = () => <AbsoluteFill />;

// Sleek progress bar pinned to the bottom of the frame. Width is driven directly by
// the current frame so it fills linearly across the entire loop.
const ProgressBar: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const progress = Math.min(1, Math.max(0, frame / Math.max(1, durationInFrames - 1)));
  const pct = progress * 100;
  // Fade the bar in over the first ~14 frames so it doesn't pop on loop restart.
  const introOpacity = interpolate(frame, [0, 14], [0, 1], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ pointerEvents: "none", justifyContent: "flex-end" }}>
      <div
        style={{
          position: "relative",
          width: "100%",
          height: 3,
          background: "rgba(255,255,255,0.08)",
          opacity: introOpacity,
        }}
      >
        {/* Filled portion */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            width: `${pct}%`,
            background: `linear-gradient(90deg, ${COLORS.accent} 0%, #FFFFFF 100%)`,
            boxShadow: `0 0 12px ${COLORS.accent}88, 0 0 24px ${COLORS.accent}44`,
          }}
        />
        {/* Leading-edge highlight dot */}
        <div
          style={{
            position: "absolute",
            top: "50%",
            left: `${pct}%`,
            width: 8,
            height: 8,
            borderRadius: "50%",
            background: "#FFFFFF",
            transform: "translate(-50%, -50%)",
            boxShadow: `0 0 10px ${COLORS.accent}, 0 0 20px ${COLORS.accent}aa`,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};

// Custom blur+fade transition: outgoing scene defocuses and fades out, incoming
// scene focuses and fades in. Eases the visual jump between feature scenes.
const BlurFadePresentation: React.FC<TransitionPresentationComponentProps<Record<string, unknown>>> = ({
  children,
  presentationDirection,
  presentationProgress,
}) => {
  const p = presentationProgress; // 0 -> 1 across the transition
  const isExiting = presentationDirection === "exiting";
  // Outgoing: blur/fade out as p goes 0->1. Incoming: blur/fade in as p goes 0->1.
  const opacity = isExiting ? 1 - p : p;
  const blurPx = isExiting ? p * 14 : (1 - p) * 14;
  const scale = isExiting ? 1 + p * 0.04 : 1 + (1 - p) * 0.04;
  return (
    <AbsoluteFill
      style={{
        opacity,
        filter: `blur(${blurPx.toFixed(2)}px)`,
        transform: `scale(${scale.toFixed(4)})`,
        transformOrigin: "center center",
        willChange: "opacity, filter, transform",
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

const blurFade = (): TransitionPresentation<Record<string, unknown>> => ({
  component: BlurFadePresentation,
  props: {},
});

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
                presentation={blurFade()}
                timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })}
              />
            )}
          </React.Fragment>
        ))}
      </TransitionSeries>
      <Vignette />
      <Grain />
      <ProgressBar />
    </AbsoluteFill>
  );
};
