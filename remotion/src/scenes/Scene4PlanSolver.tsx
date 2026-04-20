// Scene 4 — PLAN & SOLVER
// Two-column composition: a weekly study planner fills itself in on the left,
// while a math problem on the right is solved step-by-step. Compresses two
// flagship features (Smart Plan + Solver) into one tightly choreographed beat.

import React from "react";
import { AbsoluteFill, useCurrentFrame, interpolate, spring, useVideoConfig } from "remotion";
import { COLORS } from "../theme";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
// Pre-baked schedule blocks: [dayIndex, topRow(0-3), heightRows, color, label]
const BLOCKS: Array<[number, number, number, string, string]> = [
  [0, 0, 2, COLORS.accent, "Bio · Ch7"],
  [0, 2, 1, COLORS.mint, "Recall"],
  [1, 1, 2, COLORS.accent, "Math · Integrals"],
  [2, 0, 1, COLORS.peach, "Notes"],
  [2, 1, 2, COLORS.accent, "Quiz"],
  [3, 0, 2, COLORS.mint, "Flashcards"],
  [4, 1, 2, COLORS.accent, "Mock Exam"],
  [5, 2, 1, COLORS.peach, "Review"],
  [6, 0, 1, COLORS.mint, "Light recap"],
];

export const Scene4PlanSolver: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // ---------- Left: Planner ----------
  const planS = spring({ frame, fps, config: { damping: 22, stiffness: 110 } });
  const planX = interpolate(planS, [0, 1], [-60, 0]);
  const planO = interpolate(planS, [0, 1], [0, 1]);

  const cellH = 56;
  const cellW = 110;
  const colGap = 14;

  // ---------- Right: Solver ----------
  const solveS = spring({ frame: frame - 18, fps, config: { damping: 22, stiffness: 110 } });
  const solveX = interpolate(solveS, [0, 1], [60, 0]);
  const solveO = interpolate(solveS, [0, 1], [0, 1]);

  // Step reveal timing for the solver
  const stepO = (delay: number) =>
    interpolate(frame - delay, [0, 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const stepY = (delay: number) =>
    interpolate(frame - delay, [0, 14], [10, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  // "Solved" badge appears at the end
  const solvedS = spring({ frame: frame - 175, fps, config: { damping: 14, stiffness: 160 } });
  const solvedScale = interpolate(solvedS, [0, 1], [0.8, 1]);
  const solvedO = interpolate(solvedS, [0, 1], [0, 1]);

  return (
    <AbsoluteFill style={{ background: COLORS.bg, alignItems: "center", justifyContent: "center" }}>
      <div
        style={{
          display: "flex",
          gap: 56,
          alignItems: "stretch",
          fontFamily: "Inter, sans-serif",
          width: 1620,
        }}
      >
        {/* ---------- PLANNER CARD ---------- */}
        <div
          style={{
            flex: 1.05,
            transform: `translateX(${planX}px)`,
            opacity: planO,
            background: "rgba(28,28,31,0.85)",
            border: `1px solid ${COLORS.borderStrong}`,
            borderRadius: 24,
            padding: 36,
            boxShadow: "0 30px 90px rgba(0,0,0,0.5)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div>
              <div style={{ color: COLORS.textDim, fontSize: 14, letterSpacing: 2, textTransform: "uppercase" }}>
                Smart Study Plan
              </div>
              <div
                style={{
                  fontFamily: "'Instrument Serif', serif",
                  fontSize: 44,
                  color: COLORS.text,
                  marginTop: 6,
                  letterSpacing: -1,
                }}
              >
                This week
              </div>
            </div>
            <div
              style={{
                padding: "8px 14px",
                borderRadius: 999,
                background: `${COLORS.accent}22`,
                color: COLORS.accent,
                fontSize: 14,
                fontWeight: 600,
                border: `1px solid ${COLORS.accent}55`,
              }}
            >
              Auto-balanced
            </div>
          </div>

          {/* Day grid */}
          <div style={{ marginTop: 28, display: "flex", gap: colGap }}>
            {DAYS.map((d, i) => (
              <div key={d} style={{ width: cellW }}>
                <div
                  style={{
                    color: COLORS.textDim,
                    fontSize: 14,
                    textAlign: "center",
                    marginBottom: 10,
                  }}
                >
                  {d}
                </div>
                {/* 4 row slots */}
                <div
                  style={{
                    height: cellH * 4 + 12,
                    borderRadius: 12,
                    background: "rgba(255,255,255,0.025)",
                    border: `1px solid ${COLORS.border}`,
                    position: "relative",
                    overflow: "hidden",
                  }}
                >
                  {BLOCKS.filter(([d]) => d === i).map(([, top, h, color, label], idx) => {
                    const delay = 24 + i * 8 + idx * 4;
                    const t = spring({ frame: frame - delay, fps, config: { damping: 22, stiffness: 130 } });
                    const sy = interpolate(t, [0, 1], [12, 0]);
                    const so = interpolate(t, [0, 1], [0, 1]);
                    return (
                      <div
                        key={`${i}-${idx}`}
                        style={{
                          position: "absolute",
                          left: 6,
                          right: 6,
                          top: 6 + top * cellH,
                          height: cellH * h - 6,
                          borderRadius: 8,
                          background: `${color}25`,
                          border: `1px solid ${color}66`,
                          transform: `translateY(${sy}px)`,
                          opacity: so,
                          padding: "6px 8px",
                          color: COLORS.text,
                          fontSize: 11,
                          fontWeight: 500,
                          lineHeight: 1.2,
                          overflow: "hidden",
                        }}
                      >
                        {label}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ---------- SOLVER CARD ---------- */}
        <div
          style={{
            flex: 0.85,
            transform: `translateX(${solveX}px)`,
            opacity: solveO,
            background: "rgba(28,28,31,0.85)",
            border: `1px solid ${COLORS.borderStrong}`,
            borderRadius: 24,
            padding: 36,
            boxShadow: "0 30px 90px rgba(0,0,0,0.5)",
            position: "relative",
          }}
        >
          <div style={{ color: COLORS.textDim, fontSize: 14, letterSpacing: 2, textTransform: "uppercase" }}>
            Solver
          </div>
          <div
            style={{
              fontFamily: "'Instrument Serif', serif",
              fontSize: 44,
              color: COLORS.text,
              marginTop: 6,
              letterSpacing: -1,
            }}
          >
            Solve anything.
          </div>

          {/* Question */}
          <div
            style={{
              marginTop: 26,
              padding: "20px 22px",
              borderRadius: 14,
              background: "rgba(255,255,255,0.04)",
              border: `1px solid ${COLORS.border}`,
              color: COLORS.text,
              fontSize: 28,
              fontFamily: "'Instrument Serif', serif",
            }}
          >
            ∫ 2x dx = ?
          </div>

          {/* Steps */}
          <div style={{ marginTop: 24, display: "flex", flexDirection: "column", gap: 14 }}>
            {[
              { d: 80, t: "Apply power rule" },
              { d: 110, t: "= 2 · x²/2 + C" },
              { d: 140, t: "= x² + C" },
            ].map((s, i) => (
              <div
                key={i}
                style={{
                  transform: `translateY(${stepY(s.d)}px)`,
                  opacity: stepO(s.d),
                  color: i === 2 ? COLORS.text : COLORS.textMuted,
                  fontSize: i === 2 ? 30 : 22,
                  fontFamily: i === 2 ? "'Instrument Serif', serif" : "Inter, sans-serif",
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                }}
              >
                <span
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: "50%",
                    background: i === 2 ? COLORS.accent : "rgba(255,255,255,0.1)",
                    color: i === 2 ? "#0B0B0C" : COLORS.textMuted,
                    fontSize: 12,
                    fontWeight: 700,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {i + 1}
                </span>
                {s.t}
              </div>
            ))}
          </div>

          {/* Solved badge */}
          <div
            style={{
              position: "absolute",
              right: 28,
              bottom: 28,
              padding: "10px 18px",
              borderRadius: 999,
              background: COLORS.accent,
              color: "#0B0B0C",
              fontWeight: 700,
              fontSize: 16,
              letterSpacing: 0.5,
              transform: `scale(${solvedScale})`,
              opacity: solvedO,
              boxShadow: `0 0 30px ${COLORS.accent}88`,
            }}
          >
            ✦ Solved
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
