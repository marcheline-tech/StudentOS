import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, spring, interpolate } from "remotion";
import { COLORS } from "../theme";

// CALENDAR & TASKS — week view with exam, study blocks, deadlines
export const Scene5Calendar: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const S = fps / 30;

  const labelOp = interpolate(frame, [0, 12 * S], [0, 1], { extrapolateRight: "clamp" });
  const calIn = spring({ frame: frame - 8 * S, fps, config: { damping: 200 }, durationInFrames: 30 * S });
  const calY = interpolate(calIn, [0, 1], [40, 0]);

  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const events = [
    { day: 0, top: 70, h: 90, label: "Bio review", color: COLORS.mint },
    { day: 1, top: 150, h: 70, label: "Essay draft", color: COLORS.peach },
    { day: 2, top: 50, h: 110, label: "Study set", color: COLORS.accent },
    { day: 3, top: 210, h: 70, label: "Practice MCQs", color: COLORS.mint },
    { day: 4, top: 110, h: 170, label: "BIO 201 EXAM", color: COLORS.peach, bold: true },
    { day: 5, top: 90, h: 80, label: "Flashcards", color: COLORS.accent },
  ];

  return (
    <AbsoluteFill style={{ padding: "100px 140px" }}>
      <div style={{ opacity: labelOp, marginBottom: 24 }}>
        <span style={{ fontSize: 14, letterSpacing: 5, textTransform: "uppercase", color: COLORS.textMuted, fontWeight: 500 }}>
          04 · Calendar & Tasks
        </span>
      </div>
      <div style={{ fontSize: 72, fontWeight: 600, letterSpacing: -2, lineHeight: 1.05, opacity: labelOp, marginBottom: 8 }}>
        Your week, <span style={{ fontFamily: "Instrument Serif, serif", fontStyle: "italic", color: COLORS.accent }}>planned</span>.
      </div>
      <div style={{ fontSize: 26, color: COLORS.textMuted, opacity: labelOp, marginBottom: 40 }}>
        Exams, study blocks, deadlines — synced to Google Calendar.
      </div>

      <div
        style={{
          transform: `translateY(${calY}px)`,
          opacity: calIn,
          background: COLORS.card,
          border: `1px solid ${COLORS.border}`,
          borderRadius: 20,
          padding: 24,
        }}
      >
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 12, marginBottom: 12 }}>
          {days.map((d) => (
            <div key={d} style={{ fontSize: 14, color: COLORS.textMuted, textAlign: "center", letterSpacing: 2, textTransform: "uppercase" }}>
              {d}
            </div>
          ))}
        </div>
        <div style={{ position: "relative", height: 400, display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 12 }}>
          {days.map((_, i) => (
            <div key={i} style={{ background: "rgba(255,255,255,0.02)", borderRadius: 10, position: "relative", border: `1px solid ${COLORS.border}` }} />
          ))}
          {events.map((ev, i) => {
            const evIn = spring({ frame: frame - (40 + i * 6) * S, fps, config: { damping: 220 }, durationInFrames: 22 * S });
            const colW = `calc((100% - 72px) / 7)`;
            return (
              <div
                key={i}
                style={{
                  position: "absolute",
                  top: ev.top,
                  left: `calc(${ev.day} * (100% - 72px) / 7 + ${ev.day * 12}px + 6px)`,
                  width: `calc(${colW} - 12px)`,
                  height: ev.h * evIn,
                  background: `${ev.color}22`,
                  borderLeft: `3px solid ${ev.color}`,
                  borderRadius: 6,
                  padding: "8px 10px",
                  fontSize: 13,
                  fontWeight: ev.bold ? 700 : 500,
                  color: ev.color,
                  opacity: evIn,
                  overflow: "hidden",
                }}
              >
                {ev.label}
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
