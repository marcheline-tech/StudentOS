// Multi-step setup wizard for a new AI Study Plan.
// Steps: Exam date → Subjects → Topics (optional) → Daily minutes →
// Intensity → Study days → Generate.
import { useState } from "react";
import { format } from "date-fns";
import { CalendarIcon, Loader2, Plus, X, ArrowRight, ArrowLeft, Sparkles, Crown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import {
  createPlan,
  DOW_LABEL,
  INTENSITY_LABEL,
  type Intensity,
  type GenInput,
} from "@/lib/studyPlan";
import { AILimitError } from "@/lib/aiInvoke";
import {
  hasUsedTrialPlan,
  markTrialPlanPromptShown,
  markTrialPlanUsed,
  maybeShowUpgrade,
  trialPlanPromptShown,
} from "@/lib/upgradeTriggers";

type Props = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onCreated: (planId: string) => void;
};

export function PlanWizard({ open, onOpenChange, onCreated }: Props) {
  const { user, profile } = useAuth();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);

  const isPremium =
    !!profile?.is_premium ||
    (!!profile?.premium_until &&
      new Date(profile.premium_until).getTime() > Date.now());
  const isTrial = !isPremium && !hasUsedTrialPlan();

  const [examDate, setExamDate] = useState<Date | undefined>();
  const [subjectDraft, setSubjectDraft] = useState("");
  const [subjects, setSubjects] = useState<string[]>([]);
  const [topics, setTopics] = useState<Record<string, string[]>>({});
  const [topicDrafts, setTopicDrafts] = useState<Record<string, string>>({});
  const [dailyMinutes, setDailyMinutes] = useState(60);
  const [intensity, setIntensity] = useState<Intensity>("balanced");
  const [studyDays, setStudyDays] = useState<number[]>([1, 2, 3, 4, 5]);

  const reset = () => {
    setStep(0);
    setExamDate(undefined);
    setSubjectDraft("");
    setSubjects([]);
    setTopics({});
    setTopicDrafts({});
    setDailyMinutes(60);
    setIntensity("balanced");
    setStudyDays([1, 2, 3, 4, 5]);
  };

  const close = (v: boolean) => {
    if (!v) reset();
    onOpenChange(v);
  };

  const addSubject = () => {
    const s = subjectDraft.trim();
    if (!s || subjects.includes(s)) return;
    setSubjects((x) => [...x, s]);
    setSubjectDraft("");
  };
  const removeSubject = (s: string) => {
    setSubjects((x) => x.filter((y) => y !== s));
    setTopics((t) => {
      const next = { ...t };
      delete next[s];
      return next;
    });
  };
  const addTopic = (subj: string) => {
    const v = (topicDrafts[subj] ?? "").trim();
    if (!v) return;
    setTopics((t) => ({ ...t, [subj]: [...(t[subj] ?? []), v] }));
    setTopicDrafts((d) => ({ ...d, [subj]: "" }));
  };
  const removeTopic = (subj: string, topic: string) => {
    setTopics((t) => ({ ...t, [subj]: (t[subj] ?? []).filter((x) => x !== topic) }));
  };
  const toggleDay = (d: number) => {
    setStudyDays((arr) => (arr.includes(d) ? arr.filter((x) => x !== d) : [...arr, d].sort()));
  };

  const canNext = (): boolean => {
    if (step === 0) return !!examDate && examDate > new Date();
    if (step === 1) return subjects.length > 0;
    if (step === 2) return true; // topics optional
    if (step === 3) return dailyMinutes >= 10;
    if (step === 4) return true;
    if (step === 5) return studyDays.length > 0;
    return true;
  };

  const submit = async () => {
    if (!user || !examDate) return;
    setBusy(true);
    try {
      const input: GenInput = {
        exam_date: format(examDate, "yyyy-MM-dd"),
        subjects,
        topics,
        daily_minutes: dailyMinutes,
        intensity,
        study_days: studyDays,
      };
      const id = await createPlan(user.id, input);
      const wasTrial = isTrial;
      if (wasTrial) markTrialPlanUsed();
      toast.success("Study plan ready! 🎯");
      close(false);
      onCreated(id);
      // After the trial plan is generated, surface a soft "you used your free
      // Smart Plan — unlock unlimited" upgrade prompt (one-time).
      if (wasTrial && !trialPlanPromptShown()) {
        markTrialPlanPromptShown();
        setTimeout(() => {
          maybeShowUpgrade({ variant: "trial_used" });
        }, 1200);
      }
    } catch (e) {
      if (e instanceof AILimitError) {
        // Upgrade modal already shown by invokeAI
        close(false);
      } else {
        const msg = e instanceof Error ? e.message : "Failed to generate plan";
        toast.error(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4" /> New AI Study Plan
            {isTrial && (
              <span className="ml-1 inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary-soft text-primary text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5">
                <Crown className="h-2.5 w-2.5" /> Free trial
              </span>
            )}
          </DialogTitle>
          {isTrial && (
            <p className="text-[11px] text-muted-foreground mt-1">
              Premium feature — your first Smart Plan is free.
            </p>
          )}
        </DialogHeader>

        {/* Stepper */}
        <div className="flex items-center gap-1.5 mt-1">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className={cn(
                "h-1 flex-1 rounded-full transition-colors",
                i <= step ? "bg-foreground" : "bg-muted",
              )}
            />
          ))}
        </div>

        <div className="mt-2 min-h-[260px]">
          {step === 0 && (
            <div className="space-y-3">
              <Label className="text-sm">When is your exam?</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn("w-full justify-start text-left font-normal", !examDate && "text-muted-foreground")}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {examDate ? format(examDate, "PPP") : "Pick exam date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={examDate}
                    onSelect={setExamDate}
                    disabled={(d) => d <= new Date(new Date().setHours(0, 0, 0, 0))}
                    initialFocus
                    className={cn("p-3 pointer-events-auto")}
                  />
                </PopoverContent>
              </Popover>
              <p className="text-xs text-muted-foreground">
                Your plan will run from today until this date.
              </p>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-3">
              <Label className="text-sm">What subjects are you studying?</Label>
              <div className="flex gap-2">
                <Input
                  placeholder="e.g. Biology"
                  value={subjectDraft}
                  onChange={(e) => setSubjectDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addSubject();
                    }
                  }}
                />
                <Button type="button" variant="secondary" onClick={addSubject}>
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {subjects.map((s) => (
                  <Badge key={s} variant="secondary" className="gap-1.5 pr-1">
                    {s}
                    <button
                      onClick={() => removeSubject(s)}
                      className="rounded-full hover:bg-background/60 p-0.5"
                      aria-label={`Remove ${s}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
                {subjects.length === 0 && (
                  <p className="text-xs text-muted-foreground">No subjects yet.</p>
                )}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3 max-h-[280px] overflow-y-auto pr-1">
              <Label className="text-sm">Topics per subject (optional)</Label>
              {subjects.map((subj) => (
                <div key={subj} className="rounded-lg border border-border/60 p-3">
                  <div className="text-sm font-medium mb-2">{subj}</div>
                  <div className="flex gap-2">
                    <Input
                      placeholder="Add a topic"
                      value={topicDrafts[subj] ?? ""}
                      onChange={(e) =>
                        setTopicDrafts((d) => ({ ...d, [subj]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addTopic(subj);
                        }
                      }}
                    />
                    <Button type="button" variant="secondary" size="sm" onClick={() => addTopic(subj)}>
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {(topics[subj] ?? []).map((t) => (
                      <Badge key={t} variant="outline" className="gap-1 pr-1 text-xs">
                        {t}
                        <button
                          onClick={() => removeTopic(subj, t)}
                          className="rounded-full hover:bg-background/60 p-0.5"
                        >
                          <X className="h-2.5 w-2.5" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="flex items-baseline justify-between">
                <Label className="text-sm">Daily study time</Label>
                <span className="font-mono text-sm">{dailyMinutes} min</span>
              </div>
              <Slider
                min={15}
                max={240}
                step={15}
                value={[dailyMinutes]}
                onValueChange={(v) => setDailyMinutes(v[0])}
              />
              <p className="text-xs text-muted-foreground">
                Roughly how long you can realistically study on a typical day.
              </p>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-3">
              <Label className="text-sm">Study intensity</Label>
              <div className="grid grid-cols-3 gap-2">
                {(["light", "balanced", "intensive"] as Intensity[]).map((i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setIntensity(i)}
                    className={cn(
                      "rounded-xl border p-3 text-sm text-left transition-all",
                      intensity === i
                        ? "border-foreground bg-foreground text-background"
                        : "border-border/60 hover:border-foreground/40",
                    )}
                  >
                    <div className="font-medium">{INTENSITY_LABEL[i]}</div>
                    <div
                      className={cn(
                        "text-[11px] mt-0.5",
                        intensity === i ? "text-background/70" : "text-muted-foreground",
                      )}
                    >
                      {i === "light" && "Gentle pace"}
                      {i === "balanced" && "Most students"}
                      {i === "intensive" && "Cram-friendly"}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-3">
              <Label className="text-sm">Preferred study days</Label>
              <div className="grid grid-cols-7 gap-1.5">
                {DOW_LABEL.map((d, i) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleDay(i)}
                    className={cn(
                      "rounded-lg border py-2 text-xs font-medium transition-all",
                      studyDays.includes(i)
                        ? "border-foreground bg-foreground text-background"
                        : "border-border/60 hover:border-foreground/40 text-muted-foreground",
                    )}
                  >
                    {d}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                The AI won't schedule sessions on the days you turn off.
              </p>
            </div>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          <Button
            variant="ghost"
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            disabled={step === 0 || busy}
          >
            <ArrowLeft className="h-4 w-4 mr-1" /> Back
          </Button>
          {step < 5 ? (
            <Button onClick={() => setStep((s) => s + 1)} disabled={!canNext() || busy}>
              Next <ArrowRight className="h-4 w-4 ml-1" />
            </Button>
          ) : (
            <Button onClick={submit} disabled={!canNext() || busy}>
              {busy ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Sparkles className="h-4 w-4 mr-1" />}
              {busy ? "Generating…" : "Generate plan"}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
