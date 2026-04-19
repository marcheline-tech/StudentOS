import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import {
  TransitionSeries,
  linearTiming,
  type TransitionPresentation,
  type TransitionPresentationComponentProps,
} from "@remotion/transitions";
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

// ~2-second dreamy transitions at 60fps. Scenes are lengthened to keep the overall
// pacing roughly the same (~22s) once the long crossfade overlaps are accounted for.
const TRANSITION_FRAMES = 120;
const MAX_BLUR = 24;

type DriftVariant = "tl-br" | "tr-bl" | "bl-tr" | "br-tl" | "l-r" | "r-l" | "in" | "out";
const SCENES: { Comp: React.FC; dur: number; drift: DriftVariant; intensity?: number }[] = [
  { Comp: Scene1Hook, dur: 240, drift: "in", intensity: 0.9 },
  { Comp: Scene2Notes, dur: 280, drift: "tl-br", intensity: 1 },
  { Comp: Scene3StudySets, dur: 300, drift: "r-l", intensity: 1 },
  { Comp: Scene4Solver, dur: 290, drift: "bl-tr", intensity: 1 },
  { Comp: Scene5Calendar, dur: 290, drift: "tr-bl", intensity: 0.9 },
  { Comp: Scene6Challenges, dur: 290, drift: "l-r", intensity: 1 },
  { Comp: Scene7Ecosystem, dur: 290, drift: "br-tl", intensity: 1 },
  { Comp: Scene8Outro, dur: 250, drift: "out", intensity: 1 },
];

export const DURATION = SCENES.reduce((a, s) => a + s.dur, 0) - (SCENES.length - 1) * TRANSITION_FRAMES;

// Custom dreamy blur+fade transition. The outgoing scene defocuses and slightly scales
// up while the incoming scene refocuses from a soft blur — both fade through smoothstep
// easing so the crossover point feels glassy rather than abrupt.
const BlurFadePresentationComponent: React.FC<TransitionPresentationComponentProps<Record<string, never>>> = ({
  children,
  presentationDirection,
  presentationProgress,
}) => {
  const p = presentationProgress;
  const isExiting = presentationDirection === "exiting";

  // Smoothstep easing on opacity for a soft glassy crossfade
  const eased = p * p * (3 - 2 * p);
  const opacity = isExiting ? 1 - eased : eased;

  // Square-root blur curve: ramps up quickly and lingers near the peak for that
  // "out of focus" feel before snapping back into clarity.
  const blurT = isExiting ? p : 1 - p;
  const softBlur = Math.sqrt(Math.max(0, Math.min(1, blurT))) * MAX_BLUR;

  // Gentle focus-pull scale drift
  const scale = isExiting ? 1 + p * 0.06 : 1 + (1 - p) * 0.06;

  return (
    <AbsoluteFill
      style={{
        opacity,
        filter: `blur(${softBlur}px)`,
        transform: `scale(${scale})`,
        transformOrigin: "center center",
        willChange: "opacity, filter, transform",
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

const blurFade = (): TransitionPresentation<Record<string, never>> => ({
  component: BlurFadePresentationComponent,
  props: {},
});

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

const ProgressBar: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const progress = Math.min(1, Math.max(0, frame / Math.max(1, durationInFrames - 1)));
  const pct = progress * 100;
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
        <div
          style={{
            position: "absolute",
            inset: 0,
            width: `${pct}%`,
            background: `linear-gradient(90deg, ${COLORS.accent} 0%, #FFFFFF 100%)`,
            boxShadow: `0 0 12px ${COLORS.accent}88, 0 0 24px ${COLORS.accent}44`,
          }}
        />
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
