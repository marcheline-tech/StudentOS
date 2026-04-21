/**
 * Soft white-to-transparent radial veil used behind section headings to keep
 * copy crisp over the darker animated blob backdrop. Hidden in dark mode where
 * the blobs already sit on a black canvas.
 */
export const HeadingVeil = ({
  width = "min(720px, 92%)",
  height = 280,
  topOffset = -20,
}: {
  width?: string;
  height?: number;
  topOffset?: number;
}) => (
  <div
    aria-hidden
    className="pointer-events-none absolute left-1/2 -translate-x-1/2 -z-10 dark:hidden"
    style={{
      top: topOffset,
      width,
      height,
      background:
        "radial-gradient(ellipse 60% 55% at 50% 45%, hsl(var(--background) / 0.78), hsl(var(--background) / 0.45) 55%, transparent 80%)",
      filter: "blur(8px)",
    }}
  />
);
