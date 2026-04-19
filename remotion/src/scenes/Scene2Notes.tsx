import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, spring, interpolate, Sequence } from "remotion";
import { COLORS } from "../theme";

// SCENE 2 — NOTES: file drops in, becomes a clean, organized note card
export const Scene2Notes: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const labelOp = interpolate(frame, [0, 12], [0, 1], { extrapolateRight: "clamp" });
  const headerSlide = spring({ frame: frame - 4, fps, config: { damping: 200 }, durationInFrames: 30 });
  const headerY = interpolate(headerSlide, [0, 1], [40, 0]);

  // PDF tile drops from above & rotates upright
  const drop = spring({ frame: frame - 14, fps, config: { damping: 14, stiffness: 110 }, durationInFrames: 40 });
  const tileY = interpolate(drop, [0, 1], [-450, 0]);
  const tileRot = interpolate(drop, [0, 1], [-12, -3]);

  // Note card slides up
  const noteIn = spring({ frame: frame - 36, fps, config: { damping: 200 }, durationInFrames: 35 });
  const noteY = interpolate(noteIn, [0, 1], [80, 0]);

  const lines = [0, 1, 2, 3, 4];

  return (
    <AbsoluteFill style={{ padding: "100px 140px" }}>
      <div style={{ opacity: labelOp, fontSize: 16, letterSpacing: 5, textTransform: "uppercase", color: COLORS.textMuted, fontWeight: 500 }}>
        01 · Notes
      </div>
      <div style={{ overflow: "hidden", marginTop: 14 }}>
        <div
          style={{
            transform: `translateY(${headerY}px)`,
            opacity: headerSlide,
            fontSize: 92,
            fontWeight: 600,
            letterSpacing: -3,
            lineHeight: 1,
          }}
        >
          From any file to{" "}
          <span style={{ fontFamily: "Instrument Serif, serif", fontStyle: "italic", color: COLORS.accent }}>
            organized notes.
          </span>
        </div>
      </div>

      <div style={{ flex: 1, position: "relative", marginTop: 60 }}>
        {/* PDF tile */}
        <div
          style={{
            position: "absolute",
            left: 60,
            top: 50,
            width: 220,
            height: 270,
            borderRadius: 18,
            background: COLORS.card,
            border: `1px solid ${COLORS.borderStrong}`,
            transform: `translateY(${tileY}px) rotate(${tileRot}deg)`,
            padding: 22,
            boxShadow: "0 30px 60px rgba(0,0,0,0.5)",
          }}
        >
          <div style={{ width: 36, height: 44, borderRadius: 6, background: COLORS.peach, marginBottom: 14, opacity: 0.9 }} />
          <div style={{ fontSize: 14, fontWeight: 600, letterSpacing: 0.3 }}>biology-ch7.pdf</div>
          <div style={{ fontSize: 11, color: COLORS.textDim, marginTop: 4 }}>2.4 MB · 18 pages</div>
          <div style={{ marginTop: 22, display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ height: 4, background: COLORS.border, borderRadius: 2 }} />
            <div style={{ height: 4, background: COLORS.border, borderRadius: 2, width: "75%" }} />
            <div style={{ height: 4, background: COLORS.border, borderRadius: 2, width: "60%" }} />
          </div>
        </div>

        {/* Note card */}
        <div
          style={{
            position: "absolute",
            right: 40,
            top: 0,
            width: 760,
            minHeight: 440,
            borderRadius: 22,
            background: COLORS.bgSoft,
            border: `1px solid ${COLORS.borderStrong}`,
            transform: `translateY(${noteY}px)`,
            opacity: noteIn,
            padding: "32px 36px",
            boxShadow: "0 40px 80px rgba(0,0,0,0.55)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
            <div style={{ width: 8, height: 8, borderRadius: 4, background: COLORS.mint }} />
            <span style={{ fontSize: 12, color: COLORS.textMuted, letterSpacing: 2, textTransform: "uppercase" }}>Biology · Ch. 7</span>
          </div>
          <div style={{ fontSize: 38, fontWeight: 600, letterSpacing: -1, marginBottom: 22 }}>
            Cellular Respiration
          </div>
          {lines.map((i) => (
            <Sequence key={i} from={48 + i * 6}>
              <Line idx={i} />
            </Sequence>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Line: React.FC<{ idx: number }> = ({ idx }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 200 }, durationInFrames: 22 });
  const widths = ["92%", "78%", "85%", "60%", "70%"];
  return (
    <div
      style={{
        marginTop: 14,
        height: 10,
        width: widths[idx],
        background: idx === 0 ? COLORS.text : COLORS.border,
        opacity: idx === 0 ? interpolate(s, [0, 1], [0, 0.85]) : interpolate(s, [0, 1], [0, 0.6]),
        borderRadius: 5,
        transform: `translateX(${interpolate(s, [0, 1], [-30, 0])}px)`,
      }}
    />
  );
};
