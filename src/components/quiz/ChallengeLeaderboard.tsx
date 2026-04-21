import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Trophy, Crown, Medal, Loader2, Send, Sparkles } from "lucide-react";
import {
  fetchLeaderboardForShare,
  fetchMyAttemptForShare,
  submitChallengeAttempt,
  AlreadyAttemptedError,
  type LeaderboardEntry,
  type SharedQuizPayload,
  type SharedMCQ,
} from "@/lib/quizShare";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useTranslation } from "react-i18next";

type Props = {
  shareId: string;
  ownerName: string;
  ownerScoreCorrect: number;
  ownerScoreTotal: number;
  ownerTakenAt: string;
  payload: SharedQuizPayload;
};

type Row = LeaderboardEntry & { is_owner?: boolean };

export const ChallengeLeaderboard = ({
  shareId,
  ownerName,
  ownerScoreCorrect,
  ownerScoreTotal,
  ownerTakenAt,
  payload,
}: Props) => {
  const { user, profile } = useAuth();
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<LeaderboardEntry[]>([]);
  const [showChallenge, setShowChallenge] = useState(false);
  const [myAttempt, setMyAttempt] = useState<LeaderboardEntry | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [entries, mine] = await Promise.all([
          fetchLeaderboardForShare(shareId),
          fetchMyAttemptForShare(shareId),
        ]);
        if (cancelled) return;
        setRows(entries);
        setMyAttempt(mine);
      } catch (e) {
        console.error(e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [shareId]);

  // Combined leaderboard: owner pinned in the ranking by score
  const ranked = useMemo<Row[]>(() => {
    const ownerRow: Row = {
      id: `owner-${shareId}`,
      display_name: ownerName,
      score_correct: ownerScoreCorrect,
      score_total: ownerScoreTotal,
      attempted_at: ownerTakenAt,
      is_owner: true,
    };
    const all: Row[] = [ownerRow, ...rows];
    return all.sort((a, b) => {
      const pa = pct(a.score_correct, a.score_total);
      const pb = pct(b.score_correct, b.score_total);
      if (pb !== pa) return pb - pa;
      return new Date(a.attempted_at).getTime() - new Date(b.attempted_at).getTime();
    });
  }, [rows, ownerName, ownerScoreCorrect, ownerScoreTotal, ownerTakenAt, shareId]);

  const onSubmitted = (entry: LeaderboardEntry) => {
    setRows((prev) => {
      const filtered = prev.filter((r) => r.id !== entry.id);
      return [entry, ...filtered];
    });
    setShowChallenge(false);
    setMyAttempt(entry);
    toast.success(t("pages.challenges.scoreAdded"));
  };

  const onAlreadyAttempted = async () => {
    setShowChallenge(false);
    try {
      const [entries, mine] = await Promise.all([
        fetchLeaderboardForShare(shareId),
        fetchMyAttemptForShare(shareId),
      ]);
      setRows(entries);
      setMyAttempt(mine);
    } catch (e) {
      console.error(e);
    }
    toast.error(t("pages.challenges.alreadySubmitted"));
  };

  const defaultName =
    profile?.display_name?.trim() ||
    user?.email?.split("@")[0] ||
    "";

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground px-1">
            {t("pages.challenges.leaderboard")}
          </h2>
          <p className="text-xs text-muted-foreground px-1 mt-0.5">
            {t("pages.challenges.leaderboardSubtitle", { name: ownerName })}
          </p>
        </div>
        {!myAttempt && (
          <Button size="sm" variant="outline" onClick={() => setShowChallenge((v) => !v)}>
            <Sparkles className="h-3.5 w-3.5 mr-1.5" />
            {showChallenge ? t("pages.challenges.cancel") : t("pages.challenges.challenge")}
          </Button>
        )}
      </div>

      {myAttempt && (
        <div className="rounded-xl border border-primary/20 bg-primary-soft/40 px-4 py-3 flex items-center gap-3">
          <div className="h-8 w-8 rounded-full bg-primary/15 text-primary grid place-items-center shrink-0">
            <Trophy className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium">
              {t("pages.challenges.youScored", {
                correct: myAttempt.score_correct,
                total: myAttempt.score_total,
              })}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {t("pages.challenges.oneAttempt")}
            </p>
          </div>
        </div>
      )}

      {showChallenge && !myAttempt && (
        <ChallengeForm
          shareId={shareId}
          payload={payload}
          defaultName={defaultName}
          onSubmitted={onSubmitted}
          onAlreadyAttempted={onAlreadyAttempted}
        />
      )}

      <div className="glass rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-6 text-center">
            <Loader2 className="h-4 w-4 animate-spin mx-auto text-muted-foreground" />
            <p className="mt-2 text-xs text-muted-foreground">{t("pages.challenges.loading")}</p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {ranked.map((row, idx) => (
              <LeaderboardRow key={row.id} row={row} rank={idx + 1} />
            ))}
            {ranked.length === 1 && (
              <li className="p-4 text-center text-xs text-muted-foreground">
                {t("pages.challenges.beFirst")}
              </li>
            )}
          </ul>
        )}
      </div>
    </div>
  );
};

