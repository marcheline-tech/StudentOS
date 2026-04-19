import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, spring, interpolate } from "remotion";
import { COLORS } from "../theme";

// OUTRO — sleek wordmark + CTA
export const Scene8Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const S = fps / 30;

  const a = spring({ frame, fps, config: { damping: 200 }, durationInFrames: 35 * S });
  const b = spring({ frame: frame - 14 * S, fps, config: { damping: 200 }, durationInFrames: 35 * S });
  const c = spring({ frame: frame - 26 * S, fps, config: { damping: 200 }, durationInFrames: 35 * S });

  const dot = (Math.sin(frame / (6 * S)) + 1) / 2;

  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", padding: "0 100px" }}>
      <div style={{ opacity: a, transform: `translateY(${interpolate(a, [0, 1], [16, 0])}px)`, display: "flex", alignItems: "center", gap: 14, marginBottom: 30 }}>
        <div style={{ width: 10, height: 10, borderRadius: 5, background: COLORS.accent, opacity: 0.4 + dot * 0.6 }} />
        <span style={{ fontSize: 16, letterSpacing: 6, textTransform: "uppercase", color: COLORS.textMuted }}>StudentOS</span>
      </div>

      <div
        style={{
          opacity: b,
          transform: `translateY(${interpolate(b, [0, 1], [30, 0])}px)`,
          fontSize: 140,
          fontWeight: 600,
          letterSpacing: -5,
          lineHeight: 1,
          textAlign: "center",
        }}
      >
        Study smarter.
        <br />
        <span style={{ fontFamily: "Instrument Serif, serif", fontStyle: "italic", color: COLORS.accent }}>Live better.</span>
      </div>

      <div style={{ opacity: c, transform: `translateY(${interpolate(c, [0, 1], [16, 0])}px)`, marginTop: 50, fontSize: 22, color: COLORS.textMuted }}>
        student-os.net
      </div>
    </AbsoluteFill>
  );
};
