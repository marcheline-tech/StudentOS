import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, spring, interpolate, Sequence } from "remotion";
import { COLORS } from "../theme";

// SCENE 7 — ECOSYSTEM: feature grid that says "everything in one place"
export const Scene7Ecosystem: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerS = spring({ frame, fps, config: { damping: 200 }, durationInFrames: 30 });
  const headerY = interpolate(headerS, [0, 1], [40, 0]);

  const features = [
    { label: "Notes", sub: "Auto-summarized" },
    { label: "Flashcards", sub: "Spaced repetition" },
    { label: "Quizzes", sub: "Generated for you" },
    { label: "Solver", sub: "Photo or text" },
    { label: "Calendar", sub: "Synced with Google" },
    { label: "Tasks", sub: "Smart prioritization" },
    { label: "Challenges", sub: "Compete with friends" },
    { label: "Streaks", sub: "Stay consistent" },
  ];

  return (
    <AbsoluteFill style={{ padding: "90px 140px" }}>
      <div style={{ overflow: "hidden" }}>
        <div
          style={{
            transform: `translateY(${headerY}px)`,
            opacity: headerS,
            fontSize: 84,
            fontWeight: 600,
            letterSpacing: -3,
            lineHeight: 1,
            textAlign: "center",
            marginBottom: 50,
          }}
        >
          Everything you need,{" "}
          <span style={{ fontFamily: "Instrument Serif, serif", fontStyle: "italic", color: COLORS.accent }}>
            in one place.
          </span>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, 1fr)",
          gap: 18,
          flex: 1,
        }}
      >
        {features.map((f, i) => (
          <Sequence key={f.label} from={20 + i * 4}>
            <Tile label={f.label} sub={f.sub} accent={i % 4 === 0 ? COLORS.accent : i % 4 === 1 ? COLORS.mint : i % 4 === 2 ? COLORS.peach : COLORS.accent} />
          </Sequence>
        ))}
      </div>
    </AbsoluteFill>
  );
};

const Tile: React.FC<{ label: string; sub: string; accent: string }> = ({ label, sub, accent }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 16, stiffness: 120 }, durationInFrames: 28 });
  return (
    <div
      style={{
        borderRadius: 20,
        background: COLORS.bgSoft,
        border: `1px solid ${COLORS.borderStrong}`,
        padding: "28px 26px",
        opacity: s,
        transform: `translateY(${interpolate(s, [0, 1], [40, 0])}px) scale(${interpolate(s, [0, 1], [0.94, 1])})`,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        boxShadow: "0 20px 40px rgba(0,0,0,0.4)",
        minHeight: 200,
      }}
    >
      <div style={{ width: 40, height: 4, background: accent, borderRadius: 2 }} />
      <div>
        <div style={{ fontSize: 30, fontWeight: 600, letterSpacing: -0.5, lineHeight: 1.1 }}>{label}</div>
        <div style={{ fontSize: 14, color: COLORS.textMuted, marginTop: 6 }}>{sub}</div>
      </div>
    </div>
  );
};
