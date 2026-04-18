import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Mic, Square, Trash2, Play, Pause } from "lucide-react";
import { toast } from "sonner";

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
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);

  const mediaRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const tickRef = useRef<number | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      stopStream();
      if (tickRef.current) window.clearInterval(tickRef.current);
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stopStream = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const start = async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        toast.error("Recording isn't supported in this browser");
        return;
      }
      // Reset prior recording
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
          toast.error(`Recording too large (${maxLabel} max)`);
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
      setRecording(true);
      setSeconds(0);
      tickRef.current = window.setInterval(() => {
        setSeconds((s) => s + 1);
      }, 1000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Microphone access denied";
      toast.error(msg);
      stopStream();
    }
  };

  const stop = () => {
    if (tickRef.current) {
      window.clearInterval(tickRef.current);
      tickRef.current = null;
    }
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
            <div
              className={`h-14 w-14 rounded-full flex items-center justify-center ${
                recording ? "bg-destructive/15" : "bg-background"
              }`}
            >
              <Mic className={`h-6 w-6 ${recording ? "text-destructive animate-pulse" : "text-muted-foreground"}`} />
            </div>
          </div>
          <div className="mt-3 font-mono text-2xl tabular-nums">{fmt(seconds)}</div>
          <div className="text-xs text-muted-foreground mt-1">
            {recording ? "Recording… tap stop when done" : `Tap record to start · up to ${maxLabel}`}
          </div>
          <div className="mt-4 flex justify-center gap-2">
            {!recording ? (
              <Button type="button" onClick={start} className="rounded-full">
                <Mic className="h-4 w-4 mr-1.5" /> Record
              </Button>
            ) : (
              <Button type="button" onClick={stop} variant="destructive" className="rounded-full">
                <Square className="h-4 w-4 mr-1.5" /> Stop
              </Button>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="text-sm font-medium">Recording ready</div>
          <div className="text-xs text-muted-foreground mt-1">{fmt(seconds)} captured</div>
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
              {playing ? "Pause" : "Play"}
            </Button>
            <Button type="button" variant="ghost" onClick={discard} className="rounded-full">
              <Trash2 className="h-4 w-4 mr-1.5" /> Discard
            </Button>
            <Button type="button" onClick={start} className="rounded-full">
              <Mic className="h-4 w-4 mr-1.5" /> Re-record
            </Button>
          </div>
        </>
      )}
    </div>
  );
};
