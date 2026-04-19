import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, spring, interpolate } from "remotion";
import { COLORS } from "../theme";

// ECOSYSTEM — feature grid that ties everything together
export const Scene7Ecosystem: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const S = fps / 30;
  const labelOp = interpolate(frame, [0, 12 * S], [0, 1], { extrapolateRight: "clamp" });

  const items = [
    { t: "Notes", s: "Drop in anything." },
    { t: "Study Sets", s: "Flashcards & MCQs." },
    { t: "Solver", s: "Step-by-step." },
    { t: "Calendar", s: "Plan your week." },
    { t: "Tasks", s: "Stay on top." },
    { t: "Progress", s: "Build streaks." },
    { t: "Weak Spots", s: "Drill what hurts." },
    { t: "Predicted Exam", s: "Practice smart." },
  ];

  return (
    <AbsoluteFill style={{ padding: "100px 140px" }}>
      <div style={{ opacity: labelOp, marginBottom: 24 }}>
        <span style={{ fontSize: 14, letterSpacing: 5, textTransform: "uppercase", color: COLORS.textMuted, fontWeight: 500 }}>
          Everything you need
        </span>
      </div>
      <div style={{ fontSize: 72, fontWeight: 600, letterSpacing: -2, lineHeight: 1.05, opacity: labelOp, marginBottom: 8 }}>
        One app. <span style={{ fontFamily: "Instrument Serif, serif", fontStyle: "italic", color: COLORS.accent }}>Every part</span> of school.
      </div>
      <div style={{ fontSize: 24, color: COLORS.textMuted, opacity: labelOp, marginBottom: 50 }}>
        Built for students who want to study smarter — not longer.
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 18 }}>
        {items.map((it, i) => {
          const inSpring = spring({ frame: frame - (10 + i * 4) * S, fps, config: { damping: 220 }, durationInFrames: 25 * S });
          const y = interpolate(inSpring, [0, 1], [22, 0]);
          return (
            <div
              key={i}
              style={{
                opacity: inSpring,
                transform: `translateY(${y}px)`,
                background: COLORS.card,
                border: `1px solid ${COLORS.border}`,
                borderRadius: 18,
                padding: 22,
                minHeight: 130,
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              <div
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  background: i % 3 === 0 ? COLORS.accent : i % 3 === 1 ? COLORS.mint : COLORS.peach,
                }}
              />
              <div>
                <div style={{ fontSize: 22, fontWeight: 600, marginBottom: 4 }}>{it.t}</div>
                <div style={{ fontSize: 14, color: COLORS.textMuted }}>{it.s}</div>
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
