import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, spring, interpolate } from "remotion";
import { COLORS } from "../theme";

// SUMMARY — typing reveal of generated summary
const SUMMARY_TEXT =
  "Cellular respiration converts glucose into ATP through three stages: glycolysis, the Krebs cycle, and the electron transport chain — yielding up to 38 ATP per molecule.";

export const Scene4Summary: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cardIn = spring({ frame, fps, config: { damping: 200 }, durationInFrames: 25 });
  const cardY = interpolate(cardIn, [0, 1], [40, 0]);

  // typewriter
  const charsPerFrame = 1.5;
  const start = 18;
  const visibleChars = Math.max(0, Math.floor((frame - start) * charsPerFrame));
  const visible = SUMMARY_TEXT.slice(0, Math.min(visibleChars, SUMMARY_TEXT.length));

  // caret
  const caretOn = Math.floor(frame / 8) % 2 === 0;

  // Bullets appear after summary done (~frame 70)
  const bullets = [
    "Glycolysis · 2 ATP",
    "Krebs cycle · 2 ATP",
    "Electron transport · 34 ATP",
  ];

  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", padding: "0 140px" }}>
      <div
        style={{
          width: "100%",
          maxWidth: 1320,
          opacity: cardIn,
          transform: `translateY(${cardY}px)`,
          padding: 64,
          borderRadius: 32,
          background: "rgba(255,255,255,0.03)",
          border: `1px solid ${COLORS.border}`,
          boxShadow: "0 60px 120px -40px rgba(0,0,0,0.8)",
          backdropFilter: "none",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 28 }}>
          <div style={{ fontSize: 11, letterSpacing: 4, textTransform: "uppercase", color: COLORS.textMuted, fontWeight: 600 }}>
            Generated summary
          </div>
          <div style={{ flex: 1, height: 1, background: COLORS.border }} />
          <div
            style={{
              fontSize: 11,
              letterSpacing: 3,
              textTransform: "uppercase",
              color: COLORS.accent,
              fontWeight: 600,
              padding: "4px 10px",
              border: `1px solid ${COLORS.accent}`,
              borderRadius: 999,
            }}
          >
            ✦ AI
          </div>
        </div>

        <div
          style={{
            fontFamily: "Instrument Serif, serif",
            fontSize: 56,
            lineHeight: 1.25,
            letterSpacing: -1,
            color: COLORS.text,
            minHeight: 280,
          }}
        >
          {visible}
          <span style={{ opacity: caretOn ? 1 : 0, color: COLORS.accent }}>▍</span>
        </div>

        <div style={{ marginTop: 40, display: "flex", gap: 16, flexWrap: "wrap" }}>
          {bullets.map((b, i) => {
            const appear = spring({
              frame: frame - 72 - i * 8,
              fps,
              config: { damping: 16, stiffness: 120 },
              durationInFrames: 25,
            });
            return (
              <div
                key={i}
                style={{
                  opacity: appear,
                  transform: `translateY(${interpolate(appear, [0, 1], [14, 0])}px)`,
                  padding: "14px 22px",
                  borderRadius: 14,
                  background: COLORS.bgSoft,
                  border: `1px solid ${COLORS.border}`,
                  fontSize: 20,
                  fontWeight: 500,
                  color: COLORS.text,
                }}
              >
                <span style={{ color: COLORS.accent, marginRight: 10 }}>—</span>
                {b}
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
