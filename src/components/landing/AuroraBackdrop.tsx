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
      {/* Primary graphite cloud — top-left, dense and dark */}
      <div
        className="aurora-blob animate-aurora-1 -top-[25%] -left-[20%] h-[95vmax] w-[95vmax]"
        style={{
          background:
            "radial-gradient(circle at 38% 35%, hsl(var(--foreground) / 0.55), hsl(var(--foreground) / 0.28) 28%, hsl(var(--foreground) / 0.10) 50%, transparent 72%)",
        }}
      />

      {/* Secondary graphite cloud — bottom-center, slightly softer */}
      <div
        className="aurora-blob animate-aurora-3 top-[35%] left-[15%] h-[80vmax] w-[80vmax]"
        style={{
          background:
            "radial-gradient(circle at 50% 50%, hsl(var(--foreground) / 0.45), hsl(var(--foreground) / 0.18) 32%, hsl(var(--foreground) / 0.06) 55%, transparent 75%)",
        }}
      />

      {/* Faint silver echo on the right — keeps the bright side from feeling empty */}
      <div
        className="aurora-blob animate-aurora-2 top-[20%] -right-[25%] h-[70vmax] w-[70vmax]"
        style={{
          background:
            "radial-gradient(circle at 50% 50%, hsl(var(--foreground) / 0.10), hsl(var(--foreground) / 0.03) 50%, transparent 75%)",
        }}
      />

      {/* Heavy film grain — the defining "printed" texture */}
      <div className="aurora-grain" />

      {/* Subtle brushed streaks for metallic anisotropy */}
      <div className="aurora-brushed" />
    </div>
  );
};