const ChallengeForm = ({
  shareId,
  payload,
  defaultName,
  onSubmitted,
  onAlreadyAttempted,
}: {
  shareId: string;
  payload: SharedQuizPayload;
  defaultName: string;
  onSubmitted: (entry: LeaderboardEntry) => void;
  onAlreadyAttempted: () => void;
}) => {
  const { t } = useTranslation();
  const [name, setName] = useState(defaultName);
  const [step, setStep] = useState<"start" | "quiz" | "submit">("start");
  const [picks, setPicks] = useState<(number | null)[]>(() =>
    payload.questions.map(() => null)
  );
  const [submitting, setSubmitting] = useState(false);

  const total = payload.questions.length;
  const answered = picks.filter((p) => p !== null).length;
  const score = useMemo(
    () =>
      payload.questions.reduce(
        (acc, q, i) => acc + (picks[i] === q.correctIndex ? 1 : 0),
        0
      ),
    [picks, payload.questions]
  );

  const handleSubmit = async () => {
    if (!name.trim()) {
      toast.error(t("pages.challenges.enterName"));
      return;
    }
    setSubmitting(true);
    try {
      const entry = await submitChallengeAttempt({
        shareId,
        displayName: name,
        scoreCorrect: score,
        scoreTotal: total,
      });
      onSubmitted(entry);
    } catch (e) {
      console.error(e);
      if (e instanceof AlreadyAttemptedError) {
        onAlreadyAttempted();
      } else {
        toast.error(t("pages.challenges.submitFailed"));
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (step === "start") {
    return (
      <div className="glass rounded-2xl p-5 space-y-3 animate-fade-up">
        <div>
          <label className="text-xs font-medium text-muted-foreground">{t("pages.challenges.yourName")}</label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("pages.challenges.namePlaceholder")}
            maxLength={40}
            className="mt-1.5"
          />
        </div>
        <div className="flex justify-end gap-2">
          <Button size="sm" onClick={() => setStep("quiz")} disabled={!name.trim()}>
            {t("pages.challenges.takeQuiz", { count: total })}
          </Button>
        </div>
      </div>
    );
  }

  if (step === "quiz") {
    return (
      <div className="glass rounded-2xl p-5 space-y-4 animate-fade-up">
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">
            {t("pages.challenges.answeredCount", { answered, total })}
          </p>
          <Button
            size="sm"
            variant="outline"
            disabled={answered === 0}
            onClick={() => setStep("submit")}
          >
            {t("pages.challenges.done")}
          </Button>
        </div>
        <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
          {payload.questions.map((q, qi) => (
            <ChallengeQuestion
              key={qi}
              q={q}
              index={qi}
              picked={picks[qi]}
              onPick={(opt) => {
                setPicks((prev) => {
                  const next = [...prev];
                  next[qi] = opt;
                  return next;
                });
              }}
            />
          ))}
        </div>
      </div>
    );
  }

  // submit step
  const p = total > 0 ? Math.round((score / total) * 100) : 0;
  return (
    <div className="glass rounded-2xl p-6 space-y-4 text-center animate-fade-up">
      <div className="h-12 w-12 mx-auto rounded-xl bg-primary-soft text-primary grid place-items-center">
        <Trophy className="h-6 w-6" />
      </div>
      <div>
        <div className="text-3xl font-semibold tracking-tight">
          {score} / {total}
        </div>
        <div className="text-xs text-muted-foreground mt-1">{t("pages.challenges.submitToJoin", { pct: p })}</div>
      </div>
      <div className="flex justify-center gap-2">
        <Button size="sm" variant="outline" onClick={() => setStep("quiz")}>
          {t("pages.challenges.review")}
        </Button>
        <Button size="sm" onClick={handleSubmit} disabled={submitting}>
          {submitting ? (
            <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
          ) : (
            <Send className="h-3.5 w-3.5 mr-1.5" />
          )}
          {t("pages.challenges.submitScore")}
        </Button>
      </div>
    </div>
  );
};

const ChallengeQuestion = ({
  q,
  index,
  picked,
  onPick,
}: {
  q: SharedMCQ;
  index: number;
  picked: number | null;
  onPick: (i: number) => void;
}) => {
  const { t } = useTranslation();
  return (
    <div className="rounded-xl border border-border p-4 bg-card/60">
      <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
        {t("pages.challenges.question", { num: index + 1 })}
      </div>
      <p className="mt-1 text-sm font-medium">{q.question}</p>
      <ul className="mt-3 space-y-1.5">
        {q.options.map((opt, oi) => {
          const isPicked = picked === oi;
          return (
            <li key={oi}>
              <button
                type="button"
                onClick={() => onPick(oi)}
                className={`w-full text-left flex items-start gap-2 rounded-lg px-3 py-2 border text-sm transition-colors ${
                  isPicked
                    ? "border-primary bg-primary-soft/70"
                    : "border-border hover:bg-secondary/60"
                }`}
              >
                <span
                  className={`mt-0.5 h-4 w-4 rounded-full border shrink-0 ${
                    isPicked ? "bg-primary border-primary" : "border-border"
                  }`}
                />
                <span className="leading-relaxed">{opt}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

const LeaderboardRow = ({ row, rank }: { row: Row; rank: number }) => {
  const { t, i18n } = useTranslation();
  const p = pct(row.score_correct, row.score_total);
  const medal = rank === 1 ? Crown : rank === 2 || rank === 3 ? Medal : null;
  const tone =
    rank === 1
      ? "text-amber-500"
      : rank === 2
      ? "text-zinc-400"
      : rank === 3
      ? "text-orange-500"
      : "text-muted-foreground";
  const Icon = medal;
  return (
    <li
      className={`flex items-center gap-3 px-4 py-3 ${
        row.is_owner ? "bg-primary-soft/30" : ""
      }`}
    >
      <div className={`h-7 w-7 rounded-full grid place-items-center text-xs font-semibold shrink-0 ${tone} bg-secondary/60`}>
        {Icon ? <Icon className="h-3.5 w-3.5" /> : rank}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium truncate">
            {row.display_name || t("pages.challenges.anonymous")}
          </span>
          {row.is_owner && (
            <span className="text-[10px] uppercase tracking-wide rounded-full bg-primary/15 text-primary px-1.5 py-0.5">
              {t("pages.challenges.owner")}
            </span>
          )}
        </div>
        <div className="text-[11px] text-muted-foreground">
          {new Date(row.attempted_at).toLocaleDateString(i18n.language || undefined, {
            month: "short",
            day: "numeric",
          })}
        </div>
      </div>
      <div className="text-right shrink-0">
        <div className="text-sm font-semibold tabular-nums">
          {row.score_correct}/{row.score_total}
        </div>
        <div className="text-[11px] text-muted-foreground tabular-nums">{p}%</div>
      </div>
    </li>
  );
};

function pct(c: number, t: number) {
  return t > 0 ? Math.round((c / t) * 100) : 0;
}
