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
        className="aurora-blob animate-aurora-1 -top-[15%] -left-[10%] h-[120vmax] w-[110vmax]"
        style={{
          background:
            "radial-gradient(ellipse 55% 60% at 35% 38%, hsl(0 0% 0% / 0.95), hsl(0 0% 0% / 0.75) 22%, hsl(0 0% 0% / 0.45) 38%, hsl(0 0% 0% / 0.18) 55%, transparent 75%)",
        }}
      />

      {/* Secondary smoke pocket — extends the cloud down into the lower-left */}
      <div
        className="aurora-blob animate-aurora-3 top-[40%] -left-[5%] h-[85vmax] w-[80vmax]"
        style={{
          background:
            "radial-gradient(circle at 45% 50%, hsl(0 0% 0% / 0.75), hsl(0 0% 0% / 0.40) 28%, hsl(0 0% 0% / 0.14) 50%, transparent 72%)",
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

      {/* Heavy film grain — the defining "printed" texture */}
      <div className="aurora-grain" />

      {/* Subtle brushed streaks for metallic anisotropy */}
      <div className="aurora-brushed" />
    </div>
  );
};
