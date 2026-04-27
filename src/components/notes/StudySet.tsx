import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { invokeAI, AILimitError } from "@/lib/aiInvoke";
import { toast } from "sonner";
import {
  Sparkles, Loader2, RotateCw, ChevronLeft, ChevronRight,
  Check, X, Eye, EyeOff, Layers, ListChecks, MessageSquare,
  History, Trash2, Brain, Shuffle, Download, FileText, FileSpreadsheet,
  Share2, Copy, Network, Table as TableIcon, Clock,
} from "lucide-react";
import { type Rating, type ReviewState, NEW_STATE, cardKey, schedule, formatNextDue, isDue, formatRelative, formatAbsolute } from "@/lib/srs";
import {
  exportFlashcardsCSV, exportFlashcardsPDF, exportMCQPDF, exportMCQScorecardPDF, exportMindMapPDF, exportOpenPDF,
} from "@/lib/exportStudySet";
import { logReviewToday } from "@/lib/streak";
import { createOrGetQuizShare, type SharedMCQ } from "@/lib/quizShare";
import {
  TechniqueSelector,
  type StudyTechnique,
  MindMapView,
  type MindMap,
  DataTableView,
  type DataTable,
  StudyEmpty,
} from "@/components/notes/StudyExtras";

type Mode = "flashcards" | "mcq" | "open" | "mindmap" | "table";
type MCQDifficulty = "easy" | "medium" | "hard" | "exam";
type TimerMinutes = 0 | 5 | 10 | 20;

type Flashcard = { front: string; back: string };
type MCQ = { question: string; options: string[]; correctIndex: number; explanation: string };
type Open = { question: string; answer: string };

type Payloads = {
  flashcards: { cards?: Flashcard[] };
  mcq: { questions?: MCQ[] };
  open: { questions?: Open[] };
  mindmap: MindMap;
  table: DataTable;
};

type SavedSet =
  | { id: string; mode: "flashcards"; payload: Payloads["flashcards"]; created_at: string }
  | { id: string; mode: "mcq"; payload: Payloads["mcq"]; created_at: string }
  | { id: string; mode: "open"; payload: Payloads["open"]; created_at: string }
  | { id: string; mode: "mindmap"; payload: Payloads["mindmap"]; created_at: string }
  | { id: string; mode: "table"; payload: Payloads["table"]; created_at: string };

