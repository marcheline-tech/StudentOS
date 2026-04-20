// Scene 5 — RESULT + OUTRO
// Emotional payoff: an A+ grade badge and "+12 day streak" chip resolve the
// promise, then dissolve into the wordmark + tagline. Ends on the promise:
// "Study smarter. Real results."

import React from "react";
import { AbsoluteFill, useCurrentFrame, interpolate, spring, useVideoConfig } from "remotion";
import { COLORS } from "../theme";

export const Scene5Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // ---- Phase 1 (0–110): result moment ----
  // Grade badge pops in
  const gradeS = spring({ frame, fps, config: { damping: 12, stiffness: 160 } });
  const gradeScale = interpolate(gradeS, [0, 1], [0.6, 1]);
  const gradeO = interpolate(gradeS, [0, 1], [0, 1]);

  // Streak chip + small caption
  const chipS = spring({ frame: frame - 18, fps, config: { damping: 22, stiffness: 130 } });
  const chipY = interpolate(chipS, [0, 1], [20, 0]);
  const chipO = interpolate(chipS, [0, 1], [0, 1]);

  const captionS = spring({ frame: frame - 30, fps, config: { damping: 22, stiffness: 110 } });
  const captionO = interpolate(captionS, [0, 1], [0, 1]);

  // Result block fades out around frame 110
  const resultFade = interpolate(frame, [100, 130], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // ---- Phase 2 (130–end): wordmark + tagline ----
  const markS = spring({ frame: frame - 130, fps, config: { damping: 24, stiffness: 100 } });
  const markBlur = (1 - markS) * 18;
  const markO = interpolate(markS, [0, 1], [0, 1]);
  const markY = interpolate(markS, [0, 1], [16, 0]);

  const tagS = spring({ frame: frame - 158, fps, config: { damping: 22, stiffness: 110 } });
  const tagY = interpolate(tagS, [0, 1], [16, 0]);
  const tagO = interpolate(tagS, [0, 1], [0, 1]);

  const lineS = spring({ frame: frame - 168, fps, config: { damping: 28, stiffness: 80 } });
  const lineW = interpolate(lineS, [0, 1], [0, 360]);

  // Price anchor chip (appears after the tagline settles)
  const priceS = spring({ frame: frame - 188, fps, config: { damping: 24, stiffness: 110 } });
  const priceY = interpolate(priceS, [0, 1], [12, 0]);
  const priceO = interpolate(priceS, [0, 1], [0, 1]);

  return (
    <AbsoluteFill style={{ background: COLORS.bg, alignItems: "center", justifyContent: "center" }}>
      {/* Soft ambient glow */}
      <div
        style={{
          position: "absolute",
          width: 1100,
          height: 1100,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${COLORS.accent}22, transparent 60%)`,
          filter: "blur(50px)",
        }}
      />

      {/* ---------- Phase 1: Result ---------- */}
      <div
        style={{
          position: "absolute",
          opacity: resultFade,
          textAlign: "center",
          fontFamily: "Inter, sans-serif",
        }}
      >
        <div
          style={{
            transform: `scale(${gradeScale})`,
            opacity: gradeO,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: 280,
            height: 280,
            borderRadius: "50%",
            background: `radial-gradient(circle at 30% 30%, ${COLORS.accent}, #8E7BC4)`,
            color: "#0B0B0C",
            fontFamily: "'Instrument Serif', serif",
            fontSize: 180,
            fontWeight: 400,
            boxShadow: `0 0 80px ${COLORS.accent}88, inset 0 -8px 30px rgba(0,0,0,0.25)`,
            letterSpacing: -4,
            lineHeight: 1,
          }}
        >
          A+
        </div>

        <div
          style={{
            marginTop: 32,
            transform: `translateY(${chipY}px)`,
            opacity: chipO,
            display: "inline-flex",
            alignItems: "center",
            gap: 10,
            padding: "12px 22px",
            borderRadius: 999,
            background: "rgba(255,255,255,0.06)",
            border: `1px solid ${COLORS.borderStrong}`,
            color: COLORS.text,
            fontSize: 22,
            fontWeight: 500,
          }}
        >
          <span style={{ color: COLORS.peach }}>🔥</span>
          12-day streak · +480 XP
        </div>

        <div
          style={{
            marginTop: 22,
            opacity: captionO,
            fontFamily: "'Instrument Serif', serif",
            fontStyle: "italic",
            fontSize: 38,
            color: COLORS.textMuted,
          }}
        >
          Real results.
        </div>
      </div>

      {/* ---------- Phase 2: Wordmark + Tagline ---------- */}
      <div
        style={{
          position: "absolute",
          textAlign: "center",
          fontFamily: "Inter, sans-serif",
          opacity: markO,
        }}
      >
        <div
          style={{
            fontWeight: 600,
            fontSize: 168,
            letterSpacing: -4,
            color: COLORS.text,
            filter: `blur(${markBlur}px)`,
            transform: `translateY(${markY}px)`,
            lineHeight: 1,
          }}
        >
          StudentOS
        </div>

        {/* Underline */}
        <div
          style={{
            margin: "22px auto 0",
            width: lineW,
            height: 2,
            background: `linear-gradient(90deg, transparent, ${COLORS.accent}, transparent)`,
            boxShadow: `0 0 16px ${COLORS.accent}aa`,
          }}
        />

        <div
          style={{
            marginTop: 26,
            transform: `translateY(${tagY}px)`,
            opacity: tagO,
            fontFamily: "'Instrument Serif', serif",
            fontStyle: "italic",
            fontSize: 56,
            color: COLORS.textMuted,
            letterSpacing: -0.5,
          }}
        >
          Study smarter. Real results.
        </div>

        {/* Price anchor */}
        <div
          style={{
            marginTop: 28,
            transform: `translateY(${priceY}px)`,
            opacity: priceO,
            display: "inline-flex",
            alignItems: "center",
            gap: 10,
            padding: "10px 20px",
            borderRadius: 999,
            background: "rgba(255,255,255,0.05)",
            border: `1px solid ${COLORS.borderStrong}`,
            color: COLORS.textMuted,
            fontFamily: "Inter, sans-serif",
            fontSize: 22,
            fontWeight: 500,
            letterSpacing: 0.2,
          }}
        >
          <span style={{ color: COLORS.text, fontWeight: 600 }}>$4/mo</span>
          <span style={{ opacity: 0.5 }}>·</span>
          <span>7-day money-back guarantee</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};

