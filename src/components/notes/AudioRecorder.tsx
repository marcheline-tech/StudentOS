import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Mic, Square, Trash2, Play, Pause } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";

type Props = {
  onRecorded: (file: File | null) => void;
  maxBytes: number;
  maxLabel: string;
};

const pickMime = (): string | undefined => {
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ];
  for (const m of candidates) {
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported?.(m)) return m;
  }
  return undefined;
};

const fmt = (s: number) => {
  const m = Math.floor(s / 60).toString().padStart(2, "0");
  const ss = Math.floor(s % 60).toString().padStart(2, "0");
  return `${m}:${ss}`;
};

export const AudioRecorder = ({ onRecorded, maxBytes, maxLabel }: Props) => {
  const { t } = useTranslation();
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);

  const mediaRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const tickRef = useRef<number | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      stopStream();
      stopVisualizer();
      if (tickRef.current) window.clearInterval(tickRef.current);
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopVisualizer = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    try { sourceRef.current?.disconnect(); } catch { /* noop */ }
    try { analyserRef.current?.disconnect(); } catch { /* noop */ }
    sourceRef.current = null;
    analyserRef.current = null;
    if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
      audioCtxRef.current.close().catch(() => { /* noop */ });
    }
    audioCtxRef.current = null;
  };

  const getAccent = () => {
    if (typeof window === "undefined") return "hsl(240, 80%, 60%)";
    const v = getComputedStyle(document.documentElement).getPropertyValue("--primary").trim();
    return v ? `hsl(${v})` : "hsl(240, 80%, 60%)";
  };

  const startVisualizer = (stream: MediaStream) => {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.85;
    source.connect(analyser);

    audioCtxRef.current = ctx;
    sourceRef.current = source;
    analyserRef.current = analyser;

    const data = new Uint8Array(analyser.fftSize);
    const accent = getAccent();

    const draw = () => {
      const canvas = canvasRef.current;
      const a = analyserRef.current;
      if (!canvas || !a) {
        rafRef.current = requestAnimationFrame(draw);
        return;
      }
      const dpr = window.devicePixelRatio || 1;
      const cssW = canvas.clientWidth;
      const cssH = canvas.clientHeight;
      if (canvas.width !== cssW * dpr || canvas.height !== cssH * dpr) {
        canvas.width = cssW * dpr;
        canvas.height = cssH * dpr;
      }
      const g = canvas.getContext("2d");
      if (!g) {
        rafRef.current = requestAnimationFrame(draw);
        return;
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, cssW, cssH);

      a.getByteTimeDomainData(data);

      const bars = Math.max(24, Math.floor(cssW / 6));
      const step = Math.floor(data.length / bars);
      const barW = (cssW / bars) * 0.6;
      const gap = (cssW / bars) * 0.4;
      const mid = cssH / 2;

      g.fillStyle = accent;
      for (let i = 0; i < bars; i++) {
        let peak = 0;
        for (let j = 0; j < step; j++) {
          const v = Math.abs(data[i * step + j] - 128) / 128;
          if (v > peak) peak = v;
        }
        const h = Math.max(2, peak * cssH * 0.9);
        const x = i * (barW + gap);
        const y = mid - h / 2;
        const r = Math.min(barW / 2, 3);
        g.beginPath();
        g.moveTo(x + r, y);
        g.lineTo(x + barW - r, y);
        g.quadraticCurveTo(x + barW, y, x + barW, y + r);
        g.lineTo(x + barW, y + h - r);
        g.quadraticCurveTo(x + barW, y + h, x + barW - r, y + h);
        g.lineTo(x + r, y + h);
        g.quadraticCurveTo(x, y + h, x, y + h - r);
        g.lineTo(x, y + r);
        g.quadraticCurveTo(x, y, x + r, y);
        g.closePath();
        g.fill();
      }

      rafRef.current = requestAnimationFrame(draw);
    };
    rafRef.current = requestAnimationFrame(draw);
  };

  const stopStream = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const start = async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        toast.error(t("pages.notes.audioRecorder.notSupported"));
        return;
      }
      if (blobUrl) {
        URL.revokeObjectURL(blobUrl);
        setBlobUrl(null);
      }
      onRecorded(null);

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mime = pickMime();
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      chunksRef.current = [];
      rec.ondataavailable = (e) => {
        if (e.data && e.data.size) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        const type = rec.mimeType || mime || "audio/webm";
        const blob = new Blob(chunksRef.current, { type });
        if (blob.size > maxBytes) {
          toast.error(t("pages.notes.audioRecorder.tooLarge", { label: maxLabel }));
          stopStream();
          return;
        }
        const ext =
          type.includes("mp4") ? "m4a" :
          type.includes("ogg") ? "ogg" :
          "webm";
        const file = new File([blob], `voice-note-${Date.now()}.${ext}`, { type });
        const url = URL.createObjectURL(blob);
        setBlobUrl(url);
        onRecorded(file);
        stopStream();
      };

      mediaRef.current = rec;
      rec.start(250);
      startVisualizer(stream);
      setRecording(true);
      setSeconds(0);
      tickRef.current = window.setInterval(() => {
        setSeconds((s) => s + 1);
      }, 1000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t("pages.notes.audioRecorder.micDenied");
      toast.error(msg);
      stopStream();
    }
  };

  const stop = () => {
    if (tickRef.current) {
      window.clearInterval(tickRef.current);
      tickRef.current = null;
    }
    stopVisualizer();
    setRecording(false);
    try {
      mediaRef.current?.state !== "inactive" && mediaRef.current?.stop();
    } catch {
      // ignore
    }
  };

  const discard = () => {
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    setBlobUrl(null);
    setSeconds(0);
    setPlaying(false);
    onRecorded(null);
  };

  const togglePlay = () => {
    const el = audioElRef.current;
    if (!el) return;
    if (el.paused) {
      el.play();
      setPlaying(true);
    } else {
      el.pause();
      setPlaying(false);
    }
  };

  return (
    <div className="rounded-xl border border-dashed border-border bg-secondary/40 p-6 text-center">
      {!blobUrl ? (
        <>
          <div className="flex items-center justify-center">
            {recording ? (
              <div className="w-full h-20 rounded-xl bg-background/60 px-3 flex items-center">
                <canvas ref={canvasRef} className="w-full h-full block" aria-label={t("pages.notes.audioRecorder.liveWaveform")} />
              </div>
            ) : (
              <div className="h-14 w-14 rounded-full flex items-center justify-center bg-background">
                <Mic className="h-6 w-6 text-muted-foreground" />
              </div>
            )}
          </div>
          <div className="mt-3 font-mono text-2xl tabular-nums">{fmt(seconds)}</div>
          <div className="text-xs text-muted-foreground mt-1">
            {recording ? t("pages.notes.audioRecorder.recording") : t("pages.notes.audioRecorder.tapToStart", { label: maxLabel })}
          </div>
          <div className="mt-4 flex justify-center gap-2">
            {!recording ? (
              <Button type="button" onClick={start} className="rounded-full">
                <Mic className="h-4 w-4 mr-1.5" /> {t("pages.notes.audioRecorder.record")}
              </Button>
            ) : (
              <Button type="button" onClick={stop} variant="destructive" className="rounded-full">
                <Square className="h-4 w-4 mr-1.5" /> {t("pages.notes.audioRecorder.stop")}
              </Button>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="text-sm font-medium">{t("pages.notes.audioRecorder.ready")}</div>
          <div className="text-xs text-muted-foreground mt-1">{t("pages.notes.audioRecorder.captured", { time: fmt(seconds) })}</div>
          <audio
            ref={audioElRef}
            src={blobUrl}
            onEnded={() => setPlaying(false)}
            onPause={() => setPlaying(false)}
            className="hidden"
          />
          <div className="mt-4 flex justify-center gap-2">
            <Button type="button" variant="secondary" onClick={togglePlay} className="rounded-full">
              {playing ? <Pause className="h-4 w-4 mr-1.5" /> : <Play className="h-4 w-4 mr-1.5" />}
              {playing ? t("pages.notes.audioRecorder.pause") : t("pages.notes.audioRecorder.play")}
            </Button>
            <Button type="button" variant="ghost" onClick={discard} className="rounded-full">
              <Trash2 className="h-4 w-4 mr-1.5" /> {t("pages.notes.audioRecorder.discard")}
            </Button>
            <Button type="button" onClick={start} className="rounded-full">
              <Mic className="h-4 w-4 mr-1.5" /> {t("pages.notes.audioRecorder.rerecord")}
            </Button>
          </div>
        </>
      )}
    </div>
  );
};
