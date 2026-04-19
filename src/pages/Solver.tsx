import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useAuth } from "@/hooks/useAuth";
import { Markdown } from "@/components/notes/Markdown";
import {
  Brain, ImagePlus, Loader2, Sparkles, X, Trash2, ArrowLeft,
  ImageIcon, FileQuestion, Wand2, Send, History,
} from "lucide-react";
import { toast } from "sonner";
import {
  solveQuestion, fileToDataUrl, uploadSolverImage, listRecentSessions,
  deleteSession, getSolverImageUrl, type SolverAnswer, type SolverSession,
} from "@/lib/solver";

const MAX_IMAGE_BYTES = 6 * 1024 * 1024; // 6 MB
const ACCEPTED = "image/png,image/jpeg,image/webp,image/gif";

const Solver = () => {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [prompt, setPrompt] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [solving, setSolving] = useState(false);
  const [answer, setAnswer] = useState<SolverAnswer | null>(null);
  const [eli10, setEli10] = useState(false);
  const [history, setHistory] = useState<SolverSession[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const fileRef = useRef<HTMLInputElement>(null);

  // Preview for selected file
  useEffect(() => {
    if (!file) { setPreviewUrl(null); return; }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // Load history
  const refreshHistory = async () => {
    try {
      setHistoryLoading(true);
      const rows = await listRecentSessions(15);
      setHistory(rows);
    } catch (e) {
      console.error(e);
    } finally {
      setHistoryLoading(false);
    }
  };
  useEffect(() => { if (user) refreshHistory(); }, [user]);

  const handleFile = (f: File | null) => {
    if (!f) { setFile(null); return; }
    if (!ACCEPTED.split(",").includes(f.type)) {
      toast.error("Please upload a PNG, JPG, WebP, or GIF image.");
      return;
    }
    if (f.size > MAX_IMAGE_BYTES) {
      toast.error("Image must be 6 MB or smaller.");
      return;
    }
    setFile(f);
  };

  const onSolve = async () => {
    const trimmed = prompt.trim();
    if (!trimmed && !file) {
      toast.error("Type a question or attach an image first.");
      return;
    }
    setSolving(true);
    setAnswer(null);
    try {
      let imageDataUrl: string | undefined;
      let imagePath: string | undefined;
      if (file) {
        // Best-effort upload for history; never block on it
        try { imagePath = (await uploadSolverImage(file)) ?? undefined; } catch { /* noop */ }
        imageDataUrl = await fileToDataUrl(file);
      }
      const { answer: ans } = await solveQuestion({
        prompt: trimmed || undefined,
        imageDataUrl,
        imagePath,
      });
      setAnswer(ans);
      // Refresh history in the background so the new session appears
      refreshHistory();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Couldn't solve the question.";
      toast.error(msg);
    } finally {
      setSolving(false);
    }
  };

  const reset = () => {
    setPrompt("");
    setFile(null);
    setAnswer(null);
    setEli10(false);
    if (fileRef.current) fileRef.current.value = "";
  };

  const openFromHistory = (s: SolverSession) => {
    setAnswer(s.answer);
    setPrompt(s.prompt ?? "");
    setFile(null);
    setEli10(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const onDelete = async (id: string) => {
    try {
      await deleteSession(id);
      setHistory((h) => h.filter((s) => s.id !== id));
      toast.success("Removed from history");
    } catch {
      toast.error("Couldn't delete");
    }
  };

  return (
    <main className="min-h-screen hero-bg">
      <header className="container pt-6">
        <nav className="glass rounded-2xl px-4 py-2 flex items-center justify-between">
          <Logo />
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => navigate("/dashboard")}>
              <ArrowLeft className="h-4 w-4 mr-1.5" /> Dashboard
            </Button>
            <ThemeToggle />
            <Button variant="ghost" size="sm" onClick={signOut}>Sign out</Button>
          </div>
        </nav>
      </header>

      <section className="container pt-8 pb-4 max-w-3xl animate-fade-up">
        <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-mono">
          <Sparkles className="h-3.5 w-3.5" /> AI tutor
        </div>
        <h1 className="mt-2 text-2xl md:text-3xl font-semibold tracking-tight">
          Smart Question Solver
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Paste a question or snap a photo. Get a clear, step-by-step explanation — and re-explain it like you're 10.
        </p>
      </section>

      {/* Composer */}
      <section className="container max-w-3xl animate-fade-up [animation-delay:80ms]">
        <div className="glass rounded-2xl p-6">
          <Label htmlFor="solver-prompt" className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground font-mono">
            Your question
          </Label>
          <Textarea
            id="solver-prompt"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="e.g. Solve for x:  2x + 7 = 19. Explain each step."
            variant="glow"
            className="mt-2 min-h-[110px] resize-y"
            maxLength={4000}
            disabled={solving}
          />
          <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
            <span className="tabular-nums font-mono">{prompt.length} / 4000</span>
            <span>Tip: include any constraints or what you've tried.</span>
          </div>

          {/* Image attachment */}
          <div className="mt-4">
            <input
              ref={fileRef}
              type="file"
              accept={ACCEPTED}
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
            />
            {previewUrl ? (
              <div className="relative inline-block group">
                <img
                  src={previewUrl}
                  alt="Question preview"
                  className="max-h-56 rounded-xl border border-border object-contain bg-secondary/40"
                />
                <button
                  type="button"
                  onClick={() => { setFile(null); if (fileRef.current) fileRef.current.value = ""; }}
                  className="absolute -top-2 -right-2 h-7 w-7 rounded-full bg-background border border-border shadow-soft grid place-items-center hover:bg-destructive hover:text-destructive-foreground transition"
                  aria-label="Remove image"
                  disabled={solving}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={solving}
                className="w-full rounded-xl border border-dashed border-border p-5 text-sm text-muted-foreground hover:bg-secondary/40 transition flex items-center justify-center gap-2"
              >
                <ImagePlus className="h-4 w-4" />
                Attach a photo of the question (PNG, JPG, WebP — up to 6 MB)
              </button>
            )}
          </div>

          <div className="mt-6 flex items-center justify-between gap-2 flex-wrap">
            <Button variant="ghost" size="sm" onClick={reset} disabled={solving || (!prompt && !file && !answer)}>
              Clear
            </Button>
            <Button onClick={onSolve} disabled={solving} variant="premium" className="rounded-full">
              {solving ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : <Send className="h-4 w-4 mr-1.5" />}
              {solving ? "Solving…" : "Solve it"}
            </Button>
          </div>
        </div>
      </section>

      {/* Answer */}
      {answer && (
        <section className="container max-w-3xl mt-6 animate-fade-up">
          <AnswerCard answer={answer} eli10={eli10} setEli10={setEli10} />
        </section>
      )}

      {/* History */}
      <section className="container max-w-3xl mt-8 pb-12 animate-fade-up [animation-delay:120ms]">
        <div className="flex items-center justify-between mb-3 px-1">
          <h2 className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground font-mono flex items-center gap-1.5">
            <History className="h-3 w-3" /> Recent questions
          </h2>
          {history.length > 0 && (
            <span className="text-[10px] text-muted-foreground tabular-nums font-mono">{history.length} saved</span>
          )}
        </div>

        {historyLoading ? (
          <div className="glass rounded-2xl p-6 text-center text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin inline mr-1.5" /> Loading history…
          </div>
        ) : history.length === 0 ? (
          <div className="glass rounded-2xl p-8 text-center">
            <div className="h-10 w-10 mx-auto rounded-xl bg-secondary text-foreground grid place-items-center">
              <FileQuestion className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm text-muted-foreground">
              Your solved questions will show up here so you can revisit any explanation.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {history.map((s) => (
              <HistoryRow key={s.id} session={s} onOpen={() => openFromHistory(s)} onDelete={() => onDelete(s.id)} />
            ))}
          </div>
        )}

        <div className="mt-8 text-center">
          <Button asChild variant="ghost" size="sm">
            <Link to="/dashboard"><ArrowLeft className="h-3.5 w-3.5 mr-1.5" /> Back to dashboard</Link>
          </Button>
        </div>
      </section>
    </main>
  );
};

const AnswerCard = ({
  answer, eli10, setEli10,
}: { answer: SolverAnswer; eli10: boolean; setEli10: (v: boolean) => void }) => {
  const view = eli10 ? answer.eli10 : answer.standard;
  return (
    <div className="glass rounded-2xl p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-mono flex items-center gap-1.5">
            <Wand2 className="h-3 w-3" /> Solution
          </div>
          {answer.question_summary && (
            <p className="mt-2 text-sm text-muted-foreground italic line-clamp-3">
              "{answer.question_summary}"
            </p>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Brain className={`h-4 w-4 transition ${eli10 ? "text-foreground" : "text-muted-foreground"}`} />
          <Label htmlFor="eli10" className="text-xs whitespace-nowrap cursor-pointer">
            Explain like I'm 10
          </Label>
          <Switch id="eli10" variant="glow" checked={eli10} onCheckedChange={setEli10} />
        </div>
      </div>

      {answer.final_answer && (
        <div className="mt-4 rounded-xl border border-border bg-secondary px-4 py-3">
          <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-mono font-medium">Final answer</div>
          <div className="mt-1 text-base font-semibold text-foreground">
            <Markdown>{answer.final_answer}</Markdown>
          </div>
        </div>
      )}

      <div className="mt-6">
        <h3 className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground font-mono mb-3">
          Step-by-step{eli10 ? " (kid-friendly)" : ""}
        </h3>
        <ol className="space-y-3">
          {view.steps.map((step, i) => (
            <li key={i} className="flex gap-3">
              <span className="shrink-0 h-6 w-6 rounded-full bg-secondary text-foreground text-xs font-semibold grid place-items-center font-mono tabular-nums">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1 -mt-0.5">
                <Markdown>{step}</Markdown>
              </div>
            </li>
          ))}
          {view.steps.length === 0 && (
            <li className="text-sm text-muted-foreground">No steps returned for this view.</li>
          )}
        </ol>
      </div>

      {view.summary && (
        <div className="mt-6 border-t border-border pt-4">
          <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-mono mb-2">Summary</div>
          <div className="text-sm leading-relaxed">
            <Markdown>{view.summary}</Markdown>
          </div>
        </div>
      )}
    </div>
  );
};

const HistoryRow = ({
  session, onOpen, onDelete,
}: { session: SolverSession; onOpen: () => void; onDelete: () => void }) => {
  const [thumb, setThumb] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    if (session.image_path) {
      getSolverImageUrl(session.image_path).then((u) => { if (!cancelled) setThumb(u); });
    }
    return () => { cancelled = true; };
  }, [session.image_path]);

  const label = session.prompt?.slice(0, 120)
    ?? session.answer?.question_summary
    ?? "(image only)";
  const date = new Date(session.created_at).toLocaleDateString(undefined, {
    month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
  });

  return (
    <div className="glass rounded-2xl p-4 flex items-center gap-3">
      <button onClick={onOpen} className="flex items-center gap-3 flex-1 min-w-0 text-left">
        {thumb ? (
          <img src={thumb} alt="" className="h-12 w-12 rounded-lg object-cover border border-border shrink-0" />
        ) : (
          <div className="h-12 w-12 rounded-lg bg-secondary text-foreground grid place-items-center shrink-0">
            {session.input_kind === "image" || session.input_kind === "mixed"
              ? <ImageIcon className="h-5 w-5" />
              : <FileQuestion className="h-5 w-5" />}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-sm truncate">{label}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {date} · {session.input_kind}{session.error ? ` · ${session.error}` : ""}
          </p>
        </div>
      </button>
      <Button variant="ghost" size="icon" onClick={onDelete} aria-label="Delete">
        <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
      </Button>
    </div>
  );
};

export default Solver;
