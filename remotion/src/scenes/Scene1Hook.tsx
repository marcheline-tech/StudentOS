import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, spring, interpolate } from "remotion";
import { COLORS } from "../theme";

// HOOK — editorial three-line statement that frames the whole product
export const Scene1Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const S = fps / 30;

  const slide = spring({ frame, fps, config: { damping: 200 }, durationInFrames: 35 * S });
  const y = interpolate(slide, [0, 1], [60, 0]);

  const slide2 = spring({ frame: frame - 8 * S, fps, config: { damping: 200 }, durationInFrames: 35 * S });
  const y2 = interpolate(slide2, [0, 1], [60, 0]);

  const slide3 = spring({ frame: frame - 16 * S, fps, config: { damping: 200 }, durationInFrames: 35 * S });
  const y3 = interpolate(slide3, [0, 1], [60, 0]);

  const labelOp = interpolate(frame, [0, 12 * S], [0, 1], { extrapolateRight: "clamp" });
  const lineW = interpolate(spring({ frame: frame - 20 * S, fps, config: { damping: 200 } }), [0, 1], [0, 220]);

  return (
    <AbsoluteFill style={{ padding: "120px 140px", justifyContent: "center" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 18, opacity: labelOp, marginBottom: 48 }}>
        <div style={{ width: lineW, height: 1, background: COLORS.accent }} />
        <span style={{ fontSize: 18, letterSpacing: 6, textTransform: "uppercase", color: COLORS.textMuted, fontWeight: 500 }}>
          StudentOS · Study smarter
        </span>
      </div>

      <div style={{ overflow: "hidden" }}>
        <div style={{ transform: `translateY(${y}px)`, opacity: slide, fontSize: 180, lineHeight: 0.95, fontWeight: 600, letterSpacing: -6 }}>
          Less chaos.
        </div>
      </div>
      <div style={{ overflow: "hidden", marginTop: 8 }}>
        <div style={{ transform: `translateY(${y2}px)`, opacity: slide2, fontSize: 180, lineHeight: 0.95, fontWeight: 600, letterSpacing: -6, color: COLORS.textMuted }}>
          Better grades.
        </div>
      </div>
      <div style={{ overflow: "hidden", marginTop: 8 }}>
        <div
          style={{
            transform: `translateY(${y3}px)`,
            opacity: slide3,
            fontFamily: "Instrument Serif, serif",
            fontSize: 180,
            lineHeight: 0.95,
            letterSpacing: -4,
            fontStyle: "italic",
            color: COLORS.accent,
          }}
        >
          one app.
        </div>
      </div>
    </AbsoluteFill>
  );
};
