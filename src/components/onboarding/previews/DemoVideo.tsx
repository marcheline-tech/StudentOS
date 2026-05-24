import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

type Props = {
  /** Imported .asset.json from the videogen tool */
  src: { url: string };
  /** Visible label kept for screen readers / fallback */
  label: string;
};

/**
 * Lightweight video player for tour clips. Auto-plays muted on mount (which
 * is when the slide becomes visible — each preview is its own lazy chunk),
 * loops silently, and exposes a play/pause toggle and replay button.
 */
const DemoVideo = ({ src, label }: Props) => {
  const ref = useRef<HTMLVideoElement>(null);
  const reducedMotion = usePrefersReducedMotion();
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(!reducedMotion);
  const [progress, setProgress] = useState(0);

  // Auto-play on mount unless the user prefers reduced motion.
  // In reduced-motion mode we pause on the first frame so users can opt-in.
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (reducedMotion) {
      v.pause();
      setPlaying(false);
      return;
    }
    const tryPlay = () => v.play().catch(() => setPlaying(false));
    if (v.readyState >= 2) tryPlay();
    else v.addEventListener("canplay", tryPlay, { once: true });
    return () => v.removeEventListener("canplay", tryPlay);
  }, [reducedMotion]);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) {
      v.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    } else {
      v.pause();
      setPlaying(false);
    }
  };

  const replay = () => {
    const v = ref.current;
    if (!v) return;
    v.currentTime = 0;
    v.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
  };

  return (
    <div className="group relative h-full w-full overflow-hidden rounded-2xl bg-foreground/[0.04] border border-border/60">
      {!ready && (
        <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-foreground/[0.06] to-foreground/[0.02]" />
      )}
      <video
        ref={ref}
        src={src.url}
        muted
        loop={!reducedMotion}
        autoPlay={!reducedMotion}
        playsInline
        preload={reducedMotion ? "metadata" : "auto"}
        aria-label={label}
        onLoadedData={() => setReady(true)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(e) => {
          const v = e.currentTarget;
          if (v.duration > 0) setProgress((v.currentTime / v.duration) * 100);
        }}
        onClick={toggle}
        className="h-full w-full object-cover cursor-pointer"
      />

      {/* Paused overlay — big play affordance */}
      {ready && !playing && (
        <button
          type="button"
          onClick={toggle}
          aria-label="Play demo"
          className="absolute inset-0 grid place-items-center bg-background/30 backdrop-blur-sm animate-fade-in"
        >
          <span className="h-14 w-14 rounded-full bg-foreground text-background grid place-items-center shadow-xl">
            <Play className="h-6 w-6 translate-x-0.5" fill="currentColor" />
          </span>
        </button>
      )}

      {/* Controls bar — always visible on touch, fades in on hover for mouse */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 p-3 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
        <div className="pointer-events-auto flex items-center gap-2 rounded-full bg-background/80 backdrop-blur border border-border/60 px-2 py-1.5 shadow-lg">
          <button
            type="button"
            onClick={toggle}
            aria-label={playing ? "Pause demo" : "Play demo"}
            className="h-7 w-7 rounded-full bg-foreground text-background grid place-items-center hover:opacity-90 transition"
          >
            {playing ? <Pause className="h-3.5 w-3.5" fill="currentColor" /> : <Play className="h-3.5 w-3.5 translate-x-[1px]" fill="currentColor" />}
          </button>

          {/* Progress rail */}
          <div className="flex-1 h-1 rounded-full bg-foreground/15 overflow-hidden">
            <div
              className="h-full bg-foreground transition-[width] duration-150 ease-linear"
              style={{ width: `${progress}%` }}
            />
          </div>

          <button
            type="button"
            onClick={replay}
            aria-label="Replay demo"
            className="h-7 px-2.5 rounded-full bg-foreground/[0.06] hover:bg-foreground/[0.12] text-foreground grid grid-flow-col items-center gap-1 text-[11px] font-medium transition"
          >
            <RotateCcw className="h-3 w-3" />
            Replay
          </button>
        </div>
      </div>
    </div>
  );
};

export default DemoVideo;
