import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, spring, interpolate } from "remotion";
import { COLORS } from "../theme";

// UPLOAD — file card flies in, dropzone reacts
export const Scene2Upload: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const dropOp = interpolate(frame, [0, 15], [0, 1], { extrapolateRight: "clamp" });
  const dropScale = spring({ frame, fps, config: { damping: 18, stiffness: 120 }, durationInFrames: 30 });

  const cardEntry = spring({ frame: frame - 18, fps, config: { damping: 14, stiffness: 90 }, durationInFrames: 35 });
  const cardX = interpolate(cardEntry, [0, 1], [600, 0]);
  const cardRot = interpolate(cardEntry, [0, 1], [-12, -4]);

  // dropzone "pulse" when card lands
  const pulse = spring({ frame: frame - 50, fps, config: { damping: 12, stiffness: 140 }, durationInFrames: 25 });
  const pulseScale = interpolate(pulse, [0, 1], [1, 1.05]);
  const dashShift = (frame * 0.6) % 16;

  const labelOp = interpolate(frame, [55, 70], [0, 1], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <div
        style={{
          width: 760,
          height: 460,
          borderRadius: 32,
          border: `2px dashed ${COLORS.borderStrong}`,
          background: "rgba(255,255,255,0.02)",
          opacity: dropOp,
          transform: `scale(${dropScale * pulseScale})`,
          backgroundImage: `repeating-linear-gradient(45deg, transparent 0 ${dashShift}px, rgba(201,190,235,0.04) ${dashShift}px ${dashShift + 8}px)`,
          position: "relative",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div style={{ position: "absolute", top: 28, left: 32, fontSize: 14, letterSpacing: 4, textTransform: "uppercase", color: COLORS.textDim }}>
          Drop zone
        </div>

        {/* The flying file card */}
        <div
          style={{
            position: "absolute",
            transform: `translateX(${cardX}px) rotate(${cardRot}deg)`,
            opacity: cardEntry,
            width: 320,
            height: 400,
            borderRadius: 20,
            background: "linear-gradient(160deg, #FAFAFA, #E9E6F2)",
            color: "#0B0B0C",
            padding: 28,
            boxShadow: "0 40px 80px -20px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.06)",
          }}
        >
          <div style={{ fontSize: 12, letterSpacing: 3, textTransform: "uppercase", color: "#666", fontWeight: 600 }}>PDF</div>
          <div style={{ marginTop: 16, fontSize: 22, fontWeight: 600, lineHeight: 1.2 }}>
            Biology — Cellular Respiration.pdf
          </div>
          <div style={{ marginTop: 10, fontSize: 14, color: "#777" }}>14 pages · 2.3 MB</div>
          <div style={{ marginTop: 28, display: "flex", flexDirection: "column", gap: 8 }}>
            {[0.9, 0.7, 0.85, 0.5, 0.78, 0.6, 0.4].map((w, i) => (
              <div key={i} style={{ height: 6, width: `${w * 100}%`, background: i % 3 === 0 ? "#0B0B0C" : "#CFCFCF", borderRadius: 4 }} />
            ))}
          </div>
        </div>
      </div>

      <div style={{ marginTop: 56, opacity: labelOp, display: "flex", alignItems: "center", gap: 14 }}>
        <div style={{ width: 8, height: 8, borderRadius: 999, background: COLORS.accent }} />
        <span style={{ fontSize: 22, color: COLORS.textMuted, letterSpacing: 0.5 }}>
          Upload a PDF, audio, or your own notes
        </span>
      </div>
    </AbsoluteFill>
  );
};
