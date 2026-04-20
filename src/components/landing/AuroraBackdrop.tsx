/**
 * AuroraBackdrop — inky monochrome cloud field inspired by a heavy graphite
 * smoke print. Two dominant dark forms, lots of bright negative space, and
 * a strong film-grain finish.
 *
 * All animation is driven by keyframes defined in index.css.
 */
export const AuroraBackdrop = () => {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-background"
    >
      {/* Primary graphite cloud — dark core anchored left, soft falloff drifts into center-right */}
      <div
        className="aurora-blob animate-aurora-1 -top-[15%] -left-[5%] h-[140vmax] w-[150vmax]"
        style={{
          background:
            "radial-gradient(ellipse 60% 60% at 30% 40%, hsl(0 0% 0% / 0.95), hsl(0 0% 0% / 0.72) 20%, hsl(0 0% 0% / 0.42) 38%, hsl(0 0% 0% / 0.22) 55%, hsl(0 0% 0% / 0.10) 72%, hsl(0 0% 0% / 0.03) 88%, transparent 100%)",
          filter: "blur(10px)",
        }}
      />

      {/* Secondary smoke pocket — extends the cloud down and slightly right */}
      <div
        className="aurora-blob animate-aurora-3 top-[40%] left-[5%] h-[100vmax] w-[110vmax]"
        style={{
          background:
            "radial-gradient(ellipse 55% 55% at 35% 50%, hsl(0 0% 0% / 0.70), hsl(0 0% 0% / 0.38) 26%, hsl(0 0% 0% / 0.18) 48%, hsl(0 0% 0% / 0.06) 70%, hsl(0 0% 0% / 0.02) 85%, transparent 100%)",
          filter: "blur(12px)",
        }}
      />

      {/* Faint silver echo on the right — keeps the bright side from feeling empty */}
      <div
        className="aurora-blob animate-aurora-2 top-[20%] -right-[30%] h-[60vmax] w-[60vmax]"
        style={{
          background:
            "radial-gradient(circle at 50% 50%, hsl(0 0% 0% / 0.10), hsl(0 0% 0% / 0.03) 50%, transparent 78%)",
        }}
      />

      {/* Subtle brushed streaks for metallic anisotropy */}
      <div className="aurora-brushed" />
    </div>
  );
};
