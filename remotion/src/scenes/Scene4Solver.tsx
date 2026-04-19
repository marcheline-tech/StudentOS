import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, spring, interpolate } from "remotion";
import { COLORS } from "../theme";

// SOLVER — paste a problem, get a step-by-step worked solution
export const Scene4Solver: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const S = fps / 30;

  const labelOp = interpolate(frame, [0, 12 * S], [0, 1], { extrapolateRight: "clamp" });

  const promptIn = spring({ frame: frame - 6 * S, fps, config: { damping: 200 }, durationInFrames: 25 * S });
  const promptY = interpolate(promptIn, [0, 1], [30, 0]);

  const steps = [
    "Multiply both sides by (x + 2):",
    "3x = 2(x + 2)",
    "Distribute: 3x = 2x + 4",
    "Subtract 2x from both sides: x = 4",
  ];

  return (
    <AbsoluteFill style={{ padding: "100px 140px" }}>
      <div style={{ opacity: labelOp, marginBottom: 24 }}>
        <span style={{ fontSize: 14, letterSpacing: 5, textTransform: "uppercase", color: COLORS.textMuted, fontWeight: 500 }}>
          03 · Solver
        </span>
      </div>

      <div style={{ fontSize: 72, fontWeight: 600, letterSpacing: -2, lineHeight: 1.05, opacity: labelOp, marginBottom: 8 }}>
        Stuck? Snap a photo.
      </div>
      <div style={{ fontSize: 26, color: COLORS.textMuted, opacity: labelOp, marginBottom: 40 }}>
        Get the answer <span style={{ fontFamily: "Instrument Serif, serif", fontStyle: "italic", color: COLORS.accent }}>and the steps</span>.
      </div>

      <div
        style={{
          transform: `translateY(${promptY}px)`,
          opacity: promptIn,
          background: COLORS.bgSoft,
          border: `1px solid ${COLORS.border}`,
          borderRadius: 16,
          padding: "20px 24px",
          marginBottom: 28,
          fontFamily: "Instrument Serif, serif",
          fontSize: 36,
          fontStyle: "italic",
          color: COLORS.text,
        }}
      >
        Solve: 3x ÷ (x + 2) = 2
      </div>

      <div
        style={{
          background: COLORS.card,
          border: `1px solid ${COLORS.border}`,
          borderRadius: 20,
          padding: 32,
        }}
      >
        {steps.map((s, i) => {
          const stepIn = spring({ frame: frame - (35 + i * 14) * S, fps, config: { damping: 200 }, durationInFrames: 22 * S });
          const sy = interpolate(stepIn, [0, 1], [16, 0]);
          return (
            <div
              key={i}
              style={{
                opacity: stepIn,
                transform: `translateY(${sy}px)`,
                display: "flex",
                gap: 18,
                alignItems: "flex-start",
                marginBottom: i === steps.length - 1 ? 0 : 18,
              }}
            >
              <div
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  border: `1px solid ${COLORS.borderStrong}`,
                  fontSize: 13,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: COLORS.textMuted,
                  flexShrink: 0,
                  marginTop: 2,
                }}
              >
                {i + 1}
              </div>
              <div style={{ fontSize: 22, color: i === steps.length - 1 ? COLORS.accent : COLORS.text, fontWeight: i === steps.length - 1 ? 600 : 400 }}>
                {s}
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
