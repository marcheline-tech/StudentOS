import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, spring, interpolate, Sequence } from "remotion";
import { COLORS } from "../theme";

// SCENE 6 — CHALLENGES & PROGRESS: streak + XP + leaderboard
export const Scene6Challenges: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const labelOp = interpolate(frame, [0, 12], [0, 1], { extrapolateRight: "clamp" });
  const headerS = spring({ frame: frame - 4, fps, config: { damping: 200 }, durationInFrames: 30 });
  const headerY = interpolate(headerS, [0, 1], [40, 0]);

  return (
    <AbsoluteFill style={{ padding: "100px 140px" }}>
      <div style={{ opacity: labelOp, fontSize: 16, letterSpacing: 5, textTransform: "uppercase", color: COLORS.textMuted, fontWeight: 500 }}>
        05 · Progress
      </div>
      <div style={{ overflow: "hidden", marginTop: 14 }}>
        <div style={{ transform: `translateY(${headerY}px)`, opacity: headerS, fontSize: 92, fontWeight: 600, letterSpacing: -3, lineHeight: 1 }}>
          Build a habit you{" "}
          <span style={{ fontFamily: "Instrument Serif, serif", fontStyle: "italic", color: COLORS.accent }}>
            actually keep.
          </span>
        </div>
      </div>

      <div style={{ flex: 1, marginTop: 60, display: "flex", gap: 28 }}>
        <Sequence from={20}>
          <StreakCard />
        </Sequence>
        <Sequence from={32}>
          <XpCard />
        </Sequence>
        <Sequence from={44}>
          <Leaderboard />
        </Sequence>
      </div>
    </AbsoluteFill>
  );
};

const StreakCard: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 200 }, durationInFrames: 30 });
  const y = interpolate(s, [0, 1], [60, 0]);
  const num = Math.floor(interpolate(frame, [10, 40], [0, 23], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));

  return (
    <div
      style={{
        flex: 1,
        borderRadius: 22,
        background: COLORS.bgSoft,
        border: `1px solid ${COLORS.borderStrong}`,
        transform: `translateY(${y}px)`,
        opacity: s,
        padding: "30px 32px",
        display: "flex",
        flexDirection: "column",
        boxShadow: "0 30px 60px rgba(0,0,0,0.45)",
      }}
    >
      <div style={{ fontSize: 11, color: COLORS.textDim, letterSpacing: 2, textTransform: "uppercase", marginBottom: 10 }}>
        Streak
      </div>
      <div style={{ fontSize: 120, fontWeight: 600, letterSpacing: -5, lineHeight: 1 }}>
        {num}
        <span style={{ fontFamily: "Instrument Serif, serif", fontStyle: "italic", color: COLORS.accent, fontSize: 60, marginLeft: 8 }}>days</span>
      </div>
      <div style={{ marginTop: "auto", display: "flex", gap: 6 }}>
        {Array.from({ length: 7 }).map((_, i) => (
          <div
            key={i}
            style={{
              flex: 1,
              height: 10,
              borderRadius: 5,
              background: i < 6 ? COLORS.accent : COLORS.border,
              opacity: i < 6 ? 0.85 : 1,
            }}
          />
        ))}
      </div>
    </div>
  );
};

const XpCard: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 200 }, durationInFrames: 30 });
  const y = interpolate(s, [0, 1], [60, 0]);

  const fillProgress = spring({ frame: frame - 20, fps, config: { damping: 200 }, durationInFrames: 40 });
  const fill = interpolate(fillProgress, [0, 1], [0, 0.72]);

  return (
    <div
      style={{
        flex: 1,
        borderRadius: 22,
        background: COLORS.bgSoft,
        border: `1px solid ${COLORS.borderStrong}`,
        transform: `translateY(${y}px)`,
        opacity: s,
        padding: "30px 32px",
        display: "flex",
        flexDirection: "column",
        boxShadow: "0 30px 60px rgba(0,0,0,0.45)",
      }}
    >
      <div style={{ fontSize: 11, color: COLORS.textDim, letterSpacing: 2, textTransform: "uppercase", marginBottom: 10 }}>
        Level
      </div>
      <div style={{ fontSize: 120, fontWeight: 600, letterSpacing: -5, lineHeight: 1 }}>
        12
      </div>
      <div style={{ marginTop: "auto" }}>
        <div style={{ fontSize: 13, color: COLORS.textMuted, marginBottom: 8 }}>
          720 / 1000 XP
        </div>
        <div style={{ height: 10, borderRadius: 5, background: COLORS.border, overflow: "hidden" }}>
          <div style={{ height: "100%", width: `${fill * 100}%`, background: COLORS.mint, borderRadius: 5 }} />
        </div>
      </div>
    </div>
  );
};

const Leaderboard: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 200 }, durationInFrames: 30 });
  const y = interpolate(s, [0, 1], [60, 0]);

  const players = [
    { rank: 1, name: "Maya", xp: "8,240", you: false },
    { rank: 2, name: "You", xp: "7,915", you: true },
    { rank: 3, name: "Alex", xp: "7,420", you: false },
    { rank: 4, name: "Sam", xp: "6,890", you: false },
  ];

  return (
    <div
      style={{
        flex: 1.05,
        borderRadius: 22,
        background: COLORS.bgSoft,
        border: `1px solid ${COLORS.borderStrong}`,
        transform: `translateY(${y}px)`,
        opacity: s,
        padding: "30px 32px",
        boxShadow: "0 30px 60px rgba(0,0,0,0.45)",
      }}
    >
      <div style={{ fontSize: 11, color: COLORS.textDim, letterSpacing: 2, textTransform: "uppercase", marginBottom: 16 }}>
        Weekly leaderboard
      </div>
      {players.map((p, i) => (
        <Sequence key={p.name} from={i * 5}>
          <Row p={p} />
        </Sequence>
      ))}
    </div>
  );
};

const Row: React.FC<{ p: { rank: number; name: string; xp: string; you: boolean } }> = ({ p }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 200 }, durationInFrames: 22 });
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 14,
        padding: "12px 14px",
        borderRadius: 10,
        background: p.you ? "rgba(201,190,235,0.10)" : "transparent",
        border: p.you ? `1px solid ${COLORS.accent}55` : `1px solid transparent`,
        marginBottom: 6,
        opacity: s,
        transform: `translateX(${interpolate(s, [0, 1], [-20, 0])}px)`,
      }}
    >
      <div style={{ fontSize: 16, fontWeight: 600, color: p.rank === 1 ? COLORS.accent : COLORS.textMuted, width: 20 }}>{p.rank}</div>
      <div style={{ flex: 1, fontSize: 16, color: COLORS.text, fontWeight: p.you ? 600 : 500 }}>{p.name}</div>
      <div style={{ fontSize: 14, color: COLORS.textMuted, fontVariantNumeric: "tabular-nums" }}>{p.xp} XP</div>
    </div>
  );
};
