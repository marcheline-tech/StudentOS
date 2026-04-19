import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, spring, interpolate, Sequence } from "remotion";
import { COLORS } from "../theme";

// SCENE 5 — CALENDAR + TASKS: organized week view + checklist
export const Scene5Calendar: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const labelOp = interpolate(frame, [0, 12], [0, 1], { extrapolateRight: "clamp" });
  const headerS = spring({ frame: frame - 4, fps, config: { damping: 200 }, durationInFrames: 30 });
  const headerY = interpolate(headerS, [0, 1], [40, 0]);

  const calS = spring({ frame: frame - 18, fps, config: { damping: 200 }, durationInFrames: 35 });
  const calY = interpolate(calS, [0, 1], [60, 0]);

  const tasksS = spring({ frame: frame - 30, fps, config: { damping: 200 }, durationInFrames: 35 });
  const tasksX = interpolate(tasksS, [0, 1], [80, 0]);

  const events = [
    { day: 0, top: 80, h: 60, label: "Math review", color: COLORS.accent },
    { day: 1, top: 140, h: 80, label: "Bio quiz", color: COLORS.mint },
    { day: 2, top: 100, h: 50, label: "History essay", color: COLORS.peach },
    { day: 3, top: 60, h: 100, label: "Chem lab", color: COLORS.accent },
    { day: 4, top: 200, h: 70, label: "Spanish test", color: COLORS.mint },
  ];

  const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];

  const tasks = [
    { text: "Review Bio Ch. 7", done: true },
    { text: "Finish history outline", done: true },
    { text: "Practice integrals", done: false },
    { text: "Read Spanish vocab", done: false },
  ];

  return (
    <AbsoluteFill style={{ padding: "100px 140px" }}>
      <div style={{ opacity: labelOp, fontSize: 16, letterSpacing: 5, textTransform: "uppercase", color: COLORS.textMuted, fontWeight: 500 }}>
        04 · Calendar & Tasks
      </div>
      <div style={{ overflow: "hidden", marginTop: 14 }}>
        <div style={{ transform: `translateY(${headerY}px)`, opacity: headerS, fontSize: 92, fontWeight: 600, letterSpacing: -3, lineHeight: 1 }}>
          Your week,{" "}
          <span style={{ fontFamily: "Instrument Serif, serif", fontStyle: "italic", color: COLORS.accent }}>
            in order.
          </span>
        </div>
      </div>

      <div style={{ flex: 1, marginTop: 60, display: "flex", gap: 36 }}>
        {/* Calendar */}
        <div
          style={{
            flex: 1.4,
            borderRadius: 22,
            background: COLORS.bgSoft,
            border: `1px solid ${COLORS.borderStrong}`,
            transform: `translateY(${calY}px)`,
            opacity: calS,
            padding: "26px 30px",
            boxShadow: "0 40px 80px rgba(0,0,0,0.45)",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
            <div style={{ fontSize: 22, fontWeight: 600, letterSpacing: -0.3 }}>This week</div>
            <div style={{ fontSize: 12, color: COLORS.textDim, letterSpacing: 2, textTransform: "uppercase" }}>
              Apr 14 — Apr 20
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 10, flex: 1, position: "relative" }}>
            {days.map((d, i) => (
              <div key={d} style={{ position: "relative", borderRadius: 12, background: "rgba(255,255,255,0.02)", border: `1px solid ${COLORS.border}` }}>
                <div style={{ padding: "10px 12px", fontSize: 11, color: COLORS.textMuted, letterSpacing: 1.5, textTransform: "uppercase", borderBottom: `1px solid ${COLORS.border}` }}>
                  {d}
                </div>
                {events
                  .filter((e) => e.day === i)
                  .map((e, j) => (
                    <Sequence key={j} from={36 + i * 6}>
                      <Event ev={e} />
                    </Sequence>
                  ))}
              </div>
            ))}
          </div>
        </div>

        {/* Tasks */}
        <div
          style={{
            flex: 1,
            borderRadius: 22,
            background: COLORS.bgSoft,
            border: `1px solid ${COLORS.borderStrong}`,
            transform: `translateX(${tasksX}px)`,
            opacity: tasksS,
            padding: "26px 28px",
            boxShadow: "0 40px 80px rgba(0,0,0,0.45)",
          }}
        >
          <div style={{ fontSize: 22, fontWeight: 600, letterSpacing: -0.3, marginBottom: 18 }}>Today</div>
          {tasks.map((t, i) => (
            <Sequence key={i} from={50 + i * 8}>
              <TaskRow task={t} />
            </Sequence>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Event: React.FC<{ ev: { top: number; h: number; label: string; color: string } }> = ({ ev }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 200 }, durationInFrames: 22 });
  return (
    <div
      style={{
        position: "absolute",
        top: ev.top,
        left: 8,
        right: 8,
        height: ev.h,
        borderRadius: 8,
        background: `${ev.color}22`,
        borderLeft: `3px solid ${ev.color}`,
        padding: "8px 10px",
        opacity: s,
        transform: `translateY(${interpolate(s, [0, 1], [10, 0])}px)`,
      }}
    >
      <div style={{ fontSize: 11, fontWeight: 600, color: COLORS.text, letterSpacing: -0.2 }}>{ev.label}</div>
    </div>
  );
};

const TaskRow: React.FC<{ task: { text: string; done: boolean } }> = ({ task }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 200 }, durationInFrames: 22 });
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 14,
        padding: "12px 4px",
        borderBottom: `1px solid ${COLORS.border}`,
        opacity: s,
        transform: `translateX(${interpolate(s, [0, 1], [-24, 0])}px)`,
      }}
    >
      <div
        style={{
          width: 22,
          height: 22,
          borderRadius: 6,
          border: `1.5px solid ${task.done ? COLORS.mint : COLORS.border}`,
          background: task.done ? COLORS.mint : "transparent",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {task.done && (
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
            <path d="M5 12l5 5L20 7" stroke={COLORS.bg} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </div>
      <span
        style={{
          fontSize: 16,
          color: task.done ? COLORS.textDim : COLORS.text,
          textDecoration: task.done ? "line-through" : "none",
          fontWeight: 500,
        }}
      >
        {task.text}
      </span>
    </div>
  );
};
