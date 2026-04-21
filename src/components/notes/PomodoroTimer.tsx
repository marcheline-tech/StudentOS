import { useEffect, useRef, useState } from "react";
import { Play, Pause, RotateCcw, Settings2, Timer as TimerIcon, Coffee } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { awardXp } from "@/lib/xp";
import { logReviewToday } from "@/lib/streak";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";

type Phase = "work" | "short_break" | "long_break";

type Preset = {
  id: string;
  label: string;
  work: number;
  shortBreak: number;
  longBreak: number;
  cyclesBeforeLong: number;
};

const PRESETS: Preset[] = [
  { id: "classic", label: "Classic 25/5", work: 25, shortBreak: 5, longBreak: 15, cyclesBeforeLong: 4 },
  { id: "long", label: "Long 50/10", work: 50, shortBreak: 10, longBreak: 20, cyclesBeforeLong: 3 },
  { id: "deep", label: "Deep 90/20", work: 90, shortBreak: 20, longBreak: 30, cyclesBeforeLong: 2 },
];

const STORAGE_KEY = "studentos.pomodoro.v1";

type StoredPrefs = {
  presetId: string;
  custom: { work: number; shortBreak: number; longBreak: number; cyclesBeforeLong: number };
};

const loadPrefs = (): StoredPrefs => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as StoredPrefs;
  } catch { /* ignore */ }
  return { presetId: "classic", custom: { work: 25, shortBreak: 5, longBreak: 15, cyclesBeforeLong: 4 } };
};

const savePrefs = (p: StoredPrefs) => {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(p)); } catch { /* ignore */ }
};

const formatTime = (seconds: number): string => {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
};

// Soft beep using WebAudio so we don't need an asset.
const playChime = () => {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.connect(g);
    g.connect(ctx.destination);
    o.type = "sine";
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
    o.start();
    o.stop(ctx.currentTime + 0.65);
    setTimeout(() => ctx.close().catch(() => {}), 1000);
  } catch { /* ignore */ }
};

/**
 * Compact Pomodoro timer mounted in the study workspace header.
 * - Configurable presets (25/5, 50/10, 90/20) + fully custom durations
 * - Auto-advances between work / short break / long break
 * - On completed work cycle: awards XP (+15) and logs to daily_review_log (streak)
 */
