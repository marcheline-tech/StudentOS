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
      {/* Primary graphite cloud — dominates the left half, near-black core */}
      <div
        className="aurora-blob animate-aurora-1 -top-[15%] -left-[10%] h-[130vmax] w-[125vmax]"
        style={{
          background:
            "radial-gradient(ellipse 55% 60% at 35% 38%, hsl(0 0% 0% / 0.95), hsl(0 0% 0% / 0.72) 24%, hsl(0 0% 0% / 0.40) 42%, hsl(0 0% 0% / 0.18) 60%, hsl(0 0% 0% / 0.06) 78%, transparent 95%)",
          filter: "blur(8px)",
        }}
      />

      {/* Secondary smoke pocket — extends the cloud down into the lower-left */}
      <div
        className="aurora-blob animate-aurora-3 top-[40%] -left-[5%] h-[95vmax] w-[90vmax]"
        style={{
          background:
            "radial-gradient(circle at 45% 50%, hsl(0 0% 0% / 0.70), hsl(0 0% 0% / 0.36) 30%, hsl(0 0% 0% / 0.14) 55%, hsl(0 0% 0% / 0.04) 75%, transparent 92%)",
          filter: "blur(10px)",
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