export const StudySet = ({
  noteId,
  hasSummary,
  autoStartReview = false,
  initialMode = "flashcards",
  selectedSourceIds = [],
}: {
  noteId: string;
  hasSummary: boolean;
  autoStartReview?: boolean;
  initialMode?: Mode;
  selectedSourceIds?: string[];
}) => {
  const [mode, setMode] = useState<Mode>(initialMode);

  // Allow parent to switch the active output mode (e.g. when study technique changes)
  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const [technique, setTechnique] = useState<StudyTechnique>("default");
  const [mcqCount, setMcqCount] = useState("8");
  const [mcqDifficulty, setMcqDifficulty] = useState<MCQDifficulty>("medium");
  const [mcqTimerMinutes, setMcqTimerMinutes] = useState<TimerMinutes>(0);
  const [loading, setLoading] = useState<Mode | null>(null);
  const [saved, setSaved] = useState<Record<Mode, SavedSet[]>>({ flashcards: [], mcq: [], open: [], mindmap: [], table: [] });
  const [active, setActive] = useState<Record<Mode, SavedSet | null>>({ flashcards: null, mcq: null, open: null, mindmap: null, table: null });
  const [noteTitle, setNoteTitle] = useState<string>("Study set");

  // Load saved sets + note title for this note
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [{ data, error }, { data: noteRow }] = await Promise.all([
        supabase
          .from("study_sets")
          .select("id, mode, payload, created_at")
          .eq("note_id", noteId)
          .order("created_at", { ascending: false }),
        supabase.from("notes").select("title").eq("id", noteId).maybeSingle(),
      ]);
      if (cancelled) return;
      if (noteRow?.title) setNoteTitle(noteRow.title);
      if (error) { console.error(error); return; }
      const grouped: Record<Mode, SavedSet[]> = { flashcards: [], mcq: [], open: [], mindmap: [], table: [] };
      const latest: Record<Mode, SavedSet | null> = { flashcards: null, mcq: null, open: null, mindmap: null, table: null };
      (data ?? []).forEach((row) => {
        const m = row.mode as Mode;
        if (!grouped[m]) return;
        const item = { id: row.id, mode: m, payload: row.payload, created_at: row.created_at } as SavedSet;
        grouped[m].push(item);
        if (!latest[m]) latest[m] = item;
      });
      setSaved(grouped);
      setActive(latest);
    })();
    return () => { cancelled = true; };
  }, [noteId]);

  const generate = async (m: Mode) => {
    setLoading(m);
    try {
      const data = await invokeAI<{ data?: unknown }>("generate-study-set", {
        body: {
          noteId,
          mode: m,
          count: m === "mcq" ? Number(mcqCount) : m === "flashcards" ? 8 : m === "table" ? 8 : 6,
          difficulty: m === "mcq" ? mcqDifficulty : undefined,
          sourceIds: selectedSourceIds.length ? selectedSourceIds : undefined,
          technique,
        },
        // Premium-gated AI generation — ends the one-time trial right after success.
        consumesTrial: true,
      });
      const payload = (data?.data ?? {}) as Payloads[Mode];

      // Persist
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not signed in");
      const { data: inserted, error: insErr } = await supabase
        .from("study_sets")
        .insert({ user_id: user.id, note_id: noteId, mode: m, payload })
        .select("id, mode, payload, created_at")
        .single();
      if (insErr) throw insErr;

      const item = {
        id: inserted.id, mode: m,
        payload: inserted.payload,
        created_at: inserted.created_at,
      } as SavedSet;
      setSaved((prev) => ({ ...prev, [m]: [item, ...prev[m]] }));
      setActive((prev) => ({ ...prev, [m]: item }));
      toast.success("Study set saved ✨");
    } catch (err: unknown) {
      if (err instanceof AILimitError) {
        // upgrade modal already shown by invokeAI
        return;
      }
      const msg = err instanceof Error ? err.message : "Failed to generate";
      toast.error(msg);
    } finally {
      setLoading(null);
    }
  };

  const removeSet = async (m: Mode, id: string) => {
    const { error } = await supabase.from("study_sets").delete().eq("id", id);
    if (error) return toast.error(error.message);
    setSaved((prev) => {
      const next = prev[m].filter((s) => s.id !== id);
      return { ...prev, [m]: next };
    });
    setActive((prev) => {
      if (prev[m]?.id !== id) return prev;
      const fallback = saved[m].find((s) => s.id !== id) ?? null;
      return { ...prev, [m]: fallback };
    });
    toast.success("Deleted");
  };

  const RecentMenu = ({ m }: { m: Mode }) => {
    const list = saved[m];
    if (list.length === 0) return null;
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className="rounded-full">
            <History className="h-3.5 w-3.5 mr-1.5" />
            Recent ({list.length})
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-72">
          <DropdownMenuLabel className="text-xs text-muted-foreground">Saved sets</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {list.map((s) => (
            <DropdownMenuItem
              key={s.id}
              onSelect={(e) => { e.preventDefault(); setActive((p) => ({ ...p, [m]: s })); }}
              className="flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="text-sm truncate">
                  {new Date(s.created_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {active[m]?.id === s.id ? "Currently viewing" : "Tap to load"}
                </div>
              </div>
              <button
                onClick={(e) => { e.stopPropagation(); removeSet(m, s.id); }}
                className="text-muted-foreground hover:text-destructive shrink-0 p-1 rounded-md"
                aria-label="Delete saved set"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };

  const Empty = ({ m, label }: { m: Mode; label: string }) => (
    <div className="rounded-xl border border-dashed border-border p-8 text-center">
      <div className="h-10 w-10 rounded-xl bg-secondary text-foreground/70 grid place-items-center mx-auto">
        {m === "flashcards" ? <Layers className="h-4 w-4" /> :
         m === "mcq" ? <ListChecks className="h-4 w-4" /> :
         m === "mindmap" ? <Network className="h-4 w-4" /> :
         m === "table" ? <TableIcon className="h-4 w-4" /> :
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

  const MCQControls = ({
    count,
    difficulty,
    timerMinutes,
    onCountChange,
    onDifficultyChange,
    onTimerChange,
    disabled,
  }: {
    count: string;
    difficulty: MCQDifficulty;
    timerMinutes: TimerMinutes;
    onCountChange: (value: string) => void;
    onDifficultyChange: (value: MCQDifficulty) => void;
    onTimerChange: (value: TimerMinutes) => void;
    disabled: boolean;
  }) => (
    <div className="mb-4 rounded-xl border border-border bg-secondary/30 p-3">
      <div className="grid gap-3 lg:grid-cols-[1fr_1fr_1.4fr]">
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Questions</Label>
          <Select value={count} onValueChange={onCountChange} disabled={disabled}>
            <SelectTrigger className="h-9 rounded-full bg-background">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[5, 8, 10, 12].map((value) => (
                <SelectItem key={value} value={String(value)}>{value} questions</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Difficulty</Label>
          <Select value={difficulty} onValueChange={(value) => onDifficultyChange(value as MCQDifficulty)} disabled={disabled}>
            <SelectTrigger className="h-9 rounded-full bg-background">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="easy">Easy</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="hard">Hard</SelectItem>
              <SelectItem value="exam">Exam-style</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Timer</Label>
          <div className="grid grid-cols-4 gap-1 rounded-full border border-border bg-background p-1">
            {([0, 5, 10, 20] as TimerMinutes[]).map((value) => (
              <button
                key={value}
                type="button"
                disabled={disabled}
                onClick={() => onTimerChange(value)}
                className={`rounded-full px-2 py-1.5 text-xs font-medium transition disabled:opacity-50 ${
                  timerMinutes === value
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                }`}
              >
                {value === 0 ? "Off" : `${value}m`}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  const ExportMenu = ({ m }: { m: Mode }) => {
    const set = active[m];
    if (!set) return null;

    const handleExport = (kind: "csv" | "pdf") => {
      try {
        if (set.mode === "flashcards") {
          const cards = set.payload.cards ?? [];
          if (cards.length === 0) return toast.error("Nothing to export");
          if (kind === "csv") exportFlashcardsCSV(cards, noteTitle);
          else exportFlashcardsPDF(cards, noteTitle);
        } else if (set.mode === "mcq") {
          const qs = set.payload.questions ?? [];
          if (qs.length === 0) return toast.error("Nothing to export");
          exportMCQPDF(qs, noteTitle);
        } else if (set.mode === "open") {
          const qs = set.payload.questions ?? [];
          if (qs.length === 0) return toast.error("Nothing to export");
          exportOpenPDF(qs, noteTitle);
        } else if (set.mode === "mindmap") {
          if (!set.payload.root) return toast.error("Nothing to export");
          exportMindMapPDF(set.payload, noteTitle);
        } else {
          return toast.info("Export not available for this mode yet.");
        }
        toast.success(kind === "csv" ? "CSV downloaded" : "PDF downloaded");
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Export failed";
        toast.error(msg);
      }
    };

    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" className="rounded-full">
            <Download className="h-3.5 w-3.5 mr-1.5" />
            Export
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel className="text-xs text-muted-foreground">
            Export current set
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={(e) => { e.preventDefault(); handleExport("pdf"); }}>
            <FileText className="h-3.5 w-3.5 mr-2" />
            {m === "mcq" ? "Study deck PDF" : m === "mindmap" ? "Mind map PDF" : "Printable PDF"}
          </DropdownMenuItem>
          {m === "flashcards" && (
            <DropdownMenuItem onSelect={(e) => { e.preventDefault(); handleExport("csv"); }}>
              <FileSpreadsheet className="h-3.5 w-3.5 mr-2" />
              Anki-compatible CSV
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  };

  const Header = ({ m }: { m: Mode }) => (
    <div className="flex items-center justify-between mb-3 gap-2">
      <div className="text-[11px] text-muted-foreground truncate">
        {active[m] ? `Saved ${new Date(active[m]!.created_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}` : ""}
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <ExportMenu m={m} />
        <RecentMenu m={m} />
      </div>
    </div>
  );

  return (
    <div className="mt-8">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Study mode</h3>
        <TechniqueSelector value={technique} onChange={setTechnique} />
      </div>

      <Tabs value={mode} onValueChange={(v) => setMode(v as Mode)} className="mt-3">
        <TabsList className="rounded-full flex-wrap h-auto">
          <TabsTrigger value="flashcards" className="rounded-full"><Layers className="h-3.5 w-3.5 mr-1.5" />Flashcards</TabsTrigger>
          <TabsTrigger value="mcq" className="rounded-full"><ListChecks className="h-3.5 w-3.5 mr-1.5" />Multiple choice</TabsTrigger>
          <TabsTrigger value="open" className="rounded-full"><MessageSquare className="h-3.5 w-3.5 mr-1.5" />Open-ended</TabsTrigger>
          <TabsTrigger value="mindmap" className="rounded-full"><Network className="h-3.5 w-3.5 mr-1.5" />Mind map</TabsTrigger>
          <TabsTrigger value="table" className="rounded-full"><TableIcon className="h-3.5 w-3.5 mr-1.5" />Table</TabsTrigger>
        </TabsList>

        <TabsContent value="flashcards" className="mt-4">
          {active.flashcards && active.flashcards.mode === "flashcards" && active.flashcards.payload.cards?.length ? (
            <>
              <Header m="flashcards" />
              <Flashcards
                key={active.flashcards.id}
                studySetId={active.flashcards.id}
                cards={active.flashcards.payload.cards}
                onRegen={() => generate("flashcards")}
                regenerating={loading === "flashcards"}
                autoStartReview={autoStartReview}
              />
            </>
          ) : <Empty m="flashcards" label="flashcards" />}
        </TabsContent>

        <TabsContent value="mcq" className="mt-4">
          <MCQControls
            count={mcqCount}
            difficulty={mcqDifficulty}
            timerMinutes={mcqTimerMinutes}
            onCountChange={setMcqCount}
            onDifficultyChange={setMcqDifficulty}
            onTimerChange={setMcqTimerMinutes}
            disabled={loading === "mcq"}
          />
          {active.mcq && active.mcq.mode === "mcq" && active.mcq.payload.questions?.length ? (
            <>
              <Header m="mcq" />
              <MCQQuiz
                key={active.mcq.id}
                noteId={noteId}
                studySetId={active.mcq.id}
                noteTitle={noteTitle}
                questions={active.mcq.payload.questions}
                timerMinutes={mcqTimerMinutes}
                onRegen={() => generate("mcq")}
                regenerating={loading === "mcq"}
              />
            </>
          ) : <Empty m="mcq" label="multiple-choice questions" />}
        </TabsContent>

        <TabsContent value="open" className="mt-4">
          {active.open && active.open.mode === "open" && active.open.payload.questions?.length ? (
            <>
              <Header m="open" />
              <OpenList
                key={active.open.id}
                questions={active.open.payload.questions}
                onRegen={() => generate("open")}
                regenerating={loading === "open"}
              />
            </>
          ) : <Empty m="open" label="open-ended questions" />}
        </TabsContent>

        <TabsContent value="mindmap" className="mt-4">
          {active.mindmap && active.mindmap.mode === "mindmap" && active.mindmap.payload?.root ? (
            <>
              <Header m="mindmap" />
              <MindMapView
                key={active.mindmap.id}
                data={active.mindmap.payload}
                onRegen={() => generate("mindmap")}
                regenerating={loading === "mindmap"}
              />
            </>
          ) : <Empty m="mindmap" label="a mind map" />}
        </TabsContent>

        <TabsContent value="table" className="mt-4">
          {active.table && active.table.mode === "table" && active.table.payload?.columns?.length ? (
            <>
              <Header m="table" />
              <DataTableView
                key={active.table.id}
                data={active.table.payload}
                onRegen={() => generate("table")}
                regenerating={loading === "table"}
              />
            </>
          ) : <Empty m="table" label="a data table" />}
        </TabsContent>
      </Tabs>
    </div>
  );
};

/* ---------- Flashcards ---------- */
const Flashcards = ({
  studySetId, cards, onRegen, regenerating, autoStartReview = false,
}: {
  studySetId: string;
  cards: Flashcard[];
  onRegen: () => void;
  regenerating: boolean;
  autoStartReview?: boolean;
}) => {
  const [states, setStates] = useState<Record<string, ReviewState>>({});
  const [loaded, setLoaded] = useState(false);
  const [reviewMode, setReviewMode] = useState(false);
  const [order, setOrder] = useState<number[]>(() => cards.map((_, i) => i));
  const [pos, setPos] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [saving, setSaving] = useState(false);
  const [autoStarted, setAutoStarted] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from("flashcard_reviews")
        .select("card_key, ease, interval_days, repetitions, lapses, last_rating, last_reviewed_at, due_at")
        .eq("study_set_id", studySetId);
      if (cancelled) return;
      if (error) { console.error(error); setLoaded(true); return; }
      const map: Record<string, ReviewState> = {};
      (data ?? []).forEach((r) => {
        map[r.card_key] = {
          ease: r.ease,
          interval_days: r.interval_days,
          repetitions: r.repetitions,
          lapses: r.lapses,
          last_rating: (r.last_rating as Rating | null) ?? null,
          last_reviewed_at: r.last_reviewed_at,
          due_at: r.due_at,
        };
      });
      setStates(map);
      setLoaded(true);
    })();
    return () => { cancelled = true; };
  }, [studySetId]);

  const getState = (idx: number) => {
    const k = cardKey(cards[idx].front, cards[idx].back);
    return states[k] ?? NEW_STATE();
  };

  const dueIndexes = cards
    .map((_, i) => i)
    .filter((i) => {
      const k = cardKey(cards[i].front, cards[i].back);
      const s = states[k];
      return !s || isDue(s);
    });

  const startReview = () => {
    const queue = dueIndexes.length ? dueIndexes : cards.map((_, i) => i);
    const shuffled = [...queue].sort(() => Math.random() - 0.5);
    setOrder(shuffled);
    setPos(0);
    setFlipped(false);
    setReviewMode(true);
  };

  // Auto-start review when arriving from Dashboard "Start review" link
  useEffect(() => {
    if (!autoStartReview || autoStarted || !loaded || reviewMode) return;
    setAutoStarted(true);
    startReview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStartReview, autoStarted, loaded, reviewMode]);

  const exitReview = () => {
    setReviewMode(false);
    setOrder(cards.map((_, i) => i));
    setPos(0);
    setFlipped(false);
  };

  const rate = async (rating: Rating) => {
    const idx = order[pos];
    const k = cardKey(cards[idx].front, cards[idx].back);
    const prev = states[k] ?? NEW_STATE();
    const next = schedule(prev, rating);

    setStates((s) => ({ ...s, [k]: next }));
    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not signed in");
      const { error } = await supabase
        .from("flashcard_reviews")
        .upsert(
          {
            user_id: user.id,
            study_set_id: studySetId,
            card_key: k,
            ease: next.ease,
            interval_days: next.interval_days,
            repetitions: next.repetitions,
            lapses: next.lapses,
            last_rating: next.last_rating,
            last_reviewed_at: next.last_reviewed_at,
            due_at: next.due_at,
          },
          { onConflict: "user_id,study_set_id,card_key" }
        );
      if (error) throw error;
      // Fire-and-forget: log the streak day
      logReviewToday(user.id).catch((e) => console.error("logReviewToday", e));

      // Tiny confirmation so the user knows it persisted.
      const ratingLabel = rating.charAt(0).toUpperCase() + rating.slice(1);
      toast.success(`${ratingLabel} · next in ${formatNextDue(next.interval_days)}`, {
        duration: 1600,
      });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Failed to save review";
      toast.error(msg);
    } finally {
      setSaving(false);
    }

    setFlipped(false);
    if (pos + 1 >= order.length) {
      toast.success("Review complete ✨");
      exitReview();
    } else {
      setPos((p) => p + 1);
    }
  };

  const idx = order[pos] ?? 0;
  const card = cards[idx];
  const state = getState(idx);
  const nextHint = (rating: Rating) => formatNextDue(schedule(state, rating).interval_days);
  const dueCount = dueIndexes.length;

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3 flex-wrap">
        <div className="text-[11px] text-muted-foreground">
          {loaded
            ? <>Due now: <span className="font-medium text-foreground">{dueCount}</span> / {cards.length}</>
            : "Loading review state…"}
        </div>
        {!reviewMode ? (
          <Button
            size="sm"
            className="rounded-full shadow-soft"
            onClick={startReview}
            disabled={!loaded || cards.length === 0}
          >
            <Brain className="h-3.5 w-3.5 mr-1.5" />
            {dueCount > 0 ? `Review ${dueCount} due` : "Review all"}
          </Button>
        ) : (
          <Button size="sm" variant="ghost" onClick={exitReview}>Exit review</Button>
        )}
      </div>

      <div
        onClick={() => setFlipped((f) => !f)}
        className="group cursor-pointer rounded-2xl border border-border bg-secondary/40 p-8 min-h-[200px] grid place-items-center text-center transition hover:border-foreground/20"
      >
        <div className="w-full">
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
          {flipped && <CardHistory state={state} />}
        </div>
      </div>

      {reviewMode ? (
        flipped ? (
          <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
            <RateBtn label="Again" hint={nextHint("again")} tone="destructive" disabled={saving} onClick={() => rate("again")} />
            <RateBtn label="Hard"  hint={nextHint("hard")}  tone="muted"       disabled={saving} onClick={() => rate("hard")} />
            <RateBtn label="Good"  hint={nextHint("good")}  tone="default"     disabled={saving} onClick={() => rate("good")} />
            <RateBtn label="Easy"  hint={nextHint("easy")}  tone="primary"     disabled={saving} onClick={() => rate("easy")} />
          </div>
        ) : (
          <div className="mt-3 text-center text-xs text-muted-foreground">
            Reveal the answer to rate this card.
          </div>
        )
      ) : (
        <div className="mt-3 flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={() => { setFlipped(false); setPos((p) => (p - 1 + order.length) % order.length); }}>
            <ChevronLeft className="h-4 w-4 mr-1" />Prev
          </Button>
          <span className="text-xs text-muted-foreground">{pos + 1} / {order.length}</span>
          <Button variant="ghost" size="sm" onClick={() => { setFlipped(false); setPos((p) => (p + 1) % order.length); }}>
            Next<ChevronRight className="h-4 w-4 ml-1" />
          </Button>
        </div>
      )}

      <div className="mt-2 flex items-center justify-between">
        <div className="text-[11px] text-muted-foreground">
          {state.repetitions > 0
            ? <>Reps: {state.repetitions} · Ease: {state.ease.toFixed(2)} · Next: {formatNextDue(state.interval_days)}</>
            : "New card"}
        </div>
        <div className="flex items-center gap-1">
          {!reviewMode && (
            <Button variant="ghost" size="sm" onClick={() => setOrder((o) => [...o].sort(() => Math.random() - 0.5))}>
              <Shuffle className="h-3.5 w-3.5 mr-1.5" />Shuffle
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={onRegen} disabled={regenerating}>
            {regenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <RotateCw className="h-3.5 w-3.5 mr-1.5" />}
            Regenerate
          </Button>
        </div>
      </div>
    </div>
  );
};

/* ---------- Per-card review history strip (shown on the back) ---------- */
const CardHistory = ({ state }: { state: ReviewState }) => {
  const isNew = state.repetitions === 0 && !state.last_rating;

  if (isNew) {
    return (
      <div className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-dashed border-border bg-background/60 px-3 py-1 text-[11px] text-muted-foreground">
        New card · no reviews yet
      </div>
    );
  }

  const ratingTone =
    state.last_rating === "again" ? "bg-destructive/15 text-destructive border-destructive/30"
    : state.last_rating === "hard" ? "bg-secondary text-foreground/80 border-border"
    : state.last_rating === "easy" ? "bg-primary/15 text-primary border-primary/30"
    : "bg-primary-soft text-primary border-primary/20"; // good (default)

  const overdue = isDue(state);
  const dueTone = overdue
    ? "bg-destructive/15 text-destructive border-destructive/30"
    : "bg-secondary text-foreground/80 border-border";

  return (
    <div className="mt-5 mx-auto flex flex-wrap items-center justify-center gap-1.5 text-[11px]">
      {state.last_rating && (
        <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 capitalize ${ratingTone}`}>
          Last: {state.last_rating}
        </span>
      )}
      {state.last_reviewed_at && (
        <span
          className="inline-flex items-center gap-1 rounded-full border border-border bg-background/60 px-2.5 py-1 text-muted-foreground"
          title={formatAbsolute(state.last_reviewed_at)}
        >
          Reviewed {formatRelative(state.last_reviewed_at)}
        </span>
      )}
      <span
        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 ${dueTone}`}
        title={formatAbsolute(state.due_at)}
      >
        {overdue ? "Due now" : `Next ${formatRelative(state.due_at)}`}
      </span>
      <span className="inline-flex items-center gap-1 rounded-full border border-border bg-background/60 px-2.5 py-1 text-muted-foreground">
        Reps {state.repetitions}
        {state.lapses > 0 && <> · Lapses {state.lapses}</>}
      </span>
    </div>
  );
};

const RateBtn = ({
  label, hint, tone, onClick, disabled,
}: {
  label: string;
  hint: string;
  tone: "destructive" | "muted" | "default" | "primary";
  onClick: () => void;
  disabled?: boolean;
}) => {
  const cls =
    tone === "destructive" ? "border-destructive/40 hover:bg-destructive/10 text-destructive"
    : tone === "muted"     ? "border-border hover:bg-secondary text-foreground/80"
    : tone === "primary"   ? "border-primary/40 hover:bg-primary/10 text-primary"
    :                        "border-border hover:bg-secondary text-foreground";
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`rounded-xl border ${cls} px-3 py-2.5 text-sm font-medium transition disabled:opacity-50`}
    >
      <div>{label}</div>
      <div className="text-[10px] font-normal opacity-70 mt-0.5">{hint}</div>
    </button>
  );
};

/* ---------- MCQ ---------- */
const MCQQuiz = ({ noteId, studySetId, noteTitle, questions, timerMinutes, onRegen, regenerating }: { noteId: string; studySetId: string; noteTitle: string; questions: MCQ[]; timerMinutes: TimerMinutes; onRegen: () => void; regenerating: boolean }) => {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState(() => timerMinutes * 60);
  const score = questions.reduce((acc, q, i) => acc + (answers[i] === q.correctIndex ? 1 : 0), 0);
  const optionLabel = (index: number) => String.fromCharCode(65 + index);

  const reset = () => { setAnswers({}); setSubmitted(false); setShareUrl(null); setTimeLeft(timerMinutes * 60); };

  const handleSubmit = useCallback(async () => {
    if (submitted) return;
    setSubmitted(true);
    // Record one row per answered question for the Weakness Detector.
    try {
      const { hashQuestion } = await import("@/lib/weakness");
      const { data: auth } = await supabase.auth.getUser();
      const userId = auth.user?.id;
      if (!userId) return;
      const rows = questions.map((q, qi) => {
        const picked = answers[qi];
        return {
          user_id: userId,
          study_set_id: studySetId,
          note_id: noteId,
          question_index: qi,
          question_hash: hashQuestion(q.question, q.options, q.correctIndex),
          question_text: q.question,
          picked_index: picked,
          correct_index: q.correctIndex,
          is_correct: picked === q.correctIndex,
        };
      }).filter((r) => Number.isInteger(r.picked_index));
      if (rows.length === 0) return;
      const { error } = await supabase.from("mcq_attempts").insert(rows);
      if (error) console.error("Failed to record MCQ attempts", error);
    } catch (e) {
      console.error(e);
    }

    // Soft post-quiz upgrade nudge for free users (throttled to once per 24h).
    try {
      const { maybeShowUpgrade } = await import("@/lib/upgradeTriggers");
      const { data: prof } = await supabase
        .from("profiles")
        .select("is_premium, premium_until")
        .maybeSingle();
      const premium = !!(
        prof?.is_premium ||
        (prof?.premium_until && new Date(prof.premium_until).getTime() > Date.now())
      );
      if (!premium) {
        // Slight delay so the user sees their result first.
        setTimeout(() => {
          maybeShowUpgrade({
            variant: "post_quiz",
            score: { correct: score, total: questions.length },
          });
        }, 1200);
      }
    } catch {
      /* ignore */
    }
  }, [answers, noteId, questions, score, studySetId, submitted]);

  useEffect(() => {
    setTimeLeft(timerMinutes * 60);
  }, [timerMinutes, studySetId]);

  useEffect(() => {
    if (submitted || timerMinutes === 0) return;
    if (timeLeft <= 0) {
      void handleSubmit();
      toast.info("Time's up — quiz submitted automatically");
      return;
    }
    const id = window.setTimeout(() => setTimeLeft((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(id);
  }, [handleSubmit, submitted, timeLeft, timerMinutes]);

  const timerLabel = `${Math.floor(timeLeft / 60)}:${String(timeLeft % 60).padStart(2, "0")}`;

  const handleShare = async () => {
    if (sharing) return;
    setSharing(true);
    try {
      const sharedQuestions: SharedMCQ[] = questions.map((q, qi) => {
        const picked = answers[qi];
        return {
          question: q.question,
          options: q.options,
          correctIndex: q.correctIndex,
          explanation: q.explanation,
          pickedIndex: Number.isInteger(picked) ? picked : null,
        };
      });
      const result = await createOrGetQuizShare({
        studySetId,
        noteId,
        noteTitle,
        scoreCorrect: score,
        scoreTotal: questions.length,
        questions: sharedQuestions,
      });
      if (!result) {
        toast.error("Couldn't create share link. Try again.");
        return;
      }
      setShareUrl(result.url);
      try {
        await navigator.clipboard.writeText(result.url);
        toast.success("Share link copied to clipboard");
      } catch {
        toast.success("Share link ready");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Share failed";
      toast.error(msg);
    } finally {
      setSharing(false);
    }
  };

  const copyExisting = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success("Link copied");
    } catch {
      toast.error("Couldn't copy link");
    }
  };

  return (
    <div className="space-y-4">
      {timerMinutes > 0 && (
        <div className={`sticky top-3 z-10 flex items-center justify-between gap-3 rounded-xl border border-border bg-background/95 px-3 py-2 shadow-soft backdrop-blur ${timeLeft <= 60 && !submitted ? "text-destructive" : "text-foreground"}`}>
          <div className="flex items-center gap-2 text-sm font-medium">
            <Clock className="h-4 w-4" />
            {submitted ? "Timer stopped" : "Time left"}
          </div>
          <div className="font-mono text-sm font-semibold tabular-nums">{timerLabel}</div>
        </div>
      )}

      {questions.map((q, qi) => {
        const picked = answers[qi];
        const isAnswered = Number.isInteger(picked);
        const isCorrectAnswer = picked === q.correctIndex;
        return (
          <div key={qi} className={`rounded-xl border p-4 ${submitted ? isCorrectAnswer ? "border-border bg-secondary/20" : "border-destructive/30 bg-destructive/5" : "border-border"}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs text-muted-foreground">Question {qi + 1}</div>
              {submitted && (
                <span className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${isCorrectAnswer ? "bg-secondary text-foreground" : "bg-destructive/10 text-destructive"}`}>
                  {isCorrectAnswer ? "Correct" : isAnswered ? "Review" : "Unanswered"}
                </span>
              )}
            </div>
            <p className="mt-1 font-medium leading-relaxed text-foreground">{q.question}</p>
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
                      <span className="mr-1.5 font-medium text-muted-foreground">{optionLabel(oi)}.</span>{opt}
                    </Label>
                    {isCorrect && <Check className="h-4 w-4 text-foreground shrink-0 mt-1" />}
                    {isWrongPick && <X className="h-4 w-4 text-destructive shrink-0 mt-1" />}
                  </div>
                );
              })}
            </RadioGroup>
            {submitted && (
              <div className="mt-3 grid gap-2 rounded-xl border border-border bg-background/70 p-3 text-sm sm:grid-cols-2">
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Selected</div>
                  <p className="mt-1 text-foreground">
                    {isAnswered ? `${optionLabel(picked)}. ${q.options[picked]}` : "No answer selected"}
                  </p>
                </div>
                <div>
                  <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Correct answer</div>
                  <p className="mt-1 font-medium text-foreground">
                    {optionLabel(q.correctIndex)}. {q.options[q.correctIndex]}
                  </p>
                </div>
                <div className="border-t border-border pt-2 sm:col-span-2">
                  <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Explanation</div>
                  <p className="mt-1 text-muted-foreground leading-relaxed">{q.explanation}</p>
                </div>
              </div>
            )}
          </div>
        );
      })}

      <div className="flex items-center justify-between gap-2 flex-wrap">
        {submitted ? (
          <div className="text-sm">
            Score: <span className="font-semibold">{score} / {questions.length}</span>
          </div>
        ) : timerMinutes > 0 ? (
          <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/40 px-3 py-1.5 text-xs text-muted-foreground">
            <Clock className="h-3.5 w-3.5" /> Auto-submit at {timerLabel}
          </div>
        ) : <span />}
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="ghost" size="sm" onClick={onRegen} disabled={regenerating}>
            {regenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <RotateCw className="h-3.5 w-3.5 mr-1.5" />}
            Regenerate
          </Button>
          {submitted && (
            <Button variant="outline" size="sm" className="rounded-full" onClick={handleShare} disabled={sharing}>
              {sharing ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <Share2 className="h-3.5 w-3.5 mr-1.5" />}
              {shareUrl ? "Re-copy share link" : "Share results"}
            </Button>
          )}
          {submitted && (
            <Button
              variant="outline"
              size="sm"
              className="rounded-full"
              onClick={() => {
                exportMCQScorecardPDF(questions, noteTitle, answers);
                toast.success("Scorecard PDF downloaded");
              }}
            >
              <FileText className="h-3.5 w-3.5 mr-1.5" />
              Scorecard PDF
            </Button>
          )}
          {submitted ? (
            <Button size="sm" className="rounded-full" onClick={reset}>Retry</Button>
          ) : (
            <Button
              size="sm"
              className="rounded-full"
              disabled={Object.keys(answers).length !== questions.length}
              onClick={handleSubmit}
            >
              Submit
            </Button>
          )}
        </div>
      </div>

      {shareUrl && (
        <div className="rounded-xl border border-border bg-secondary/40 p-3 flex items-center gap-2">
          <Share2 className="h-4 w-4 text-primary shrink-0" />
          <a
            href={shareUrl}
            target="_blank"
            rel="noreferrer"
            className="text-xs truncate hover:underline flex-1 min-w-0"
          >
            {shareUrl}
          </a>
          <Button variant="ghost" size="sm" onClick={copyExisting}>
            <Copy className="h-3.5 w-3.5 mr-1.5" /> Copy
          </Button>
        </div>
      )}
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
