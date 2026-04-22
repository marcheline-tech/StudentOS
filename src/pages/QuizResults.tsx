import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Loader2, Check, X, Share2, Trophy, Crown, Sparkles, AlertCircle, Swords, Download } from "lucide-react";
import { fetchPublicShareBySlug, buildChallengeShareUrl, type SharedQuizPayload, type SharedMCQ } from "@/lib/quizShare";
import { toast } from "sonner";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ChallengeLeaderboard } from "@/components/quiz/ChallengeLeaderboard";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toPng } from "html-to-image";

type ShareRow = {
  id: string;
  public_slug: string;
  title: string | null;
  score_correct: number;
  score_total: number;
  payload: SharedQuizPayload | Record<string, unknown> | null;
  is_premium_at_share: boolean;
  hide_watermark?: boolean;
  taken_at: string;
  created_at: string;
  user_id?: string | null;
};

const QuizResults = () => {
  const { slug } = useParams<{ slug: string }>();
  const { user, profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [share, setShare] = useState<ShareRow | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!slug) {
        setError("Missing quiz code");
        setLoading(false);
        return;
      }
      try {
        const data = await fetchPublicShareBySlug(slug);
        if (cancelled) return;
        if (!data) {
          setError("This quiz link wasn't found. It may have been deleted.");
        } else {
          setShare(data as ShareRow);
        }
      } catch (e) {
        console.error(e);
        if (!cancelled) setError("Couldn't load this quiz right now.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [slug]);

  const payload = useMemo<SharedQuizPayload | null>(() => {
    if (!share?.payload) return null;
    if (typeof share.payload !== "object") return null;
    const p = share.payload as Partial<SharedQuizPayload>;
    if (!Array.isArray(p.questions)) return null;
    return {
      questions: p.questions as SharedMCQ[],
      noteTitle: p.noteTitle,
      authorName: p.authorName,
    };
  }, [share]);

  const isPremiumNow =
    !!profile?.is_premium &&
    (!profile.premium_until || new Date(profile.premium_until) > new Date());
  const isOwner = !!user && !!share?.user_id && user.id === share.user_id;
  // Watermark hidden if the share was made while premium OR the owner (premium)
  // has explicitly toggled it off on this share.
  const showWatermark =
    !!share && !share.is_premium_at_share && !share.hide_watermark;

  const toggleWatermark = async (hide: boolean) => {
    if (!share || !isOwner) return;
    if (!isPremiumNow) {
      toast.error("Premium feature", {
        description: "Upgrade to remove the watermark on shared scores.",
      });
      return;
    }
    const prev = share.hide_watermark ?? false;
    setShare({ ...share, hide_watermark: hide });
    const { error: updErr } = await supabase
      .from("quiz_shares")
      .update({ hide_watermark: hide })
      .eq("id", share.id);
    if (updErr) {
      setShare({ ...share, hide_watermark: prev });
      toast.error("Couldn't update. Try again.");
    } else {
      toast.success(hide ? "Watermark hidden" : "Watermark shown");
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("Link copied");
    } catch {
      toast.error("Couldn't copy. Long-press the URL bar to copy.");
    }
  };

  const copyChallengeLink = async () => {
    if (!share) return;
    const challengeUrl = buildChallengeShareUrl(share.public_slug);
    const author = (payload?.authorName as string | undefined) || "I";
    const total = share.score_total || payload?.questions.length || 0;
    const correct = share.score_correct;
    const text = `${author} scored ${correct}/${total} on "${share.title || "this quiz"}". Can you beat it? ${challengeUrl}`;

    // Prefer native share sheet on mobile; fallback to clipboard
    const nav = navigator as Navigator & {
      share?: (data: { title?: string; text?: string; url?: string }) => Promise<void>;
    };
    if (nav.share) {
      try {
        await nav.share({
          title: "Beat my score on StudentOS",
          text: `Scored ${correct}/${total} — can you beat it?`,
          url: challengeUrl,
        });
        return;
      } catch (err) {
        // User cancelled or share failed — fall through to clipboard
        if ((err as Error)?.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Challenge link copied — paste it anywhere!", {
        description: "Includes a preview image of your score.",
      });
    } catch {
      toast.error("Couldn't copy. Long-press to copy manually.");
    }
  };

  return (
    <main className="min-h-screen hero-bg">
      <header className="container pt-6">
        <nav className="glass rounded-2xl px-4 py-2.5 flex items-center justify-between">
          <Logo />
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button asChild variant="ghost" size="sm">
              <Link to="/">Try it free</Link>
            </Button>
          </div>
        </nav>
      </header>

      <section className="container max-w-2xl pt-10 pb-16">
        {loading ? (
          <div className="glass rounded-2xl p-10 text-center">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground mx-auto" />
            <p className="mt-3 text-sm text-muted-foreground">Loading quiz…</p>
          </div>
        ) : error ? (
          <div className="glass rounded-2xl p-10 text-center">
            <div className="h-10 w-10 mx-auto rounded-xl bg-destructive/10 text-destructive grid place-items-center">
              <AlertCircle className="h-5 w-5" />
            </div>
            <h1 className="mt-3 text-lg font-semibold">Quiz not available</h1>
            <p className="mt-2 text-sm text-muted-foreground">{error}</p>
            <Button asChild className="mt-5 rounded-full">
              <Link to="/">Go home</Link>
            </Button>
          </div>
        ) : share && payload ? (
          <ResultsContent
            share={share}
            payload={payload}
            showWatermark={showWatermark}
            isOwner={isOwner}
            isPremiumNow={isPremiumNow}
            onCopy={copyLink}
            onChallenge={copyChallengeLink}
            onToggleWatermark={toggleWatermark}
          />
        ) : null}
      </section>
    </main>
  );
};

const ResultsContent = ({
  share, payload, showWatermark, isOwner, isPremiumNow, onCopy, onChallenge, onToggleWatermark,
}: {
  share: ShareRow;
  payload: SharedQuizPayload;
  showWatermark: boolean;
  isOwner: boolean;
  isPremiumNow: boolean;
  onCopy: () => void;
  onChallenge: () => void;
  onToggleWatermark: (hide: boolean) => void;
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState(false);
  const total = share.score_total || payload.questions.length;
  const correct = share.score_correct;
  const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
  const grade =
    pct >= 90 ? { label: "Outstanding", tone: "text-primary" }
    : pct >= 75 ? { label: "Great job", tone: "text-primary" }
    : pct >= 60 ? { label: "Solid effort", tone: "text-foreground" }
    : pct >= 40 ? { label: "Getting there", tone: "text-foreground/80" }
    : { label: "Keep going", tone: "text-foreground/70" };

  const author = payload.authorName || "Someone";

  const exportScoreCard = async () => {
    if (!cardRef.current) return;
    setExporting(true);
    try {
      const dataUrl = await toPng(cardRef.current, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: getComputedStyle(document.body).backgroundColor || "#ffffff",
      });
      const a = document.createElement("a");
      const safeTitle = (share.title || payload.noteTitle || "quiz")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 40) || "quiz";
      a.download = `${safeTitle}-score-${correct}-of-${total}.png`;
      a.href = dataUrl;
      a.click();
      toast.success("Score card downloaded");
    } catch (e) {
      console.error(e);
      toast.error("Couldn't export score card. Try again.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="animate-fade-up space-y-6">
      {/* Score card */}
      <div ref={cardRef} className="glass rounded-2xl p-6 md:p-8 relative overflow-hidden">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              Quiz results · shared by {author}
            </p>
            <h1 className="mt-1 text-2xl md:text-3xl font-semibold tracking-tight truncate">
              {share.title || payload.noteTitle || "Quiz results"}
            </h1>
            <p className="mt-1 text-xs text-muted-foreground">
              Taken {new Date(share.taken_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
            </p>
          </div>
          <div className="h-12 w-12 rounded-xl bg-primary-soft text-primary grid place-items-center shrink-0">
            <Trophy className="h-6 w-6" />
          </div>
        </div>

        <div className="mt-6 grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-border bg-card/60 p-4 text-center">
            <div className="text-3xl font-semibold tracking-tight">{correct}</div>
            <div className="mt-1 text-[11px] uppercase tracking-wide text-muted-foreground">Correct</div>
          </div>
          <div className="rounded-xl border border-border bg-card/60 p-4 text-center">
            <div className="text-3xl font-semibold tracking-tight">{total}</div>
            <div className="mt-1 text-[11px] uppercase tracking-wide text-muted-foreground">Questions</div>
          </div>
          <div className="rounded-xl border border-border bg-card/60 p-4 text-center">
            <div className={`text-3xl font-semibold tracking-tight ${grade.tone}`}>{pct}%</div>
            <div className="mt-1 text-[11px] uppercase tracking-wide text-muted-foreground">{grade.label}</div>
          </div>
        </div>

        {/* progress bar */}
        <div className="mt-5">
          <div className="h-2 w-full rounded-full bg-secondary overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-primary to-primary/70 transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Actions (kept outside the captured score card so they don't end up in the PNG) */}
      <div className="flex flex-wrap items-center gap-2">
        {isOwner && (
          <Button
            size="sm"
            onClick={onChallenge}
            className="rounded-full bg-primary text-primary-foreground shadow-soft hover:opacity-90"
          >
            <Swords className="h-3.5 w-3.5 mr-1.5" />
            Beat my score
          </Button>
        )}
        <Button size="sm" variant="outline" onClick={onCopy}>
          <Share2 className="h-3.5 w-3.5 mr-1.5" /> Copy link
        </Button>
        <Button size="sm" variant="outline" onClick={exportScoreCard} disabled={exporting}>
          {exporting ? (
            <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
          ) : (
            <Download className="h-3.5 w-3.5 mr-1.5" />
          )}
          Export score card
        </Button>
        <Button asChild size="sm" variant="ghost" className="rounded-full">
          <Link to="/">
            <Sparkles className="h-3.5 w-3.5 mr-1.5" />
            Make your own quiz
          </Link>
        </Button>
      </div>

      {/* Owner-only watermark toggle */}
      {isOwner && (
        <div className="rounded-xl border border-border bg-card/60 px-4 py-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-sm font-medium">
              <Crown className="h-3.5 w-3.5 text-primary" />
              Hide watermark
              {!isPremiumNow && (
                <span className="ml-1 rounded-full bg-primary-soft text-primary text-[10px] px-1.5 py-0.5 uppercase tracking-wide">
                  Premium
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {isPremiumNow
                ? "Removes the “Made with the free plan” footer on this shared score."
                : "Upgrade to remove the free-plan footer from your shared scores."}
            </p>
          </div>
          <Switch
            checked={!!share.hide_watermark || share.is_premium_at_share}
            disabled={!isPremiumNow || share.is_premium_at_share}
            onCheckedChange={(v) => onToggleWatermark(v)}
            aria-label="Hide watermark on this share"
          />
        </div>
      )}

      {isOwner && (
        <p className="text-[11px] text-muted-foreground -mt-2">
          Shares with a preview image of your score · friends can take it without signing up.
        </p>
      )}

      {/* Leaderboard / Challenge */}
      <ChallengeLeaderboard
        shareId={share.id}
        ownerName={author}
        ownerScoreCorrect={correct}
        ownerScoreTotal={total}
        ownerTakenAt={share.taken_at}
        payload={payload}
      />

      {/* Question breakdown */}
      <div className="space-y-3">
        <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground px-1">
          Question breakdown
        </h2>
        {payload.questions.map((q, qi) => {
          const picked = q.pickedIndex;
          const wasAnswered = picked !== null && picked !== undefined;
          const wasCorrect = wasAnswered && picked === q.correctIndex;
          return (
            <div key={qi} className="glass rounded-2xl p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="text-xs text-muted-foreground">Question {qi + 1}</div>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] ${
                    wasCorrect
                      ? "border-primary/30 bg-primary-soft text-primary"
                      : wasAnswered
                      ? "border-destructive/30 bg-destructive/10 text-destructive"
                      : "border-border bg-secondary text-muted-foreground"
                  }`}
                >
                  {wasCorrect ? <Check className="h-3 w-3" /> : wasAnswered ? <X className="h-3 w-3" /> : null}
                  {wasCorrect ? "Correct" : wasAnswered ? "Incorrect" : "Skipped"}
                </span>
              </div>
              <p className="mt-1 font-medium">{q.question}</p>
              <ul className="mt-3 space-y-1.5">
                {q.options.map((opt, oi) => {
                  const isCorrect = oi === q.correctIndex;
                  const isPicked = oi === picked;
                  return (
                    <li
                      key={oi}
                      className={`flex items-start gap-2 rounded-lg px-3 py-2 border text-sm ${
                        isCorrect
                          ? "border-primary/30 bg-primary-soft/60"
                          : isPicked
                          ? "border-destructive/30 bg-destructive/5"
                          : "border-transparent bg-secondary/40"
                      }`}
                    >
                      <span className="mt-0.5 shrink-0">
                        {isCorrect ? <Check className="h-4 w-4 text-primary" />
                          : isPicked ? <X className="h-4 w-4 text-destructive" />
                          : <span className="block h-4 w-4 rounded-full border border-border" />}
                      </span>
                      <span className="leading-relaxed">{opt}</span>
                      {isPicked && !isCorrect && (
                        <span className="ml-auto text-[11px] text-destructive shrink-0">their pick</span>
                      )}
                    </li>
                  );
                })}
              </ul>
              {q.explanation && (
                <p className="mt-3 text-xs text-muted-foreground border-t border-border pt-2">
                  <span className="font-medium text-foreground">Why:</span> {q.explanation}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* Watermark / upsell footer for free users */}
      {showWatermark ? (
        <div className="rounded-2xl border border-dashed border-border p-5 flex items-start gap-3 bg-card/50">
          <div className="h-9 w-9 rounded-xl bg-primary-soft text-primary grid place-items-center shrink-0">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm">
              Made with the free plan. <span className="text-muted-foreground">Upgrade to remove this watermark and unlock unlimited shares.</span>
            </p>
            <div className="mt-2">
              <Button asChild size="sm" className="rounded-full">
                <Link to="/">
                  <Crown className="h-3.5 w-3.5 mr-1.5" />
                  Try it free
                </Link>
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <p className="text-center text-xs text-muted-foreground pt-2">
          Powered by your study app
        </p>
      )}
    </div>
  );
};

export default QuizResults;
