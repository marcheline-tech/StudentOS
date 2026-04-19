import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, spring, interpolate } from "remotion";
import { COLORS } from "../theme";

// CHALLENGES — streaks, XP, leaderboard
export const Scene6Challenges: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const S = fps / 30;
  const labelOp = interpolate(frame, [0, 12 * S], [0, 1], { extrapolateRight: "clamp" });

  const xp = Math.round(interpolate(frame, [10 * S, 60 * S], [0, 1240], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  const streak = Math.round(interpolate(frame, [20 * S, 55 * S], [0, 14], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  const ringP = interpolate(frame, [10 * S, 70 * S], [0, 0.78], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  const card = (i: number) => spring({ frame: frame - (8 + i * 6) * S, fps, config: { damping: 200 }, durationInFrames: 28 * S });

  const leaders = [
    { name: "You", xp: 1240, you: true },
    { name: "Maya K.", xp: 1180 },
    { name: "Jules R.", xp: 920 },
  ];

  const R = 60;
  const C = 2 * Math.PI * R;

  return (
    <AbsoluteFill style={{ padding: "100px 140px" }}>
      <div style={{ opacity: labelOp, marginBottom: 24 }}>
        <span style={{ fontSize: 14, letterSpacing: 5, textTransform: "uppercase", color: COLORS.textMuted, fontWeight: 500 }}>
          05 · Progress
        </span>
      </div>
      <div style={{ fontSize: 72, fontWeight: 600, letterSpacing: -2, lineHeight: 1.05, opacity: labelOp, marginBottom: 8 }}>
        Stay <span style={{ fontFamily: "Instrument Serif, serif", fontStyle: "italic", color: COLORS.accent }}>consistent</span>.
      </div>
      <div style={{ fontSize: 26, color: COLORS.textMuted, opacity: labelOp, marginBottom: 50 }}>
        Streaks, XP, and friendly competition.
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1.4fr", gap: 24 }}>
        {/* XP ring */}
        <div
          style={{
            opacity: card(0),
            transform: `translateY(${interpolate(card(0), [0, 1], [20, 0])}px)`,
            background: COLORS.card,
            border: `1px solid ${COLORS.border}`,
            borderRadius: 20,
            padding: 28,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 14,
          }}
        >
          <div style={{ fontSize: 13, letterSpacing: 3, textTransform: "uppercase", color: COLORS.textMuted }}>This week</div>
          <div style={{ position: "relative", width: 140, height: 140 }}>
            <svg width={140} height={140}>
              <circle cx={70} cy={70} r={R} stroke="rgba(255,255,255,0.08)" strokeWidth={8} fill="none" />
              <circle
                cx={70}
                cy={70}
                r={R}
                stroke={COLORS.accent}
                strokeWidth={8}
                fill="none"
                strokeDasharray={C}
                strokeDashoffset={C * (1 - ringP)}
                strokeLinecap="round"
                transform="rotate(-90 70 70)"
              />
            </svg>
            <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
              <div style={{ fontSize: 32, fontWeight: 600 }}>{xp}</div>
              <div style={{ fontSize: 12, color: COLORS.textMuted, letterSpacing: 2 }}>XP</div>
            </div>
          </div>
        </div>

        {/* Streak */}
        <div
          style={{
            opacity: card(1),
            transform: `translateY(${interpolate(card(1), [0, 1], [20, 0])}px)`,
            background: COLORS.card,
            border: `1px solid ${COLORS.border}`,
            borderRadius: 20,
            padding: 28,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div style={{ fontSize: 13, letterSpacing: 3, textTransform: "uppercase", color: COLORS.textMuted }}>Streak</div>
          <div>
            <div style={{ fontSize: 72, fontWeight: 700, fontFamily: "Instrument Serif, serif", lineHeight: 1, color: COLORS.peach }}>{streak}</div>
            <div style={{ fontSize: 16, color: COLORS.textMuted, marginTop: 6 }}>days in a row</div>
          </div>
          <div style={{ display: "flex", gap: 4 }}>
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} style={{ flex: 1, height: 6, borderRadius: 3, background: i < 6 ? COLORS.peach : "rgba(255,255,255,0.08)" }} />
            ))}
          </div>
        </div>

        {/* Leaderboard */}
        <div
          style={{
            opacity: card(2),
            transform: `translateY(${interpolate(card(2), [0, 1], [20, 0])}px)`,
            background: COLORS.card,
            border: `1px solid ${COLORS.border}`,
            borderRadius: 20,
            padding: 28,
          }}
        >
          <div style={{ fontSize: 13, letterSpacing: 3, textTransform: "uppercase", color: COLORS.textMuted, marginBottom: 18 }}>
            Weekly leaderboard
          </div>
          {leaders.map((l, i) => (
            <div
              key={i}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "12px 0",
                borderBottom: i < leaders.length - 1 ? `1px solid ${COLORS.border}` : "none",
              }}
            >
              <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
                <div
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 14,
                    background: l.you ? COLORS.accent : "rgba(255,255,255,0.06)",
                    color: l.you ? COLORS.bg : COLORS.text,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 13,
                    fontWeight: 600,
                  }}
                >
                  {i + 1}
                </div>
                <div style={{ fontSize: 18, fontWeight: l.you ? 600 : 400, color: l.you ? COLORS.accent : COLORS.text }}>{l.name}</div>
              </div>
              <div style={{ fontSize: 16, color: COLORS.textMuted }}>{l.xp} XP</div>
            </div>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};
