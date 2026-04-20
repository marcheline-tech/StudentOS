// Scene 1 — HOOK / PROBLEM
// Editorial cold-open: scattered, slightly tilted "study fragments" drift behind
// a serif headline that fades up word by word. Sets the emotional problem
// (studying feels chaotic) before StudentOS resolves it in Scene 2.

import React from "react";
import { AbsoluteFill, useCurrentFrame, interpolate, spring, useVideoConfig } from "remotion";
import { COLORS } from "../theme";

const FRAGMENTS = [
  { text: "Mitochondria — the powerhouse…", x: 8, y: 18, rot: -6, w: 360 },
  { text: "∫ x² dx = x³/3 + C", x: 70, y: 14, rot: 4, w: 280 },
  { text: "Exam: 11 days", x: 12, y: 72, rot: 3, w: 260 },
  { text: "Chapter 7 quiz?", x: 66, y: 70, rot: -5, w: 280 },
  { text: "Revise Ch. 3, 4, 5, 6 …", x: 38, y: 8, rot: -2, w: 320 },
  { text: "Highlight everything", x: 45, y: 82, rot: 2, w: 300 },
];

const HEADLINE = ["Studying", "shouldn't", "feel", "like", "this."];

export const Scene1Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <AbsoluteFill style={{ background: COLORS.bg, overflow: "hidden" }}>
      {/* Drifting fragments — appear early, then dim as the headline lands */}
      {FRAGMENTS.map((f, i) => {
        const delay = 4 + i * 6;
        const appear = interpolate(frame - delay, [0, 24], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        const dim = interpolate(frame, [110, 170], [1, 0.18], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        const drift = Math.sin((frame + i * 18) / 60) * 6;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: `${f.x}%`,
              top: `${f.y}%`,
              width: f.w,
              transform: `translateY(${drift}px) rotate(${f.rot}deg)`,
              opacity: appear * dim,
              fontFamily: "Inter, sans-serif",
              fontSize: 22,
              color: COLORS.textMuted,
              padding: "16px 22px",
              borderRadius: 14,
              background: "rgba(255,255,255,0.04)",
              border: `1px solid ${COLORS.border}`,
              boxShadow: "0 12px 30px rgba(0,0,0,0.35)",
              textAlign: "left",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {f.text}
          </div>
        );
      })}

      {/* Headline — word-by-word spring fade up */}
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        <h1
          style={{
            fontFamily: "'Instrument Serif', serif",
            fontSize: 156,
            lineHeight: 1.02,
            color: COLORS.text,
            margin: 0,
            maxWidth: 1500,
            textAlign: "center",
            letterSpacing: -2,
          }}
        >
          {HEADLINE.map((w, i) => {
            const delay = 60 + i * 10;
            const s = spring({
              frame: frame - delay,
              fps,
              config: { damping: 18, stiffness: 110 },
            });
            const y = interpolate(s, [0, 1], [40, 0]);
            const o = interpolate(s, [0, 1], [0, 1]);
            const isAccent = w === "this.";
            return (
              <span
                key={i}
                style={{
                  display: "inline-block",
                  transform: `translateY(${y}px)`,
                  opacity: o,
                  marginRight: 22,
                  color: isAccent ? COLORS.accent : COLORS.text,
                  fontStyle: isAccent ? "italic" : "normal",
                }}
              >
                {w}
              </span>
            );
          })}
        </h1>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