export const PomodoroTimer = () => {
  const { t } = useTranslation();
  const presetLabels: Record<string, string> = {
    classic: t("pages.notes.pomodoro.presetClassic"),
    long: t("pages.notes.pomodoro.presetLong"),
    deep: t("pages.notes.pomodoro.presetDeep"),
    custom: t("pages.notes.pomodoro.custom"),
  };
  const [prefs, setPrefs] = useState<StoredPrefs>(() => loadPrefs());
  const preset = prefs.presetId === "custom"
    ? { id: "custom", label: presetLabels.custom, ...prefs.custom }
    : PRESETS.find((p) => p.id === prefs.presetId) ?? PRESETS[0];

  const [phase, setPhase] = useState<Phase>("work");
  const [secondsLeft, setSecondsLeft] = useState(() => preset.work * 60);
  const [running, setRunning] = useState(false);
  const [completedWork, setCompletedWork] = useState(0); // work pomodoros this session
  const tickRef = useRef<number | null>(null);

  // Recalculate duration when preset/phase changes (only when not running, to avoid jumps).
  useEffect(() => {
    if (running) return;
    const dur = phase === "work" ? preset.work : phase === "short_break" ? preset.shortBreak : preset.longBreak;
    setSecondsLeft(dur * 60);
  }, [prefs.presetId, prefs.custom, phase, preset.longBreak, preset.shortBreak, preset.work, running]);

  useEffect(() => {
    if (!running) {
      if (tickRef.current) {
        window.clearInterval(tickRef.current);
        tickRef.current = null;
      }
      return;
    }
    tickRef.current = window.setInterval(() => {
      setSecondsLeft((s) => {
        if (s > 1) return s - 1;
        // Phase complete
        handlePhaseComplete();
        return 0;
      });
    }, 1000);
    return () => {
      if (tickRef.current) {
        window.clearInterval(tickRef.current);
        tickRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  const handlePhaseComplete = async () => {
    playChime();
    if (phase === "work") {
      const next = completedWork + 1;
      setCompletedWork(next);
      // Reward XP + streak credit
      await awardXp("flashcard_good", 15, { table: "pomodoro" });
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) await logReviewToday(user.id);
      } catch { /* ignore */ }
      const goLong = next % preset.cyclesBeforeLong === 0;
      const nextPhase: Phase = goLong ? "long_break" : "short_break";
      const dur = goLong ? preset.longBreak : preset.shortBreak;
      setPhase(nextPhase);
      setSecondsLeft(dur * 60);
      toast.success(t("pages.notes.pomodoro.doneToast", { n: next }), {
        description: goLong
          ? t("pages.notes.pomodoro.longBreakDesc", { minutes: preset.longBreak })
          : t("pages.notes.pomodoro.shortBreakDesc", { minutes: preset.shortBreak }),
      });
    } else {
      setPhase("work");
      setSecondsLeft(preset.work * 60);
      toast(t("pages.notes.pomodoro.breakOver", { minutes: preset.work }), { icon: "🎯" });
    }
  };

  const reset = () => {
    setRunning(false);
    setPhase("work");
    setSecondsLeft(preset.work * 60);
    setCompletedWork(0);
  };

  const totalSec =
    phase === "work" ? preset.work * 60 :
    phase === "short_break" ? preset.shortBreak * 60 :
    preset.longBreak * 60;
  const progress = totalSec > 0 ? 1 - secondsLeft / totalSec : 0;

  const phaseLabel =
    phase === "work" ? t("pages.notes.pomodoro.focus") : phase === "short_break" ? t("pages.notes.pomodoro.shortBreak") : t("pages.notes.pomodoro.longBreak");
  const phaseTone = phase === "work" ? "text-foreground" : "text-emerald-600 dark:text-emerald-400";

  return (
    <div className="flex items-center gap-1.5 rounded-full border border-border/60 bg-background/80 backdrop-blur pl-2 pr-1 py-1">
      {/* Progress ring + time */}
      <div className="relative flex items-center gap-2">
        <div className="relative h-7 w-7">
          <svg viewBox="0 0 36 36" className="h-7 w-7 -rotate-90">
            <circle cx="18" cy="18" r="15" fill="none" className="stroke-foreground/10" strokeWidth="3" />
            <circle
              cx="18" cy="18" r="15" fill="none"
              className={cn("transition-[stroke-dashoffset] duration-500", phase === "work" ? "stroke-foreground" : "stroke-emerald-500")}
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={`${2 * Math.PI * 15}`}
              strokeDashoffset={`${2 * Math.PI * 15 * (1 - progress)}`}
            />
          </svg>
          <div className="absolute inset-0 grid place-items-center">
            {phase === "work" ? (
              <TimerIcon className="h-3 w-3 text-foreground/70" />
            ) : (
              <Coffee className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
            )}
          </div>
        </div>
        <div className="flex flex-col leading-none">
          <span className={cn("text-[10px] font-medium uppercase tracking-wider", phaseTone)}>{phaseLabel}</span>
          <span className="font-mono text-sm font-semibold tabular-nums">{formatTime(secondsLeft)}</span>
        </div>
      </div>

      {/* Controls */}
      <Button
        size="icon"
        variant="ghost"
        className="h-7 w-7 rounded-full"
        onClick={() => setRunning((r) => !r)}
        aria-label={running ? t("pages.notes.pomodoro.pause") : t("pages.notes.pomodoro.start")}
      >
        {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
      </Button>
      <Button
        size="icon"
        variant="ghost"
        className="h-7 w-7 rounded-full"
        onClick={reset}
        aria-label={t("pages.notes.pomodoro.reset")}
      >
        <RotateCcw className="h-3.5 w-3.5" />
      </Button>

      {/* Settings */}
      <Popover>
        <PopoverTrigger asChild>
          <Button size="icon" variant="ghost" className="h-7 w-7 rounded-full" aria-label={t("pages.notes.pomodoro.settingsAria")}>
            <Settings2 className="h-3.5 w-3.5" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-72 p-3">
          <div className="text-[10px] font-medium uppercase tracking-[0.16em] text-muted-foreground font-mono mb-2">
            {t("pages.notes.pomodoro.presets")}
          </div>
          <div className="grid gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  const next = { ...prefs, presetId: p.id };
                  setPrefs(next);
                  savePrefs(next);
                  setRunning(false);
                  setPhase("work");
                  setSecondsLeft(p.work * 60);
                  setCompletedWork(0);
                }}
                className={cn(
                  "w-full text-left rounded-lg border px-3 py-2 text-xs transition-colors",
                  prefs.presetId === p.id
                    ? "border-foreground/30 bg-foreground/5"
                    : "border-border/60 hover:bg-foreground/5",
                )}
              >
                <div className="font-medium text-foreground">{presetLabels[p.id] ?? p.label}</div>
                <div className="text-[11px] text-muted-foreground">
                  {t("pages.notes.pomodoro.presetSummary", { work: p.work, short: p.shortBreak, long: p.longBreak })}
                </div>
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                const next = { ...prefs, presetId: "custom" };
                setPrefs(next);
                savePrefs(next);
              }}
              className={cn(
                "w-full text-left rounded-lg border px-3 py-2 text-xs transition-colors",
                prefs.presetId === "custom"
                  ? "border-foreground/30 bg-foreground/5"
                  : "border-border/60 hover:bg-foreground/5",
              )}
            >
              <div className="font-medium text-foreground">{t("pages.notes.pomodoro.custom")}</div>
              <div className="text-[11px] text-muted-foreground">{t("pages.notes.pomodoro.customDesc")}</div>
            </button>
          </div>

          {prefs.presetId === "custom" && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <CustomField
                label={t("pages.notes.pomodoro.field.focus")}
                value={prefs.custom.work}
                onChange={(v) => {
                  const next = { ...prefs, custom: { ...prefs.custom, work: v } };
                  setPrefs(next); savePrefs(next);
                }}
              />
              <CustomField
                label={t("pages.notes.pomodoro.field.shortBreak")}
                value={prefs.custom.shortBreak}
                onChange={(v) => {
                  const next = { ...prefs, custom: { ...prefs.custom, shortBreak: v } };
                  setPrefs(next); savePrefs(next);
                }}
              />
              <CustomField
                label={t("pages.notes.pomodoro.field.longBreak")}
                value={prefs.custom.longBreak}
                onChange={(v) => {
                  const next = { ...prefs, custom: { ...prefs.custom, longBreak: v } };
                  setPrefs(next); savePrefs(next);
                }}
              />
              <CustomField
                label={t("pages.notes.pomodoro.field.cycles")}
                value={prefs.custom.cyclesBeforeLong}
                min={1}
                max={10}
                onChange={(v) => {
                  const next = { ...prefs, custom: { ...prefs.custom, cyclesBeforeLong: v } };
                  setPrefs(next); savePrefs(next);
                }}
              />
            </div>
          )}

          <div className="mt-3 rounded-lg bg-foreground/5 px-3 py-2 text-[11px] text-muted-foreground">
            {t("pages.notes.pomodoro.completed")} <span className="font-semibold text-foreground">{completedWork}</span>
            <span className="mx-1.5">·</span>
            {t("pages.notes.pomodoro.earnsXp")} <span className="font-semibold text-foreground">+15 XP</span> {t("pages.notes.pomodoro.xpAndStreak")}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
};

const CustomField = ({
  label, value, onChange, min = 1, max = 240,
}: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number }) => (
  <div>
    <Label className="text-[10px] text-muted-foreground">{label}</Label>
    <Input
      type="number"
      value={value}
      min={min}
      max={max}
      onChange={(e) => {
        const n = Math.max(min, Math.min(max, parseInt(e.target.value) || min));
        onChange(n);
      }}
      className="h-8 text-xs mt-1"
    />
  </div>
);
