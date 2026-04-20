// Scene 2 — BRAND RESOLVE
// The chaos resolves: the StudentOS wordmark refocuses out of blur with a
// thin underline tracing in. Sets the calm, confident tone of the rest of
// the piece. One sentence below: "Your study OS."

import React from "react";
import { AbsoluteFill, useCurrentFrame, interpolate, spring, useVideoConfig } from "remotion";
import { COLORS } from "../theme";

export const Scene2Brand: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Wordmark: blur-to-sharp + slow scale, like a focus pull
  const blurT = interpolate(frame, [0, 36], [1, 0], { extrapolateRight: "clamp" });
  const blur = blurT * 24;
  const opacity = interpolate(frame, [0, 28], [0, 1], { extrapolateRight: "clamp" });
  const scale = interpolate(frame, [0, 90], [1.06, 1.0]);

  // Underline trace
  const lineT = spring({ frame: frame - 30, fps, config: { damping: 28, stiffness: 80 } });
  const lineW = interpolate(lineT, [0, 1], [0, 520]);

  // Tagline rises after the wordmark settles
  const tagS = spring({ frame: frame - 60, fps, config: { damping: 22, stiffness: 110 } });
  const tagY = interpolate(tagS, [0, 1], [24, 0]);
  const tagO = interpolate(tagS, [0, 1], [0, 1]);

  // Subtle accent dot drifting near the wordmark
  const dotX = Math.sin(frame / 40) * 14;
  const dotY = Math.cos(frame / 50) * 10;

  return (
    <AbsoluteFill style={{ background: COLORS.bg, alignItems: "center", justifyContent: "center" }}>
      {/* Soft ambient glow behind the wordmark */}
      <div
        style={{
          position: "absolute",
          width: 900,
          height: 900,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${COLORS.accent}33, transparent 60%)`,
          filter: "blur(40px)",
          opacity: 0.55,
        }}
      />

      <div style={{ position: "relative", textAlign: "center" }}>
        <div
          style={{
            fontFamily: "Inter, sans-serif",
            fontWeight: 600,
            fontSize: 168,
            letterSpacing: -4,
            color: COLORS.text,
            filter: `blur(${blur}px)`,
            opacity,
            transform: `scale(${scale})`,
            lineHeight: 1,
          }}
        >
          StudentOS
        </div>

        {/* Underline trace */}
        <div
          style={{
            margin: "26px auto 0",
            width: lineW,
            height: 2,
            background: `linear-gradient(90deg, transparent, ${COLORS.accent}, transparent)`,
            boxShadow: `0 0 16px ${COLORS.accent}aa`,
          }}
        />

        {/* Tagline */}
        <div
          style={{
            marginTop: 30,
            fontFamily: "'Instrument Serif', serif",
            fontStyle: "italic",
            fontSize: 56,
            color: COLORS.textMuted,
            transform: `translateY(${tagY}px)`,
            opacity: tagO,
            letterSpacing: -0.5,
          }}
        >
          Your study OS.
        </div>

        {/* Drifting accent dot */}
        <div
          style={{
            position: "absolute",
            top: -40,
            right: -60,
            width: 10,
            height: 10,
            borderRadius: "50%",
            background: COLORS.accent,
            transform: `translate(${dotX}px, ${dotY}px)`,
            boxShadow: `0 0 24px ${COLORS.accent}`,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
