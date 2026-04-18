import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  Sparkles, Loader2, RotateCw, ChevronLeft, ChevronRight,
  Check, X, Eye, EyeOff, Layers, ListChecks, MessageSquare,
} from "lucide-react";

type Mode = "flashcards" | "mcq" | "open";

type Flashcard = { front: string; back: string };
type MCQ = { question: string; options: string[]; correctIndex: number; explanation: string };
type Open = { question: string; answer: string };

type StudyData =
  | { mode: "flashcards"; data: { cards?: Flashcard[] } }
  | { mode: "mcq"; data: { questions?: MCQ[] } }
  | { mode: "open"; data: { questions?: Open[] } };

export const StudySet = ({ noteId, hasSummary }: { noteId: string; hasSummary: boolean }) => {
  const [mode, setMode] = useState<Mode>("flashcards");
  const [loading, setLoading] = useState<Mode | null>(null);
  const [result, setResult] = useState<Record<Mode, StudyData | null>>({
    flashcards: null, mcq: null, open: null,
  });

  const generate = async (m: Mode) => {
    setLoading(m);
    try {
      const { data, error } = await supabase.functions.invoke("generate-study-set", {
        body: { noteId, mode: m, count: m === "flashcards" ? 8 : 6 },
      });
      if (error) throw error;
      setResult((prev) => ({ ...prev, [m]: data as StudyData }));
      toast.success("Study set ready ✨");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to generate";
      toast.error(msg);
    } finally {
      setLoading(null);
    }
  };

  const Empty = ({ m, label }: { m: Mode; label: string }) => (
    <div className="rounded-xl border border-dashed border-border p-8 text-center">
      <div className="h-10 w-10 rounded-xl bg-secondary text-foreground/70 grid place-items-center mx-auto">
        {m === "flashcards" ? <Layers className="h-4 w-4" /> :
         m === "mcq" ? <ListChecks className="h-4 w-4" /> :
         <MessageSquare className="h-4 w-4" />}
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        {hasSummary ? `Generate ${label} from this note.` : "Summarize the note first to enable study mode."}
      </p>
      <Button
        className="mt-4 rounded-full shadow-soft"
        disabled={!hasSummary || loading === m}
        onClick={() => generate(m)}
      >
        {loading === m ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Sparkles className="h-4 w-4 mr-1.5" />}
        Generate {label}
      </Button>
    </div>
  );

  return (
    <div className="mt-8">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Study mode</h3>
      </div>

      <Tabs value={mode} onValueChange={(v) => setMode(v as Mode)} className="mt-3">
        <TabsList className="rounded-full">
          <TabsTrigger value="flashcards" className="rounded-full"><Layers className="h-3.5 w-3.5 mr-1.5" />Flashcards</TabsTrigger>
          <TabsTrigger value="mcq" className="rounded-full"><ListChecks className="h-3.5 w-3.5 mr-1.5" />Multiple choice</TabsTrigger>
          <TabsTrigger value="open" className="rounded-full"><MessageSquare className="h-3.5 w-3.5 mr-1.5" />Open-ended</TabsTrigger>
        </TabsList>

        <TabsContent value="flashcards" className="mt-4">
          {result.flashcards?.data?.cards?.length
            ? <Flashcards cards={result.flashcards.data.cards} onRegen={() => generate("flashcards")} regenerating={loading === "flashcards"} />
            : <Empty m="flashcards" label="flashcards" />}
        </TabsContent>

        <TabsContent value="mcq" className="mt-4">
          {result.mcq?.data?.questions?.length
            ? <MCQQuiz questions={result.mcq.data.questions} onRegen={() => generate("mcq")} regenerating={loading === "mcq"} />
            : <Empty m="mcq" label="multiple-choice questions" />}
        </TabsContent>

        <TabsContent value="open" className="mt-4">
          {result.open?.data?.questions?.length
            ? <OpenList questions={result.open.data.questions} onRegen={() => generate("open")} regenerating={loading === "open"} />
            : <Empty m="open" label="open-ended questions" />}
        </TabsContent>
      </Tabs>
    </div>
  );
};

/* ---------- Flashcards ---------- */
const Flashcards = ({ cards, onRegen, regenerating }: { cards: Flashcard[]; onRegen: () => void; regenerating: boolean }) => {
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const card = cards[i];
  const next = () => { setFlipped(false); setI((p) => (p + 1) % cards.length); };
  const prev = () => { setFlipped(false); setI((p) => (p - 1 + cards.length) % cards.length); };

  return (
    <div>
      <div
        onClick={() => setFlipped((f) => !f)}
        className="group cursor-pointer rounded-2xl border border-border bg-secondary/40 p-8 min-h-[200px] grid place-items-center text-center transition hover:border-foreground/20"
      >
        <div>
          <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
            {flipped ? "Answer" : "Question"}
          </div>
          <p className="mt-2 text-lg font-medium text-foreground leading-relaxed">
            {flipped ? card.back : card.front}
          </p>
          <div className="mt-4 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            {flipped ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
            Tap to {flipped ? "hide" : "reveal"}
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={prev}><ChevronLeft className="h-4 w-4 mr-1" />Prev</Button>
        <span className="text-xs text-muted-foreground">{i + 1} / {cards.length}</span>
        <Button variant="ghost" size="sm" onClick={next}>Next<ChevronRight className="h-4 w-4 ml-1" /></Button>
      </div>

      <div className="mt-2 flex justify-end">
        <Button variant="ghost" size="sm" onClick={onRegen} disabled={regenerating}>
          {regenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <RotateCw className="h-3.5 w-3.5 mr-1.5" />}
          Regenerate
        </Button>
      </div>
    </div>
  );
};

