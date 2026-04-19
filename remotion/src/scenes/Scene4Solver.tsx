import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, spring, interpolate, Sequence } from "remotion";
import { COLORS } from "../theme";

// SCENE 4 — SOLVER: snap a problem, get a worked solution
export const Scene4Solver: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const labelOp = interpolate(frame, [0, 12], [0, 1], { extrapolateRight: "clamp" });
  const headerS = spring({ frame: frame - 4, fps, config: { damping: 200 }, durationInFrames: 30 });
  const headerY = interpolate(headerS, [0, 1], [40, 0]);

  const camS = spring({ frame: frame - 18, fps, config: { damping: 14, stiffness: 110 }, durationInFrames: 35 });
  const camScale = interpolate(camS, [0, 1], [0.9, 1]);

  const arrowS = spring({ frame: frame - 38, fps, config: { damping: 200 }, durationInFrames: 25 });
  const arrowW = interpolate(arrowS, [0, 1], [0, 90]);

  const ansS = spring({ frame: frame - 46, fps, config: { damping: 200 }, durationInFrames: 30 });
  const ansX = interpolate(ansS, [0, 1], [60, 0]);

  return (
    <AbsoluteFill style={{ padding: "100px 140px" }}>
      <div style={{ opacity: labelOp, fontSize: 16, letterSpacing: 5, textTransform: "uppercase", color: COLORS.textMuted, fontWeight: 500 }}>
        03 · Solver
      </div>
      <div style={{ overflow: "hidden", marginTop: 14 }}>
        <div style={{ transform: `translateY(${headerY}px)`, opacity: headerS, fontSize: 92, fontWeight: 600, letterSpacing: -3, lineHeight: 1 }}>
          Snap. Solve.{" "}
          <span style={{ fontFamily: "Instrument Serif, serif", fontStyle: "italic", color: COLORS.accent }}>
            Understand.
          </span>
        </div>
      </div>

      <div style={{ flex: 1, marginTop: 60, display: "flex", alignItems: "center", justifyContent: "center", gap: 60 }}>
        {/* Camera capture / problem */}
        <div
          style={{
            width: 360,
            height: 460,
            borderRadius: 22,
            background: COLORS.card,
            border: `1px solid ${COLORS.borderStrong}`,
            transform: `scale(${camScale})`,
            opacity: camS,
            padding: 22,
            boxShadow: "0 30px 60px rgba(0,0,0,0.5)",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div style={{ fontSize: 11, color: COLORS.textDim, letterSpacing: 2, textTransform: "uppercase", marginBottom: 16 }}>
            Captured · 2s ago
          </div>
          <div
            style={{
              flex: 1,
              borderRadius: 14,
              background: "linear-gradient(135deg, rgba(255,255,255,0.04), rgba(255,255,255,0.01))",
              border: `1px dashed ${COLORS.border}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 20,
            }}
          >
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: 14, color: COLORS.textMuted, marginBottom: 12 }}>Problem 4 (b)</div>
              <div style={{ fontFamily: "Instrument Serif, serif", fontSize: 56, color: COLORS.text, lineHeight: 1.1 }}>
                ∫ x² eˣ dx
              </div>
            </div>
          </div>
          {/* Camera corners */}
          {[
            { top: 50, left: 30 },
            { top: 50, right: 30 },
            { bottom: 30, left: 30 },
            { bottom: 30, right: 30 },
          ].map((p, i) => (
            <div
              key={i}
              style={{
                position: "absolute",
                width: 22,
                height: 22,
                borderColor: COLORS.accent,
                borderStyle: "solid",
                borderWidth: 0,
                borderTopWidth: p.top !== undefined ? 2 : 0,
                borderBottomWidth: p.bottom !== undefined ? 2 : 0,
                borderLeftWidth: p.left !== undefined ? 2 : 0,
                borderRightWidth: p.right !== undefined ? 2 : 0,
                ...p,
              }}
            />
          ))}
        </div>

        {/* Arrow */}
        <div style={{ display: "flex", alignItems: "center", gap: 6, opacity: arrowS }}>
          <div style={{ height: 1.5, width: arrowW, background: COLORS.accent }} />
          <div style={{ width: 0, height: 0, borderTop: `7px solid transparent`, borderBottom: `7px solid transparent`, borderLeft: `10px solid ${COLORS.accent}` }} />
        </div>

        {/* Solution panel */}
        <div
          style={{
            width: 460,
            minHeight: 360,
            borderRadius: 22,
            background: COLORS.bgSoft,
            border: `1px solid ${COLORS.borderStrong}`,
            transform: `translateX(${ansX}px)`,
            opacity: ansS,
            padding: "32px 34px",
            boxShadow: "0 40px 80px rgba(0,0,0,0.5)",
          }}
        >
          <div style={{ fontSize: 11, color: COLORS.textDim, letterSpacing: 2, textTransform: "uppercase", marginBottom: 14 }}>
            Step-by-step
          </div>
          <Step from={56} text="Use integration by parts twice" />
          <Step from={66} text="Let u = x², dv = eˣ dx" />
          <Step from={76} text="Reduce to ∫ 2x eˣ dx" />
          <div style={{ height: 1, background: COLORS.border, margin: "20px 0" }} />
          <Sequence from={88}>
            <FinalAnswer />
          </Sequence>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const Step: React.FC<{ from: number; text: string }> = ({ from, text }) => (
  <Sequence from={from}>
    <StepInner text={text} />
  </Sequence>
);

const StepInner: React.FC<{ text: string }> = ({ text }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 200 }, durationInFrames: 22 });
  return (
    <div
      style={{
        display: "flex",
        alignItems: "flex-start",
        gap: 12,
        marginBottom: 12,
        opacity: s,
        transform: `translateX(${interpolate(s, [0, 1], [-20, 0])}px)`,
      }}
    >
      <div style={{ width: 6, height: 6, borderRadius: 3, background: COLORS.accent, marginTop: 9 }} />
      <span style={{ fontSize: 17, color: COLORS.textMuted, lineHeight: 1.4 }}>{text}</span>
    </div>
  );
};

const FinalAnswer: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 14, stiffness: 120 }, durationInFrames: 30 });
  return (
    <div style={{ opacity: s, transform: `scale(${interpolate(s, [0, 1], [0.92, 1])})` }}>
      <div style={{ fontSize: 12, color: COLORS.textDim, letterSpacing: 2, textTransform: "uppercase", marginBottom: 6 }}>
        Answer
      </div>
      <div style={{ fontFamily: "Instrument Serif, serif", fontSize: 38, color: COLORS.accent, lineHeight: 1.1 }}>
        eˣ(x² − 2x + 2) + C
      </div>
    </div>
  );
};
