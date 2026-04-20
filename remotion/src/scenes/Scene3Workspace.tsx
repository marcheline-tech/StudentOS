// Scene 3 — WORKSPACE (Notes & Study Sets)
// Minimal product mock: a Notes card materializes, a typed summary line
// reveals, then three study-set chips (Flashcards / Quiz / Mindmap) land
// in sequence with springs. Establishes "this is the product."

import React from "react";
import { AbsoluteFill, useCurrentFrame, interpolate, spring, useVideoConfig } from "remotion";
import { COLORS } from "../theme";

const SUMMARY = "Photosynthesis converts light energy into chemical energy stored in glucose.";

const CHIPS = [
  { label: "Flashcards", color: COLORS.accent },
  { label: "Quiz", color: COLORS.mint },
  { label: "Mindmap", color: COLORS.peach },
];

export const Scene3Workspace: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Card entrance
  const cardS = spring({ frame, fps, config: { damping: 22, stiffness: 110 } });
  const cardY = interpolate(cardS, [0, 1], [40, 0]);
  const cardO = interpolate(cardS, [0, 1], [0, 1]);

  // Typewriter on summary
  const charsShown = Math.max(
    0,
    Math.min(SUMMARY.length, Math.floor(interpolate(frame, [40, 130], [0, SUMMARY.length])))
  );
  const typedText = SUMMARY.slice(0, charsShown);
  const caretBlink = Math.floor(frame / 18) % 2 === 0;

  // Section label
  const labelS = spring({ frame: frame - 130, fps, config: { damping: 26, stiffness: 110 } });
  const labelO = interpolate(labelS, [0, 1], [0, 1]);

  return (
    <AbsoluteFill style={{ background: COLORS.bg, alignItems: "center", justifyContent: "center" }}>
      {/* Faint grid backdrop for product feel */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage: `linear-gradient(${COLORS.border} 1px, transparent 1px), linear-gradient(90deg, ${COLORS.border} 1px, transparent 1px)`,
          backgroundSize: "80px 80px",
          opacity: 0.35,
          maskImage: "radial-gradient(ellipse at center, black 40%, transparent 80%)",
        }}
      />

      <div
        style={{
          width: 1280,
          padding: 56,
          borderRadius: 28,
          background: "rgba(28,28,31,0.85)",
          border: `1px solid ${COLORS.borderStrong}`,
          boxShadow: "0 40px 120px rgba(0,0,0,0.55)",
          transform: `translateY(${cardY}px)`,
          opacity: cardO,
          fontFamily: "Inter, sans-serif",
        }}
      >
        {/* Window chrome */}
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 36 }}>
          <span style={{ width: 12, height: 12, borderRadius: "50%", background: "#ff5f57" }} />
          <span style={{ width: 12, height: 12, borderRadius: "50%", background: "#febc2e" }} />
          <span style={{ width: 12, height: 12, borderRadius: "50%", background: "#28c840" }} />
          <span style={{ marginLeft: 16, color: COLORS.textDim, fontSize: 18 }}>
            Notes — Biology · Chapter 7
          </span>
        </div>

        {/* Eyebrow + Title */}
        <div style={{ color: COLORS.textDim, fontSize: 18, letterSpacing: 2, textTransform: "uppercase" }}>
          Note
        </div>
        <div
          style={{
            fontFamily: "'Instrument Serif', serif",
            fontSize: 72,
            color: COLORS.text,
            marginTop: 8,
            letterSpacing: -1,
            lineHeight: 1.05,
          }}
        >
          Photosynthesis
        </div>

        {/* AI summary card */}
        <div
          style={{
            marginTop: 40,
            padding: "26px 30px",
            borderRadius: 18,
            background: "rgba(201,190,235,0.08)",
            border: `1px solid ${COLORS.accent}33`,
          }}
        >
          <div
            style={{
              color: COLORS.accent,
              fontSize: 14,
              fontWeight: 600,
              letterSpacing: 1.5,
              textTransform: "uppercase",
              marginBottom: 12,
            }}
          >
            ✦ AI Summary
          </div>
          <div style={{ color: COLORS.text, fontSize: 32, lineHeight: 1.4, minHeight: 92 }}>
            {typedText}
            <span style={{ opacity: caretBlink && charsShown < SUMMARY.length ? 1 : 0 }}>▋</span>
          </div>
        </div>

        {/* Study set chips */}
        <div style={{ marginTop: 36, opacity: labelO }}>
          <div style={{ color: COLORS.textDim, fontSize: 16, marginBottom: 14 }}>
            Generated study sets
          </div>
          <div style={{ display: "flex", gap: 14 }}>
            {CHIPS.map((c, i) => {
              const s = spring({
                frame: frame - 145 - i * 12,
                fps,
                config: { damping: 18, stiffness: 140 },
              });
              const y = interpolate(s, [0, 1], [20, 0]);
              const o = interpolate(s, [0, 1], [0, 1]);
              return (
                <div
                  key={c.label}
                  style={{
                    transform: `translateY(${y}px)`,
                    opacity: o,
                    padding: "14px 22px",
                    borderRadius: 999,
                    background: "rgba(255,255,255,0.04)",
                    border: `1px solid ${c.color}66`,
                    color: COLORS.text,
                    fontSize: 22,
                    fontWeight: 500,
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                  }}
                >
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: "50%",
                      background: c.color,
                      boxShadow: `0 0 12px ${c.color}`,
                    }}
                  />
                  {c.label}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
