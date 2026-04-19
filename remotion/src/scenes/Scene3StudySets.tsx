import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, spring, interpolate } from "remotion";
import { COLORS } from "../theme";

// STUDY SETS — flashcard + MCQ cascade in
export const Scene3StudySets: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const S = fps / 30;

  const labelOp = interpolate(frame, [0, 12 * S], [0, 1], { extrapolateRight: "clamp" });

  // Card 1: flashcard flip
  const card1 = spring({ frame: frame - 6 * S, fps, config: { damping: 200 }, durationInFrames: 30 * S });
  const flip = spring({ frame: frame - 35 * S, fps, config: { damping: 200 }, durationInFrames: 28 * S });
  const flipDeg = interpolate(flip, [0, 1], [0, 180]);
  const showBack = flipDeg > 90;

  // Card 2: MCQ
  const card2 = spring({ frame: frame - 18 * S, fps, config: { damping: 200 }, durationInFrames: 30 * S });
  const correct = frame > 70 * S;

  // Card 3: summary lines
  const card3 = spring({ frame: frame - 28 * S, fps, config: { damping: 200 }, durationInFrames: 30 * S });

  const Card: React.FC<{ x: number; y: number; rot: number; op: number; children: React.ReactNode }> = ({ x, y, rot, op, children }) => (
    <div
      style={{
        position: "absolute",
        transform: `translate(${x}px, ${y}px) rotate(${rot}deg)`,
        opacity: op,
        background: COLORS.card,
        border: `1px solid ${COLORS.border}`,
        borderRadius: 22,
        padding: 28,
        width: 380,
        boxShadow: "0 30px 80px rgba(0,0,0,0.4)",
      }}
    >
      {children}
    </div>
  );

  return (
    <AbsoluteFill style={{ padding: "100px 140px" }}>
      <div style={{ opacity: labelOp, marginBottom: 24 }}>
        <span style={{ fontSize: 14, letterSpacing: 5, textTransform: "uppercase", color: COLORS.textMuted, fontWeight: 500 }}>
          02 · Study Sets
        </span>
      </div>
      <div style={{ fontSize: 72, fontWeight: 600, letterSpacing: -2, lineHeight: 1.05, opacity: labelOp, marginBottom: 8 }}>
        AI builds your <span style={{ fontFamily: "Instrument Serif, serif", fontStyle: "italic", color: COLORS.accent }}>study set</span>.
      </div>
      <div style={{ fontSize: 26, color: COLORS.textMuted, opacity: labelOp, marginBottom: 50 }}>
        Flashcards. MCQs. Summaries. Generated for you.
      </div>

      <div style={{ position: "relative", height: 420 }}>
        {/* Flashcard */}
        <Card x={40} y={20} rot={-4} op={card1}>
          <div style={{ fontSize: 12, letterSpacing: 3, textTransform: "uppercase", color: COLORS.textDim, marginBottom: 16 }}>
            Flashcard · 1/24
          </div>
          <div style={{ perspective: 800 }}>
            <div style={{ transformStyle: "preserve-3d", transform: `rotateY(${flipDeg}deg)`, minHeight: 160 }}>
              {!showBack && (
                <div style={{ fontSize: 26, fontWeight: 500, lineHeight: 1.3 }}>
                  What molecule absorbs light in the chloroplast?
                </div>
              )}
              {showBack && (
                <div style={{ transform: "rotateY(180deg)", fontFamily: "Instrument Serif, serif", fontStyle: "italic", color: COLORS.accent, fontSize: 38 }}>
                  Chlorophyll.
                </div>
              )}
            </div>
          </div>
        </Card>

        {/* MCQ */}
        <Card x={460} y={-10} rot={3} op={card2}>
          <div style={{ fontSize: 12, letterSpacing: 3, textTransform: "uppercase", color: COLORS.textDim, marginBottom: 14 }}>
            Multiple choice
          </div>
          <div style={{ fontSize: 20, fontWeight: 500, marginBottom: 18 }}>Where does the light reaction occur?</div>
          {[
            { t: "A. Stroma", ok: false },
            { t: "B. Thylakoid membrane", ok: true },
            { t: "C. Cytoplasm", ok: false },
          ].map((opt, i) => {
            const highlighted = correct && opt.ok;
            return (
              <div
                key={i}
                style={{
                  fontSize: 16,
                  padding: "12px 14px",
                  marginBottom: 8,
                  borderRadius: 10,
                  border: `1px solid ${highlighted ? COLORS.accent : COLORS.border}`,
                  background: highlighted ? "rgba(201,190,235,0.1)" : "transparent",
                  color: highlighted ? COLORS.accent : COLORS.textMuted,
                }}
              >
                {opt.t}
              </div>
            );
          })}
        </Card>

        {/* Summary */}
        <Card x={250} y={230} rot={-1} op={card3}>
          <div style={{ fontSize: 12, letterSpacing: 3, textTransform: "uppercase", color: COLORS.textDim, marginBottom: 14 }}>
            Summary
          </div>
          {["Light hits chlorophyll → energizes electrons", "Water splits, releases O₂", "ATP + NADPH power the Calvin cycle"].map((s, i) => (
            <div key={i} style={{ display: "flex", gap: 10, marginBottom: 10, fontSize: 16, color: COLORS.text }}>
              <span style={{ color: COLORS.accent }}>—</span>
              <span>{s}</span>
            </div>
          ))}
        </Card>
      </div>
    </AbsoluteFill>
  );
};
