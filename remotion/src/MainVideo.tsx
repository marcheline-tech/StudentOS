// Hero video — Cinematic Minimal
// Direction: monochrome canvas, lavender accent, Instrument Serif + Inter.
// Story arc (Problem → StudentOS → Features → Result):
//   1. Hook       — chaos / "Studying shouldn't feel like this."
//   2. Brand      — wordmark resolves out of blur, "Your study OS."
//   3. Workspace  — Notes summary + study set chips materialize
//   4. Plan/Solver— weekly plan auto-fills + a math problem solves itself
//   5. Features   — 3×2 grid of all 6 product features
//   6. Outro      — A+ result, streak, then logo + "Study smarter. Real results."
//
// ~26s @ 60fps with ~1s blur-fade transitions between each scene.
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
import { Scene2Brand } from "./scenes/Scene2Brand";
import { Scene3Workspace } from "./scenes/Scene3Workspace";
import { Scene4PlanSolver } from "./scenes/Scene4PlanSolver";
import { Scene6Features } from "./scenes/Scene6Features";
import { Scene5Outro } from "./scenes/Scene5Outro";
import { ParallaxDrift } from "./components/ParallaxDrift";

loadInter("normal", { weights: ["400", "500", "600", "700"], subsets: ["latin"] });
loadInstrument("normal", { weights: ["400"], subsets: ["latin"] });

export const FPS = 60;

// ~1-second crossfade. Six scenes × 5 transitions of 60f each.
const TRANSITION_FRAMES = 60;
const MAX_BLUR = 18;

type DriftVariant = "tl-br" | "tr-bl" | "bl-tr" | "br-tl" | "l-r" | "r-l" | "in" | "out";
const SCENES: { Comp: React.FC; dur: number; drift: DriftVariant; intensity?: number }[] = [
  { Comp: Scene1Hook,      dur: 270, drift: "in",    intensity: 0.7 }, // ~4.5s
  { Comp: Scene2Brand,     dur: 240, drift: "out",   intensity: 0.6 }, // ~4.0s
  { Comp: Scene3Workspace, dur: 300, drift: "tl-br", intensity: 0.6 }, // ~5.0s
  { Comp: Scene4PlanSolver, dur: 290, drift: "r-l",  intensity: 0.5 }, // ~4.8s
  { Comp: Scene6Features,  dur: 360, drift: "bl-tr", intensity: 0.5 }, // ~6.0s — all features
  { Comp: Scene5Outro,     dur: 320, drift: "in",    intensity: 0.7 }, // ~5.3s
];
// Total raw: 1780f. Minus 5 transitions × 60f overlap = 1480f ≈ 24.7s.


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

  const eased = p * p * (3 - 2 * p);
  const opacity = isExiting ? 1 - eased : eased;

  const blurT = isExiting ? p : 1 - p;
  const softBlur = Math.sqrt(Math.max(0, Math.min(1, blurT))) * MAX_BLUR;

  const scale = isExiting ? 1 + p * 0.04 : 1 + (1 - p) * 0.04;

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

// Persistent gradient that drifts across the whole video so nothing feels static.
const PersistentBg: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const t = frame / durationInFrames;
  const x = interpolate(t, [0, 1], [30, 70]);
  const y = interpolate(t, [0, 1], [25, 55]);
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(ellipse 70% 55% at ${x}% ${y}%, rgba(201,190,235,0.12), transparent 60%), ${COLORS.bg}`,
      }}
    />
  );
};

const Grain: React.FC = () => (
  <AbsoluteFill
    style={{
      pointerEvents: "none",
      opacity: 0.05,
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
