import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, spring, interpolate } from "remotion";
import { COLORS } from "../theme";

// PARSE — AI scanning bar over text, particles
const TEXT_LINES = [
  { w: 0.85, h: 14, hl: false },
  { w: 0.92, h: 14, hl: true },
  { w: 0.78, h: 14, hl: false },
  { w: 0.88, h: 14, hl: false },
  { w: 0.7, h: 14, hl: true },
  { w: 0.95, h: 14, hl: false },
  { w: 0.82, h: 14, hl: false },
  { w: 0.6, h: 14, hl: true },
  { w: 0.9, h: 14, hl: false },
  { w: 0.75, h: 14, hl: false },
];

export const Scene3Parse: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const docIn = spring({ frame, fps, config: { damping: 200 }, durationInFrames: 25 });
  const docX = interpolate(docIn, [0, 1], [-80, 0]);

  // Scan bar sweep
  const sweep = interpolate(frame, [10, 80], [0, 1], { extrapolateRight: "clamp" });
  const scanY = interpolate(sweep, [0, 1], [0, 540]);

  const labelOp = interpolate(frame, [10, 22], [0, 1], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ flexDirection: "row", alignItems: "center", padding: "0 140px", gap: 80 }}>
      {/* Document */}
      <div
        style={{
          width: 620,
          height: 760,
          borderRadius: 24,
          background: "#F5F2FA",
          color: "#0B0B0C",
          padding: 48,
          opacity: docIn,
          transform: `translateX(${docX}px)`,
          position: "relative",
          overflow: "hidden",
          boxShadow: "0 50px 100px -30px rgba(0,0,0,0.7)",
        }}
      >
        <div style={{ fontSize: 11, letterSpacing: 3, textTransform: "uppercase", color: "#888" }}>Chapter 04</div>
        <div style={{ fontSize: 32, fontWeight: 700, marginTop: 6, letterSpacing: -0.5 }}>Cellular Respiration</div>

        <div style={{ marginTop: 32, display: "flex", flexDirection: "column", gap: 14 }}>
          {TEXT_LINES.map((ln, i) => {
            const seen = scanY > 120 + i * 40;
            return (
              <div
                key={i}
                style={{
                  height: ln.h,
                  width: `${ln.w * 100}%`,
                  background: ln.hl && seen ? COLORS.accent : "#D5D0E0",
                  borderRadius: 4,
                  transition: "none",
                }}
              />
            );
          })}
        </div>

        {/* Scan bar */}
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 120 + scanY,
            height: 80,
            background: "linear-gradient(180deg, transparent, rgba(201,190,235,0.55), transparent)",
            mixBlendMode: "screen",
          }}
        />
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 120 + scanY + 38,
            height: 2,
            background: COLORS.accent,
            boxShadow: `0 0 24px ${COLORS.accent}`,
          }}
        />
      </div>

      {/* Right column — AI label + concept chips appearing as scan progresses */}
      <div style={{ flex: 1, opacity: labelOp }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 28 }}>
          <div
            style={{
              width: 12,
              height: 12,
              borderRadius: 999,
              background: COLORS.accent,
              boxShadow: `0 0 18px ${COLORS.accent}`,
            }}
          />
          <span style={{ fontSize: 14, letterSpacing: 5, textTransform: "uppercase", color: COLORS.textMuted, fontWeight: 600 }}>
            AI · Reading
          </span>
        </div>

        <div style={{ fontSize: 64, fontWeight: 600, letterSpacing: -2, lineHeight: 1.05 }}>
          Extracting<br />key concepts
        </div>

        <div style={{ marginTop: 40, display: "flex", flexWrap: "wrap", gap: 12, maxWidth: 560 }}>
          {["ATP", "Glycolysis", "Krebs cycle", "Mitochondria", "Electron transport", "Oxidation", "NADH"].map((c, i) => {
            const appear = spring({
              frame: frame - 30 - i * 6,
              fps,
              config: { damping: 14, stiffness: 130 },
              durationInFrames: 25,
            });
            return (
              <div
                key={c}
                style={{
                  opacity: appear,
                  transform: `translateY(${interpolate(appear, [0, 1], [16, 0])}px) scale(${interpolate(appear, [0, 1], [0.9, 1])})`,
                  padding: "10px 18px",
                  borderRadius: 999,
                  border: `1px solid ${COLORS.borderStrong}`,
                  background: "rgba(255,255,255,0.04)",
                  fontSize: 18,
                  fontWeight: 500,
                  color: COLORS.text,
                }}
              >
                {c}
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
