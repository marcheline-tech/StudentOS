import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, spring, interpolate } from "remotion";
import { COLORS } from "../theme";

// FLASHCARDS — stack of cards, top one flips, MCQ confirms
const CARDS = [
  { q: "What is the net ATP yield of glycolysis?", a: "2 ATP" },
  { q: "Where does the Krebs cycle occur?", a: "Mitochondrial matrix" },
  { q: "Final electron acceptor in ETC?", a: "Oxygen (O₂)" },
];

const Card: React.FC<{ index: number; flipFrame: number; offset: number }> = ({ index, flipFrame, offset }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const flipP = spring({
    frame: frame - flipFrame,
    fps,
    config: { damping: 14, stiffness: 100 },
    durationInFrames: 30,
  });
  const rot = interpolate(flipP, [0, 1], [0, 180]);
  const card = CARDS[index]!;
  const showBack = rot > 90;

  return (
    <div
      style={{
        position: "absolute",
        width: 520,
        height: 320,
        transform: `translate(${offset.toString()}px, ${(-offset / 2).toString()}px) rotateY(${rot}deg)`,
        transformStyle: "preserve-3d",
        transition: "none",
      }}
    >
      {/* FRONT */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: 24,
          background: "#FAFAFA",
          color: "#0B0B0C",
          padding: 36,
          backfaceVisibility: "hidden",
          boxShadow: "0 30px 60px -20px rgba(0,0,0,0.7)",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        <div style={{ fontSize: 11, letterSpacing: 4, textTransform: "uppercase", color: "#888", fontWeight: 600 }}>
          Question
        </div>
        <div style={{ fontSize: 32, fontWeight: 600, lineHeight: 1.2, letterSpacing: -0.5 }}>{card.q}</div>
        <div style={{ fontSize: 12, color: "#999" }}>Tap to flip</div>
      </div>
      {/* BACK */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: 24,
          background: "linear-gradient(160deg, #1C1A26, #0B0B0C)",
          color: COLORS.text,
          padding: 36,
          backfaceVisibility: "hidden",
          transform: "rotateY(180deg)",
          boxShadow: "0 30px 60px -20px rgba(0,0,0,0.7)",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          opacity: showBack ? 1 : 0,
          border: `1px solid ${COLORS.borderStrong}`,
        }}
      >
        <div style={{ fontSize: 11, letterSpacing: 4, textTransform: "uppercase", color: COLORS.accent, fontWeight: 600 }}>
          Answer
        </div>
        <div style={{ fontSize: 44, fontWeight: 600, lineHeight: 1.1, letterSpacing: -1 }}>{card.a}</div>
        <div style={{ display: "flex", gap: 8 }}>
          {["Again", "Hard", "Good", "Easy"].map((l, i) => (
            <div
              key={l}
              style={{
                padding: "6px 12px",
                borderRadius: 999,
                fontSize: 12,
                color: i === 2 ? COLORS.bg : COLORS.textMuted,
                background: i === 2 ? COLORS.accent : "transparent",
                border: i === 2 ? "none" : `1px solid ${COLORS.border}`,
                fontWeight: 600,
              }}
            >
              {l}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const Scene5Flashcards: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerIn = spring({ frame, fps, config: { damping: 200 }, durationInFrames: 25 });

  return (
    <AbsoluteFill style={{ flexDirection: "row", padding: "0 140px", alignItems: "center", gap: 80 }}>
      <div style={{ flex: 1, opacity: headerIn, transform: `translateY(${interpolate(headerIn, [0, 1], [20, 0])}px)` }}>
        <div style={{ fontSize: 14, letterSpacing: 5, textTransform: "uppercase", color: COLORS.textMuted, fontWeight: 600, marginBottom: 24 }}>
          Study set · Flashcards
        </div>
        <div style={{ fontSize: 88, fontWeight: 600, letterSpacing: -3, lineHeight: 1 }}>
          Practice<br />
          <span style={{ fontFamily: "Instrument Serif, serif", fontStyle: "italic", color: COLORS.accent }}>
            until it sticks.
          </span>
        </div>
        <div style={{ marginTop: 32, display: "flex", gap: 32 }}>
          {[
            { n: "24", l: "Cards" },
            { n: "12", l: "MCQs" },
            { n: "5m", l: "Avg time" },
          ].map((s, i) => {
            const appear = spring({ frame: frame - 30 - i * 6, fps, config: { damping: 16 }, durationInFrames: 25 });
            return (
              <div key={s.l} style={{ opacity: appear, transform: `translateY(${interpolate(appear, [0, 1], [12, 0])}px)` }}>
                <div style={{ fontSize: 56, fontWeight: 600, letterSpacing: -2 }}>{s.n}</div>
                <div style={{ fontSize: 14, color: COLORS.textMuted, letterSpacing: 2, textTransform: "uppercase" }}>{s.l}</div>
              </div>
            );
          })}
        </div>
      </div>

      <div style={{ flex: 1, position: "relative", height: 500, display: "flex", alignItems: "center", justifyContent: "center", perspective: 1400 }}>
        {/* back card */}
        <Card index={2} flipFrame={9999} offset={48} />
        {/* middle */}
        <Card index={1} flipFrame={9999} offset={24} />
        {/* front, flips */}
        <Card index={0} flipFrame={45} offset={0} />
      </div>
    </AbsoluteFill>
  );
};
