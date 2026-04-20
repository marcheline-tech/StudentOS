// Scene 6 — FEATURES SHOWCASE
// Six product features land in a staggered 3×2 grid. Each card is a tiny
// product vignette (icon + title + one-liner) that reads in <0.5s. The
// section header settles first, then the cards cascade in diagonally.

import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate, spring } from "remotion";
import { COLORS } from "../theme";

type Feature = {
  emoji: string;
  title: string;
  desc: string;
  accent: string;
};

const FEATURES: Feature[] = [
  { emoji: "📓", title: "Notes Hub",        desc: "Clean, organized, searchable.",            accent: COLORS.accent },
  { emoji: "✨", title: "AI Study Pack",    desc: "Summaries, flashcards & quizzes — instant.", accent: COLORS.mint },
  { emoji: "💬", title: "AI Tutor",         desc: "Hard topics, explained simply.",           accent: COLORS.peach },
  { emoji: "🗓️", title: "Study Planner",    desc: "Know what to study every day.",            accent: COLORS.accent },
  { emoji: "🎯", title: "Test Yourself",    desc: "Practice exams, track progress.",          accent: COLORS.mint },
  { emoji: "🧠", title: "Personalized",     desc: "Active recall · Spaced rep · Feynman.",    accent: COLORS.peach },
];

export const Scene6Features: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Header
  const eyebrowS = spring({ frame, fps, config: { damping: 22, stiffness: 130 } });
  const eyebrowO = interpolate(eyebrowS, [0, 1], [0, 1]);
  const eyebrowY = interpolate(eyebrowS, [0, 1], [12, 0]);

  const titleS = spring({ frame: frame - 8, fps, config: { damping: 24, stiffness: 110 } });
  const titleO = interpolate(titleS, [0, 1], [0, 1]);
  const titleY = interpolate(titleS, [0, 1], [18, 0]);
  const titleBlur = (1 - titleS) * 8;

  // Underline
  const lineS = spring({ frame: frame - 22, fps, config: { damping: 26, stiffness: 90 } });
  const lineW = interpolate(lineS, [0, 1], [0, 220]);

  return (
    <AbsoluteFill
      style={{
        background: COLORS.bg,
        padding: "88px 96px",
        fontFamily: "Inter, sans-serif",
      }}
    >
      {/* Soft ambient wash */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(ellipse 60% 45% at 50% 18%, ${COLORS.accent}1A, transparent 60%)`,
          pointerEvents: "none",
        }}
      />

      {/* Header */}
      <div style={{ textAlign: "center", marginBottom: 56 }}>
        <div
          style={{
            opacity: eyebrowO,
            transform: `translateY(${eyebrowY}px)`,
            fontSize: 18,
            letterSpacing: 6,
            textTransform: "uppercase",
            color: COLORS.textMuted,
            fontWeight: 500,
          }}
        >
          Everything you need
        </div>
        <div
          style={{
            marginTop: 18,
            opacity: titleO,
            transform: `translateY(${titleY}px)`,
            filter: `blur(${titleBlur}px)`,
            fontFamily: "'Instrument Serif', serif",
            fontSize: 96,
            lineHeight: 1.05,
            letterSpacing: -2.5,
            color: COLORS.text,
          }}
        >
          One studio. <span style={{ fontStyle: "italic", color: COLORS.accent }}>Every tool.</span>
        </div>
        <div
          style={{
            margin: "22px auto 0",
            width: lineW,
            height: 2,
            background: `linear-gradient(90deg, transparent, ${COLORS.accent}, transparent)`,
            boxShadow: `0 0 14px ${COLORS.accent}88`,
          }}
        />
      </div>

      {/* Feature grid */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, 1fr)",
          gridTemplateRows: "repeat(2, 1fr)",
          gap: 24,
          flex: 1,
        }}
      >
        {FEATURES.map((f, i) => {
          // Diagonal cascade — column + row weighted delay
          const col = i % 3;
          const row = Math.floor(i / 3);
          const delay = 36 + col * 9 + row * 14;

          const s = spring({ frame: frame - delay, fps, config: { damping: 18, stiffness: 140 } });
          const opacity = interpolate(s, [0, 1], [0, 1]);
          const y = interpolate(s, [0, 1], [40, 0]);
          const scale = interpolate(s, [0, 1], [0.92, 1]);
          const blur = (1 - s) * 10;

          // Subtle live breathing on the icon so the grid never feels static
          const breathe = Math.sin((frame - delay) / 22) * 2;

          return (
            <div
              key={f.title}
              style={{
                opacity,
                transform: `translateY(${y}px) scale(${scale})`,
                filter: `blur(${blur}px)`,
                background: COLORS.card,
                border: `1px solid ${COLORS.border}`,
                borderRadius: 24,
                padding: "30px 28px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                position: "relative",
                overflow: "hidden",
              }}
            >
              {/* Accent corner glow */}
              <div
                style={{
                  position: "absolute",
                  top: -60,
                  right: -60,
                  width: 180,
                  height: 180,
                  borderRadius: "50%",
                  background: `radial-gradient(circle, ${f.accent}33, transparent 65%)`,
                  filter: "blur(20px)",
                }}
              />

              {/* Icon */}
              <div
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 18,
                  background: `linear-gradient(135deg, ${f.accent}33, ${f.accent}11)`,
                  border: `1px solid ${f.accent}44`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 34,
                  transform: `translateY(${breathe}px)`,
                  boxShadow: `0 6px 24px ${f.accent}22`,
                }}
              >
                {f.emoji}
              </div>

              <div style={{ marginTop: 28 }}>
                <div
                  style={{
                    fontFamily: "'Instrument Serif', serif",
                    fontSize: 38,
                    color: COLORS.text,
                    letterSpacing: -0.8,
                    lineHeight: 1.05,
                  }}
                >
                  {f.title}
                </div>
                <div
                  style={{
                    marginTop: 10,
                    fontSize: 18,
                    color: COLORS.textMuted,
                    lineHeight: 1.4,
                    letterSpacing: 0.1,
                  }}
                >
                  {f.desc}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
