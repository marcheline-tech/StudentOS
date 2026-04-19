import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, spring, interpolate } from "remotion";
import { COLORS } from "../theme";

// OUTRO — wordmark assembles, tagline below
export const Scene8Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const dotIn = spring({ frame, fps, config: { damping: 12, stiffness: 140 }, durationInFrames: 30 });
  const dotScale = interpolate(dotIn, [0, 1], [0, 1]);

  const wordmark = spring({ frame: frame - 14, fps, config: { damping: 200 }, durationInFrames: 30 });
  const wmY = interpolate(wordmark, [0, 1], [30, 0]);

  const tagline = spring({ frame: frame - 30, fps, config: { damping: 200 }, durationInFrames: 30 });

  // breathing accent
  const breathe = Math.sin((frame / fps) * Math.PI * 1.2) * 0.05 + 1;

  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div
        style={{
          width: 80,
          height: 80,
          borderRadius: 20,
          background: COLORS.accent,
          transform: `scale(${dotScale * breathe})`,
          boxShadow: `0 0 80px ${COLORS.accent}, 0 0 160px rgba(201,190,235,0.4)`,
          marginBottom: 48,
        }}
      />
      <div
        style={{
          opacity: wordmark,
          transform: `translateY(${wmY}px)`,
          fontSize: 140,
          fontWeight: 600,
          letterSpacing: -5,
          lineHeight: 1,
        }}
      >
        StudentOS
      </div>
      <div
        style={{
          opacity: tagline,
          marginTop: 28,
          fontFamily: "Instrument Serif, serif",
          fontStyle: "italic",
          fontSize: 40,
          color: COLORS.textMuted,
          letterSpacing: -0.5,
          textAlign: "center",
        }}
      >
        Study smarter. Stress less.
      </div>
    </AbsoluteFill>
  );
};
