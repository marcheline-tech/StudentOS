import { useEffect, useRef, useState } from "react";

type Props = {
  /** Imported .asset.json from the videogen tool */
  src: { url: string };
  /** Visible label kept for screen readers / fallback */
  label: string;
};

/**
 * Lightweight video player for tour clips. Auto-plays muted on mount (which
 * is when the slide becomes visible — each preview is its own lazy chunk),
 * loops silently, and falls back to a soft gradient while loading.
 */
const DemoVideo = ({ src, label }: Props) => {
  const ref = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const tryPlay = () => v.play().catch(() => { /* autoplay blocked → user can press play */ });
    if (v.readyState >= 2) tryPlay();
    v.addEventListener("canplay", tryPlay, { once: true });
    return () => v.removeEventListener("canplay", tryPlay);
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden rounded-2xl bg-foreground/[0.04] border border-border/60">
      {!ready && (
        <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-foreground/[0.06] to-foreground/[0.02]" />
      )}
      <video
        ref={ref}
        src={src.url}
        muted
        loop
        autoPlay
        playsInline
        preload="auto"
        aria-label={label}
        onLoadedData={() => setReady(true)}
        className="h-full w-full object-cover"
      />
    </div>
  );
};

export default DemoVideo;
