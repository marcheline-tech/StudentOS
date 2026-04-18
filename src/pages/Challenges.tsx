// Dedicated /challenges page: lists all of the user's shared quizzes with
// per-quiz attempt count, top score, and a compact leaderboard side-by-side.
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeToggle";
import { GlobalSearch } from "@/components/GlobalSearch";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import {
  Trophy,
  Users,
  ArrowLeft,
  Crown,
  Medal,
  Sparkles,
  ExternalLink,
  Loader2,
  Inbox,
} from "lucide-react";

type ShareRow = {
  id: string;
  public_slug: string;
  title: string | null;
  score_correct: number;
  score_total: number;
  created_at: string;
};

type AttemptRow = {
  id: string;
  share_id: string;
  display_name: string | null;
  score_correct: number;
  score_total: number;
  attempted_at: string;
};

type ShareWithBoard = ShareRow & {
  attempts: AttemptRow[];
  top: AttemptRow | null;
};

const Challenges = () => {
  const { user, profile, signOut } = useAuth();
  const [loading, setLoading] = useState(true);
  const [shares, setShares] = useState<ShareRow[]>([]);
  const [attempts, setAttempts] = useState<AttemptRow[]>([]);
  const [pulseShareId, setPulseShareId] = useState<string | null>(null);

  // Load shares + their attempts
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      const { data: shareRows, error: shareErr } = await supabase
        .from("quiz_shares")
        .select("id, public_slug, title, score_correct, score_total, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      if (shareErr) console.error(shareErr);
      if (cancelled) return;
      const list = (shareRows ?? []) as ShareRow[];
      setShares(list);
      if (list.length === 0) {
        setAttempts([]);
        setLoading(false);
        return;
      }
      const ids = list.map((s) => s.id);
      const { data: attemptRows, error: aErr } = await supabase
        .from("quiz_share_attempts")
        .select("id, share_id, display_name, score_correct, score_total, attempted_at")
        .in("share_id", ids)
        .order("attempted_at", { ascending: false })
        .limit(1000);
      if (aErr) console.error(aErr);
      if (cancelled) return;
      setAttempts((attemptRows ?? []) as AttemptRow[]);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  // Realtime: prepend new attempts and pulse the affected card
  useEffect(() => {
    if (!user || shares.length === 0) return;
    const shareIds = new Set(shares.map((s) => s.id));
    const channel = supabase
      .channel(`challenges-page-${user.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "quiz_share_attempts" },
        (payload) => {
          const row = payload.new as AttemptRow;
          if (!shareIds.has(row.share_id)) return;
          setAttempts((prev) => [row, ...prev].slice(0, 1000));
          setPulseShareId(row.share_id);
          window.setTimeout(() => setPulseShareId(null), 1600);
        }
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [user, shares]);

  // Group attempts by share + compute top
  const grouped = useMemo<ShareWithBoard[]>(() => {
    const byShare = new Map<string, AttemptRow[]>();
    for (const a of attempts) {
      const arr = byShare.get(a.share_id) ?? [];
      arr.push(a);
      byShare.set(a.share_id, arr);
    }
    return shares.map((s) => {
      const list = byShare.get(s.id) ?? [];
      const sorted = [...list].sort((a, b) => {
        const pa = pct(a.score_correct, a.score_total);
        const pb = pct(b.score_correct, b.score_total);
        if (pb !== pa) return pb - pa;
        return new Date(a.attempted_at).getTime() - new Date(b.attempted_at).getTime();
      });
      return { ...s, attempts: sorted, top: sorted[0] ?? null };
    });
  }, [shares, attempts]);

  const totals = useMemo(() => {
    const totalAttempts = attempts.length;
    const sharesWithAttempts = grouped.filter((g) => g.attempts.length > 0).length;
    return { totalAttempts, sharesWithAttempts };
  }, [attempts.length, grouped]);

  const ownerName =
    profile?.display_name?.trim() || user?.email?.split("@")[0] || "You";

  return (
    <main className="min-h-screen hero-bg">
      <header className="container pt-6">
        <nav className="glass rounded-2xl px-4 py-2 flex items-center justify-between">
          <Logo />
          <div className="flex items-center gap-2">
            <GlobalSearch />
            <ThemeToggle />
            <Button asChild variant="ghost" size="sm">
              <Link to="/dashboard">
                <ArrowLeft className="h-4 w-4 mr-1.5" /> Dashboard
              </Link>
            </Button>
            <Button variant="ghost" size="sm" onClick={signOut}>
              Sign out
            </Button>
          </div>
        </nav>
      </header>

      <section className="container pt-8 pb-6 animate-fade-up">
        <div className="flex items-end justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight">
              Your challenges
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Every quiz you've shared, with live leaderboards.
            </p>
          </div>
          {!loading && shares.length > 0 && (
            <div className="flex items-center gap-2 text-[10px] text-muted-foreground font-mono uppercase tracking-[0.14em]">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary/60 px-2.5 py-1">
                <Sparkles className="h-3 w-3" />
                {shares.length} quiz{shares.length === 1 ? "" : "zes"}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary/60 px-2.5 py-1">
                <Users className="h-3 w-3" />
                {totals.totalAttempts} attempt{totals.totalAttempts === 1 ? "" : "s"}
              </span>
            </div>
          )}
        </div>
      </section>

      <section className="container pb-12 animate-fade-up [animation-delay:80ms]">
        {loading ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="glass rounded-2xl p-6 min-h-[320px]">
                <div className="h-5 w-1/2 rounded bg-muted/40 animate-pulse" />
                <div className="mt-3 h-3 w-1/3 rounded bg-muted/40 animate-pulse" />
                <div className="mt-6 h-32 rounded-xl bg-muted/30 animate-pulse" />
              </div>
            ))}
          </div>
        ) : shares.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 auto-rows-fr">
            {grouped.map((g) => (
              <ChallengeCard
                key={g.id}
                share={g}
                ownerName={ownerName}
                pulse={pulseShareId === g.id}
              />
            ))}
          </div>
        )}
      </section>
    </main>
  );
};

const ChallengeCard = ({
  share,
  ownerName,
  pulse,
}: {
  share: ShareWithBoard;
  ownerName: string;
  pulse: boolean;
}) => {
  // Owner row pinned in by score
  type Row = {
    id: string;
    name: string;
    correct: number;
    total: number;
    when: string;
    isOwner?: boolean;
  };
  const ownerRow: Row = {
    id: `owner-${share.id}`,
    name: ownerName,
    correct: share.score_correct,
    total: share.score_total,
    when: share.created_at,
    isOwner: true,
  };
  const board: Row[] = [
    ownerRow,
    ...share.attempts.map((a) => ({
      id: a.id,
      name: a.display_name || "Anonymous",
      correct: a.score_correct,
      total: a.score_total,
      when: a.attempted_at,
    })),
  ].sort((a, b) => {
    const pa = pct(a.correct, a.total);
    const pb = pct(b.correct, b.total);
    if (pb !== pa) return pb - pa;
    return new Date(a.when).getTime() - new Date(b.when).getTime();
  });

  const visible = board.slice(0, 5);
  const hidden = board.length - visible.length;
  const attemptCount = share.attempts.length;

  return (
    <article
      className={`glass rounded-2xl p-5 flex flex-col min-h-[320px] transition-shadow ${
        pulse ? "ring-2 ring-foreground/30 shadow-elevated" : ""
      }`}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-semibold tracking-tight truncate">
            {share.title || "Untitled quiz"}
          </h2>
          <p className="mt-1 text-[10px] text-muted-foreground font-mono uppercase tracking-[0.14em]">
            Shared {new Date(share.created_at).toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </p>
        </div>
        <Link
          to={`/q/${share.public_slug}`}
          className="shrink-0 inline-flex items-center gap-1 text-xs text-foreground hover:opacity-70 transition"
          aria-label="Open shared quiz"
        >
          Open <ExternalLink className="h-3 w-3" />
        </Link>
      </header>

      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <div className="rounded-xl border border-border bg-card/60 p-3">
          <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground font-mono uppercase tracking-[0.14em]">
            <Users className="h-3 w-3" /> Attempts
          </div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">{attemptCount}</div>
        </div>
        <div className="rounded-xl border border-border bg-card/60 p-3">
          <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground font-mono uppercase tracking-[0.14em]">
            <Trophy className="h-3 w-3" /> Top
          </div>
          <div className="mt-1 text-2xl font-semibold tabular-nums">
            {share.top
              ? `${share.top.score_correct}/${share.top.score_total}`
              : `${share.score_correct}/${share.score_total}`}
          </div>
        </div>
      </div>

      <div className="mt-4 flex-1">
        <div className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground font-mono mb-2">
          Leaderboard
        </div>
        <ul className="rounded-xl border border-border overflow-hidden divide-y divide-border bg-card/40">
          {visible.map((row, idx) => (
            <BoardRow key={row.id} rank={idx + 1} row={row} />
          ))}
          {attemptCount === 0 && (
            <li className="px-3 py-3 text-center text-[11px] text-muted-foreground">
              No challengers yet — share your link to get started.
            </li>
          )}
          {hidden > 0 && (
            <li className="px-3 py-2 text-center">
              <Link
                to={`/q/${share.public_slug}`}
                className="text-[11px] text-foreground hover:opacity-70 transition"
              >
                View {hidden} more →
              </Link>
            </li>
          )}
        </ul>
      </div>
    </article>
  );
};

const BoardRow = ({
  rank,
  row,
}: {
  rank: number;
  row: { name: string; correct: number; total: number; isOwner?: boolean };
}) => {
  const p = pct(row.correct, row.total);
  const Icon = rank === 1 ? Crown : rank === 2 || rank === 3 ? Medal : null;
  const tone =
    rank === 1
      ? "text-foreground"
      : rank === 2 || rank === 3
      ? "text-foreground/70"
      : "text-muted-foreground";
  return (
    <li
      className={`flex items-center gap-2.5 px-3 py-2 ${
        row.isOwner ? "bg-secondary/60" : ""
      }`}
    >
      <div
        className={`h-6 w-6 rounded-full grid place-items-center text-[11px] font-semibold shrink-0 ${tone} bg-secondary/60 font-mono tabular-nums`}
      >
        {Icon ? <Icon className="h-3 w-3" /> : rank}
      </div>
      <div className="min-w-0 flex-1 flex items-center gap-1.5">
        <span className="text-xs font-medium truncate">{row.name}</span>
        {row.isOwner && (
          <span className="text-[9px] uppercase tracking-[0.14em] rounded-full bg-foreground/10 text-foreground px-1.5 py-0.5 font-mono">
            You
          </span>
        )}
      </div>
      <div className="text-right shrink-0">
        <div className="text-xs font-semibold tabular-nums">
          {row.correct}/{row.total}
        </div>
        <div className="text-[10px] text-muted-foreground tabular-nums">{p}%</div>
      </div>
    </li>
  );
};

const EmptyState = () => (
  <div className="glass rounded-2xl p-10 text-center max-w-xl mx-auto">
    <div className="h-12 w-12 mx-auto rounded-xl bg-secondary text-foreground grid place-items-center">
      <Inbox className="h-6 w-6" />
    </div>
    <h2 className="mt-4 text-lg font-semibold">No challenges yet</h2>
    <p className="mt-2 text-sm text-muted-foreground">
      Take a quiz on one of your notes, then tap "Beat my score" on the results
      page to share it with friends.
    </p>
    <Button asChild className="mt-6 rounded-full">
      <Link to="/notes">
        <Sparkles className="h-3.5 w-3.5 mr-1.5" />
        Make a quiz
      </Link>
    </Button>
  </div>
);

function pct(c: number, t: number) {
  return t > 0 ? Math.round((c / t) * 100) : 0;
}

const ChallengesWithLoader = () => {
  const { loading } = useAuth();
  if (loading) {
    return (
      <main className="min-h-screen hero-bg grid place-items-center">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </main>
    );
  }
  return <Challenges />;
};

export default ChallengesWithLoader;
