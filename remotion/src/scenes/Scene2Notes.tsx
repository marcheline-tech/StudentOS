import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, spring, interpolate } from "remotion";
import { COLORS } from "../theme";

// NOTES — uploading a PDF, file appears in the sidebar
export const Scene2Notes: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const S = fps / 30;

  const labelOp = interpolate(frame, [0, 12 * S], [0, 1], { extrapolateRight: "clamp" });
  const cardSpring = spring({ frame: frame - 6 * S, fps, config: { damping: 200 }, durationInFrames: 35 * S });
  const cardY = interpolate(cardSpring, [0, 1], [40, 0]);

  // Drop indicator pulse
  const pulse = (Math.sin(frame / (8 * S)) + 1) / 2;

  // File row appears
  const fileSpring = spring({ frame: frame - 36 * S, fps, config: { damping: 220 }, durationInFrames: 30 * S });
  const fileY = interpolate(fileSpring, [0, 1], [20, 0]);

  // Progress bar
  const progress = interpolate(frame, [40 * S, 70 * S], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ padding: "100px 140px", justifyContent: "center" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 16, opacity: labelOp, marginBottom: 32 }}>
        <span style={{ fontSize: 14, letterSpacing: 5, textTransform: "uppercase", color: COLORS.textMuted, fontWeight: 500 }}>
          01 · Notes
        </span>
      </div>

      <div style={{ fontSize: 72, fontWeight: 600, letterSpacing: -2, lineHeight: 1.05, marginBottom: 56, opacity: labelOp }}>
        Drop in <span style={{ fontFamily: "Instrument Serif, serif", fontStyle: "italic", color: COLORS.accent }}>anything</span>.
        <br />
        <span style={{ color: COLORS.textMuted }}>PDFs, slides, voice memos, links.</span>
      </div>

      <div
        style={{
          transform: `translateY(${cardY}px)`,
          opacity: cardSpring,
          background: COLORS.card,
          border: `1px solid ${COLORS.border}`,
          borderRadius: 24,
          padding: 32,
          display: "flex",
          gap: 24,
          alignItems: "center",
        }}
      >
        <div
          style={{
            width: 96,
            height: 120,
            borderRadius: 12,
            border: `2px dashed ${COLORS.accent}`,
            opacity: 0.5 + pulse * 0.5,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 36,
            color: COLORS.accent,
          }}
        >
          ↓
        </div>
        <div style={{ flex: 1, transform: `translateY(${fileY}px)`, opacity: fileSpring }}>
          <div style={{ fontSize: 22, fontWeight: 600, marginBottom: 8 }}>Photosynthesis_Lecture.pdf</div>
          <div style={{ fontSize: 15, color: COLORS.textMuted, marginBottom: 14 }}>2.4 MB · Biology · just now</div>
          <div style={{ height: 4, borderRadius: 4, background: "rgba(255,255,255,0.08)", overflow: "hidden" }}>
            <div style={{ height: "100%", width: `${progress * 100}%`, background: COLORS.accent }} />
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
