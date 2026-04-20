/**
 * AuroraBackdrop — hyped-up monochrome blob field that lives behind the
 * landing page. Pure CSS + a couple of slow keyframes; no JS, no images.
 *
 * Tones: platinum, silver, graphite, diamond — strictly monochrome but with
 * enough luminosity contrast to give translucent cards something rich to
 * bleed through.
 */
export const AuroraBackdrop = () => {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      {/* Base wash — soft vertical gradient that anchors the whole field */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_-10%,hsl(var(--foreground)/0.06),transparent_55%),linear-gradient(180deg,hsl(var(--background)),hsl(var(--background)))]" />

      {/* Blob 1 — platinum, top-left, drifts slowly */}
      <div
        className="absolute -top-[20%] -left-[15%] h-[70vmax] w-[70vmax] rounded-full opacity-80 blur-[120px] mix-blend-normal animate-aurora-1"
        style={{
          background:
            "radial-gradient(circle at 30% 30%, hsl(var(--foreground) / 0.18), hsl(var(--foreground) / 0.06) 45%, transparent 70%)",
        }}
      />

      {/* Blob 2 — silver, right side */}
      <div
        className="absolute top-[10%] -right-[20%] h-[80vmax] w-[80vmax] rounded-full opacity-70 blur-[140px] animate-aurora-2"
        style={{
          background:
            "radial-gradient(circle at 60% 50%, hsl(var(--foreground) / 0.14), hsl(var(--foreground) / 0.04) 50%, transparent 72%)",
        }}
      />

      {/* Blob 3 — graphite, bottom center */}
      <div
        className="absolute -bottom-[25%] left-[10%] h-[85vmax] w-[85vmax] rounded-full opacity-75 blur-[160px] animate-aurora-3"
        style={{
          background:
            "radial-gradient(circle at 50% 50%, hsl(var(--foreground) / 0.20), hsl(var(--foreground) / 0.05) 45%, transparent 70%)",
        }}
      />

      {/* Blob 4 — diamond highlight, mid-right */}
      <div
        className="absolute top-[55%] right-[5%] h-[55vmax] w-[55vmax] rounded-full opacity-60 blur-[110px] animate-aurora-4"
        style={{
          background:
            "radial-gradient(circle at 40% 40%, hsl(var(--foreground) / 0.12), hsl(var(--foreground) / 0.03) 50%, transparent 75%)",
        }}
      />

      {/* Subtle grain to keep gradients from looking digital */}
      <div className="absolute inset-0 opacity-[0.035] mix-blend-overlay [background-image:url('data:image/svg+xml;utf8,<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"160\" height=\"160\"><filter id=\"n\"><feTurbulence type=\"fractalNoise\" baseFrequency=\"0.9\" numOctaves=\"2\" stitchTiles=\"stitch\"/><feColorMatrix values=\"0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.6 0\"/></filter><rect width=\"100%\" height=\"100%\" filter=\"url(%23n)\"/></svg>')]" />

      {/* Top + bottom vignette so the field melts into the page edges */}
      <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-background to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-background to-transparent" />
    </div>
  );
};
