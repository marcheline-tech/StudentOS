import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, spring, interpolate } from "remotion";
import { COLORS } from "../theme";

// HOOK — "Studying, but smarter." — three-line editorial reveal
export const Scene1Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const labelOp = interpolate(frame, [0, 12], [0, 1], { extrapolateRight: "clamp" });
  const lineW = interpolate(
    spring({ frame: frame - 6, fps, config: { damping: 200 }, durationInFrames: 25 }),
    [0, 1],
    [0, 220],
  );

  const slide = spring({ frame: frame - 8, fps, config: { damping: 200 }, durationInFrames: 35 });
  const y = interpolate(slide, [0, 1], [70, 0]);

  const slide2 = spring({ frame: frame - 18, fps, config: { damping: 200 }, durationInFrames: 35 });
  const y2 = interpolate(slide2, [0, 1], [70, 0]);

  const slide3 = spring({ frame: frame - 28, fps, config: { damping: 200 }, durationInFrames: 35 });
  const y3 = interpolate(slide3, [0, 1], [70, 0]);

  // floating accent dot — drifts subtly
  const t = frame / fps;
  const dotY = Math.sin(t * 1.2) * 12;
  const dotOp = interpolate(frame, [10, 30], [0, 1], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ padding: "120px 140px", justifyContent: "center" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 18, opacity: labelOp, marginBottom: 56 }}>
        <div style={{ width: lineW, height: 1, background: COLORS.accent }} />
        <span style={{ fontSize: 18, letterSpacing: 6, textTransform: "uppercase", color: COLORS.textMuted, fontWeight: 500 }}>
          StudentOS
        </span>
        <div
          style={{
            width: 10,
            height: 10,
            borderRadius: 5,
            background: COLORS.accent,
            opacity: dotOp,
            transform: `translateY(${dotY}px)`,
            boxShadow: `0 0 24px ${COLORS.accent}`,
          }}
        />
      </div>

      <div style={{ overflow: "hidden" }}>
        <div style={{ transform: `translateY(${y}px)`, opacity: slide, fontSize: 200, lineHeight: 0.92, fontWeight: 600, letterSpacing: -7 }}>
          Studying,
        </div>
      </div>
      <div style={{ overflow: "hidden", marginTop: 4 }}>
        <div style={{ transform: `translateY(${y2}px)`, opacity: slide2, fontSize: 200, lineHeight: 0.92, fontWeight: 600, letterSpacing: -7, color: COLORS.textMuted }}>
          but
        </div>
      </div>
      <div style={{ overflow: "hidden", marginTop: 4 }}>
        <div
          style={{
            transform: `translateY(${y3}px)`,
            opacity: slide3,
            fontFamily: "Instrument Serif, serif",
            fontSize: 220,
            lineHeight: 0.92,
            letterSpacing: -5,
            fontStyle: "italic",
            color: COLORS.accent,
          }}
        >
          smarter.
        </div>
      </div>
    </AbsoluteFill>
  );
};