/* ---------- MCQ ---------- */
const MCQQuiz = ({ questions, onRegen, regenerating }: { questions: MCQ[]; onRegen: () => void; regenerating: boolean }) => {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const score = questions.reduce((acc, q, i) => acc + (answers[i] === q.correctIndex ? 1 : 0), 0);

  const reset = () => { setAnswers({}); setSubmitted(false); };

  return (
    <div className="space-y-4">
      {questions.map((q, qi) => {
        const picked = answers[qi];
        return (
          <div key={qi} className="rounded-xl border border-border p-4">
            <div className="text-xs text-muted-foreground">Question {qi + 1}</div>
            <p className="mt-1 font-medium text-foreground">{q.question}</p>
            <RadioGroup
              className="mt-3"
              value={picked !== undefined ? String(picked) : undefined}
              onValueChange={(v) => !submitted && setAnswers((a) => ({ ...a, [qi]: Number(v) }))}
            >
              {q.options.map((opt, oi) => {
                const isCorrect = submitted && oi === q.correctIndex;
                const isWrongPick = submitted && picked === oi && oi !== q.correctIndex;
                return (
                  <div
                    key={oi}
                    className={`flex items-start gap-2 rounded-lg px-3 py-2 border transition ${
                      isCorrect ? "border-foreground/30 bg-secondary"
                      : isWrongPick ? "border-destructive/40 bg-destructive/5"
                      : "border-transparent hover:bg-secondary/60"
                    }`}
                  >
                    <RadioGroupItem id={`q${qi}-o${oi}`} value={String(oi)} className="mt-1" />
                    <Label htmlFor={`q${qi}-o${oi}`} className="text-sm font-normal leading-relaxed cursor-pointer flex-1">
                      {opt}
                    </Label>
                    {isCorrect && <Check className="h-4 w-4 text-foreground shrink-0 mt-1" />}
                    {isWrongPick && <X className="h-4 w-4 text-destructive shrink-0 mt-1" />}
                  </div>
                );
              })}
            </RadioGroup>
            {submitted && (
              <p className="mt-3 text-xs text-muted-foreground border-t border-border pt-2">
                <span className="font-medium text-foreground">Why:</span> {q.explanation}
              </p>
            )}
          </div>
        );
      })}

      <div className="flex items-center justify-between">
        {submitted ? (
          <div className="text-sm">
            Score: <span className="font-semibold">{score} / {questions.length}</span>
          </div>
        ) : <span />}
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={onRegen} disabled={regenerating}>
            {regenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <RotateCw className="h-3.5 w-3.5 mr-1.5" />}
            Regenerate
          </Button>
          {submitted ? (
            <Button size="sm" className="rounded-full" onClick={reset}>Retry</Button>
          ) : (
            <Button
              size="sm"
              className="rounded-full"
              disabled={Object.keys(answers).length !== questions.length}
              onClick={() => setSubmitted(true)}
            >
              Submit
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

/* ---------- Open-ended ---------- */
const OpenList = ({ questions, onRegen, regenerating }: { questions: Open[]; onRegen: () => void; regenerating: boolean }) => {
  const [shown, setShown] = useState<Record<number, boolean>>({});

  return (
    <div className="space-y-3">
      {questions.map((q, i) => (
        <div key={i} className="rounded-xl border border-border p-4">
          <div className="text-xs text-muted-foreground">Question {i + 1}</div>
          <p className="mt-1 font-medium text-foreground">{q.question}</p>
          {shown[i] ? (
            <p className="mt-3 text-sm text-foreground/85 leading-relaxed border-t border-border pt-3">{q.answer}</p>
          ) : null}
          <div className="mt-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShown((s) => ({ ...s, [i]: !s[i] }))}
            >
              {shown[i] ? <><EyeOff className="h-3.5 w-3.5 mr-1.5" />Hide answer</> : <><Eye className="h-3.5 w-3.5 mr-1.5" />Show answer</>}
            </Button>
          </div>
        </div>
      ))}
      <div className="flex justify-end">
        <Button variant="ghost" size="sm" onClick={onRegen} disabled={regenerating}>
          {regenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <RotateCw className="h-3.5 w-3.5 mr-1.5" />}
          Regenerate
        </Button>
      </div>
    </div>
  );
};
