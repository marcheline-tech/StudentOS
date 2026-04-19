import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, spring, interpolate, Sequence } from "remotion";
import { COLORS } from "../theme";

// SCENE 3 — AI STUDY SETS: flashcards + MCQs cascading in
export const Scene3StudySets: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const labelOp = interpolate(frame, [0, 12], [0, 1], { extrapolateRight: "clamp" });
  const headerS = spring({ frame: frame - 4, fps, config: { damping: 200 }, durationInFrames: 30 });
  const headerY = interpolate(headerS, [0, 1], [40, 0]);

  return (
    <AbsoluteFill style={{ padding: "100px 140px" }}>
      <div style={{ opacity: labelOp, fontSize: 16, letterSpacing: 5, textTransform: "uppercase", color: COLORS.textMuted, fontWeight: 500 }}>
        02 · AI Study Sets
      </div>
      <div style={{ overflow: "hidden", marginTop: 14 }}>
        <div style={{ transform: `translateY(${headerY}px)`, opacity: headerS, fontSize: 92, fontWeight: 600, letterSpacing: -3, lineHeight: 1 }}>
          Flashcards & quizzes,{" "}
          <span style={{ fontFamily: "Instrument Serif, serif", fontStyle: "italic", color: COLORS.accent }}>
            generated.
          </span>
        </div>
      </div>

      <div style={{ flex: 1, position: "relative", marginTop: 70 }}>
        {/* Flashcard stack */}
        {[0, 1, 2].map((i) => (
          <Sequence key={`fc-${i}`} from={20 + i * 8}>
            <Flashcard idx={i} />
          </Sequence>
        ))}

        {/* MCQ panel on the right */}
        <Sequence from={56}>
          <MCQ />
        </Sequence>
      </div>
    </AbsoluteFill>
  );
};

const Flashcard: React.FC<{ idx: number }> = ({ idx }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 14, stiffness: 110 }, durationInFrames: 35 });
  const x = interpolate(s, [0, 1], [-260, 0]);
  const rot = -8 + idx * 4;
  const offsetY = idx * -18;
  const offsetX = idx * 14;
  const fronts = ["What is ATP?", "Define mitosis", "Citric acid cycle?"];
  const backs = ["Cell energy currency", "Cell division process", "Aerobic respiration phase"];
  return (
    <div
      style={{
        position: "absolute",
        left: 40 + offsetX,
        top: 50 + offsetY,
        width: 380,
        height: 240,
        borderRadius: 22,
        background: idx === 2 ? COLORS.card : COLORS.bgSoft,
        border: `1px solid ${COLORS.borderStrong}`,
        transform: `translateX(${x}px) rotate(${rot}deg)`,
        opacity: s,
        padding: "26px 28px",
        boxShadow: "0 30px 60px rgba(0,0,0,0.55)",
        zIndex: 10 - idx,
      }}
    >
      <div style={{ fontSize: 11, color: COLORS.textDim, letterSpacing: 2, textTransform: "uppercase", marginBottom: 18 }}>
        Card {idx + 1} / 24
      </div>
      <div style={{ fontSize: 30, fontWeight: 600, letterSpacing: -0.5, lineHeight: 1.15 }}>
        {fronts[idx]}
      </div>
      <div style={{ marginTop: 18, fontFamily: "Instrument Serif, serif", fontStyle: "italic", fontSize: 22, color: COLORS.accent }}>
        {backs[idx]}
      </div>
    </div>
  );
};

const MCQ: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 200 }, durationInFrames: 30 });
  const x = interpolate(s, [0, 1], [240, 0]);

  // Mark "B" as correct after some delay
  const reveal = interpolate(frame, [38, 50], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <div
      style={{
        position: "absolute",
        right: 30,
        top: 30,
        width: 540,
        borderRadius: 22,
        background: COLORS.bgSoft,
        border: `1px solid ${COLORS.borderStrong}`,
        transform: `translateX(${x}px)`,
        opacity: s,
        padding: "32px 36px",
        boxShadow: "0 40px 80px rgba(0,0,0,0.5)",
      }}
    >
      <div style={{ fontSize: 11, color: COLORS.textDim, letterSpacing: 2, textTransform: "uppercase", marginBottom: 12 }}>
        Multiple choice
      </div>
      <div style={{ fontSize: 26, fontWeight: 600, letterSpacing: -0.5, lineHeight: 1.25, marginBottom: 22 }}>
        Where does the citric acid cycle occur?
      </div>
      {["Cytoplasm", "Mitochondrial matrix", "Nucleus", "Ribosome"].map((opt, i) => {
        const correct = i === 1;
        return (
          <div
            key={opt}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              padding: "12px 16px",
              borderRadius: 12,
              border: `1px solid ${correct && reveal > 0.5 ? COLORS.mint : COLORS.border}`,
              background: correct && reveal > 0.5 ? "rgba(182,224,207,0.08)" : "transparent",
              marginBottom: 10,
            }}
          >
            <div
              style={{
                width: 24,
                height: 24,
                borderRadius: 12,
                border: `1.5px solid ${correct && reveal > 0.5 ? COLORS.mint : COLORS.border}`,
                background: correct && reveal > 0.5 ? COLORS.mint : "transparent",
              }}
            />
            <span style={{ fontSize: 16, color: correct && reveal > 0.5 ? COLORS.text : COLORS.textMuted, fontWeight: 500 }}>
              {String.fromCharCode(65 + i)}.  {opt}
            </span>
          </div>
        );
      })}
    </div>
  );
};
