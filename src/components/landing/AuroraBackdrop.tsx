/**
 * AuroraBackdrop — hyped-up monochrome blob field that lives behind the
 * landing page. Pure CSS, no images, no JS animation loops.
 *
 * Tones: platinum, silver, graphite, diamond — strictly monochrome but with
 * enough luminosity contrast to give translucent cards something rich to
 * bleed through. All animation is driven by keyframes defined in index.css.
 */
export const AuroraBackdrop = () => {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      {/* Base wash — soft top glow that anchors the whole field */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_-10%,hsl(var(--foreground)/0.06),transparent_55%)]" />

      {/* Blob 1 — platinum, top-left */}
      <div
        className="aurora-blob animate-aurora-1 -top-[20%] -left-[15%] h-[70vmax] w-[70vmax]"
        style={{
          background:
            "radial-gradient(circle at 30% 30%, hsl(var(--foreground) / 0.18), hsl(var(--foreground) / 0.06) 45%, transparent 70%)",
        }}
      />

      {/* Blob 2 — silver, right side */}
      <div
        className="aurora-blob animate-aurora-2 top-[10%] -right-[20%] h-[80vmax] w-[80vmax]"
        style={{
          background:
            "radial-gradient(circle at 60% 50%, hsl(var(--foreground) / 0.14), hsl(var(--foreground) / 0.04) 50%, transparent 72%)",
        }}
      />

      {/* Blob 3 — graphite, bottom center */}
      <div
        className="aurora-blob animate-aurora-3 -bottom-[25%] left-[10%] h-[85vmax] w-[85vmax]"
        style={{
          background:
            "radial-gradient(circle at 50% 50%, hsl(var(--foreground) / 0.20), hsl(var(--foreground) / 0.05) 45%, transparent 70%)",
        }}
      />

      {/* Blob 4 — diamond highlight, mid-right */}
      <div
        className="aurora-blob animate-aurora-4 top-[55%] right-[5%] h-[55vmax] w-[55vmax]"
        style={{
          background:
            "radial-gradient(circle at 40% 40%, hsl(var(--foreground) / 0.12), hsl(var(--foreground) / 0.03) 50%, transparent 75%)",
        }}
      />

      {/* Subtle conic shimmer — adds a metallic, "platinum" rotation */}
      <div className="aurora-shimmer" />

      {/* Brushed platinum grain — fine noise + horizontal anisotropy on top */}
      <div className="aurora-grain" />
      <div className="aurora-brushed" />

      {/* Top + bottom vignette so the field melts into the page edges */}
      <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-background to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-background to-transparent" />
    </div>
  );
};
