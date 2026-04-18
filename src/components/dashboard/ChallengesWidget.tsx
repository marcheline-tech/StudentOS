// Live "Challenges" widget — shows total attempts across the owner's shared
// quizzes plus the current top score. Subscribes to realtime inserts on
// quiz_share_attempts so the badge updates the moment a friend takes a quiz.
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Trophy, Users, Sparkles, ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { WidgetHeader } from "./WidgetHeader";

type ShareRow = {
  id: string;
  public_slug: string;
  title: string | null;
};

type AttemptRow = {
  id: string;
  share_id: string;
  display_name: string | null;
  score_correct: number;
  score_total: number;
  attempted_at: string;
};

type TopAttempt = AttemptRow & { slug: string; quizTitle: string | null };

export function ChallengesWidget() {
  const { user } = useAuth();
  const [shares, setShares] = useState<ShareRow[]>([]);
  const [attempts, setAttempts] = useState<AttemptRow[]>([]);
  const [pulse, setPulse] = useState(false);
  const [loading, setLoading] = useState(true);

  // Initial load: fetch the user's shares, then attempts on those shares.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      const { data: shareRows } = await supabase
        .from("quiz_shares")
        .select("id, public_slug, title")
        .eq("user_id", user.id);
      if (cancelled) return;
      const list = (shareRows ?? []) as ShareRow[];
      setShares(list);
      if (list.length === 0) {
        setAttempts([]);
        setLoading(false);
        return;
      }
      const ids = list.map((s) => s.id);
      const { data: attemptRows } = await supabase
        .from("quiz_share_attempts")
        .select("id, share_id, display_name, score_correct, score_total, attempted_at")
        .in("share_id", ids)
        .order("attempted_at", { ascending: false })
        .limit(500);
      if (cancelled) return;
      setAttempts((attemptRows ?? []) as AttemptRow[]);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  // Realtime subscription so the badge updates live when friends submit.
  useEffect(() => {
    if (!user || shares.length === 0) return;
    const shareIds = new Set(shares.map((s) => s.id));
    const channel = supabase
      .channel(`challenges-${user.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "quiz_share_attempts" },
        (payload) => {
          const row = payload.new as AttemptRow;
          if (!shareIds.has(row.share_id)) return;
          setAttempts((prev) => [row, ...prev].slice(0, 500));
          setPulse(true);
          window.setTimeout(() => setPulse(false), 1600);
        }
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [user, shares]);

  const { total, top } = useMemo(() => {
    const shareById = new Map(shares.map((s) => [s.id, s]));
    let topAttempt: TopAttempt | null = null;
    let topPct = -1;
    for (const a of attempts) {
      const pct = a.score_total > 0 ? a.score_correct / a.score_total : 0;
      if (pct > topPct) {
        topPct = pct;
        const s = shareById.get(a.share_id);
        topAttempt = { ...a, slug: s?.public_slug ?? "", quizTitle: s?.title ?? null };
      }
    }
    return { total: attempts.length, top: topAttempt };
  }, [attempts, shares]);

  if (!user) return null;

  // Don't render anything if the user has never shared a quiz — keeps dashboard clean.
  if (!loading && shares.length === 0) return null;

  return (
    <div className="glass rounded-2xl p-5 min-h-[220px] flex flex-col">
      <WidgetHeader
        accent="mint"
        icon={Trophy}
        label="Challenges"
        right={
          total > 0 ? (
            <span
              className={`inline-flex items-center gap-1 rounded-full bg-secondary text-foreground px-2 py-0.5 text-[10px] font-mono uppercase tracking-[0.14em] transition-transform ${
                pulse ? "animate-pulse scale-110" : ""
              }`}
              aria-live="polite"
            >
              <Sparkles className="h-3 w-3" />
              {total}
            </span>
          ) : undefined
        }
      />

      {loading ? (
        <div className="mt-4 flex-1 rounded-xl bg-muted/40 animate-pulse" />
      ) : total === 0 ? (
        <div className="mt-4 flex-1 rounded-xl border border-dashed border-border grid place-items-center text-center px-4 py-6">
          <p className="text-sm text-muted-foreground max-w-xs">
            Share a quiz with friends to see their scores here.
          </p>
        </div>
      ) : (
        <div className="mt-4 space-y-3 flex-1 flex flex-col">
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-border bg-card/60 p-3">
              <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                <Users className="h-3 w-3" /> Attempts
              </div>
              <div className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{total}</div>
            </div>
            <div className="rounded-xl border border-border bg-card/60 p-3">
              <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground">
                <Trophy className="h-3 w-3" /> Top
              </div>
              <div className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">
                {top ? `${top.score_correct}/${top.score_total}` : "—"}
              </div>
            </div>
          </div>

          {top && (
            <div className="rounded-xl border border-border bg-card/60 p-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-medium truncate">{top.display_name || "Anonymous"}</div>
                  <div className="text-xs text-muted-foreground truncate">
                    {top.quizTitle || "Quiz"}
                  </div>
                </div>
                {top.slug && (
                  <Link
                    to={`/q/${top.slug}`}
                    className="shrink-0 inline-flex items-center gap-1 text-xs text-foreground hover:opacity-70"
                  >
                    View <ArrowRight className="h-3 w-3" />
                  </Link>
                )}
              </div>
            </div>
          )}

          <Link
            to="/challenges"
            className="mt-auto text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground hover:text-foreground text-center"
          >
            View all →
          </Link>
        </div>
      )}
    </div>
  );
}
