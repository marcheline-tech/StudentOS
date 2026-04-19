import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import { TransitionSeries, springTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { wipe } from "@remotion/transitions/wipe";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadInstrument } from "@remotion/google-fonts/InstrumentSerif";

import { COLORS } from "./theme";
import { Scene1Hook } from "./scenes/Scene1Hook";
import { Scene2Upload } from "./scenes/Scene2Upload";
import { Scene3Parse } from "./scenes/Scene3Parse";
import { Scene4Summary } from "./scenes/Scene4Summary";
import { Scene5Flashcards } from "./scenes/Scene5Flashcards";
import { Scene6Outro } from "./scenes/Scene6Outro";

loadInter("normal", { weights: ["400", "500", "600", "700"], subsets: ["latin"] });
loadInstrument("normal", { weights: ["400"], subsets: ["latin"] });

export const FPS = 30;
// Scenes: 60 + 90 + 90 + 105 + 105 + 75 = 525, minus 5 transitions × 15 overlap = 450
export const DURATION = 450;

const SCENES = [
  { Comp: Scene1Hook, dur: 60 },
  { Comp: Scene2Upload, dur: 90 },
  { Comp: Scene3Parse, dur: 90 },
  { Comp: Scene4Summary, dur: 105 },
  { Comp: Scene5Flashcards, dur: 105 },
  { Comp: Scene6Outro, dur: 75 },
] as const;

const PersistentBg: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const t = frame / durationInFrames;
  // Slow drifting radial — almost imperceptible warmth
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

export const MainVideo: React.FC = () => {
  return (
    <AbsoluteFill style={{ background: COLORS.bg, fontFamily: "Inter, sans-serif", color: COLORS.text }}>
      <PersistentBg />
      <TransitionSeries>
        {SCENES.map(({ Comp, dur }, i) => (
          <React.Fragment key={i}>
            <TransitionSeries.Sequence durationInFrames={dur}>
              <Comp />
            </TransitionSeries.Sequence>
            {i < SCENES.length - 1 && (
              <TransitionSeries.Transition
                presentation={i % 2 === 0 ? wipe({ direction: "from-right" }) : fade()}
                timing={springTiming({ config: { damping: 200 }, durationInFrames: 15 })}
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
