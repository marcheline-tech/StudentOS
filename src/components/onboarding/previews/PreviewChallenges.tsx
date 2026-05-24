import { Flame, Trophy } from "lucide-react";

const PreviewChallenges = () => (
  <div className="relative h-full w-full overflow-hidden rounded-2xl bg-gradient-to-br from-foreground/[0.04] to-foreground/[0.01] border border-border/60 p-5 flex flex-col">
    <div className="flex items-center gap-2 text-xs font-medium text-foreground/80">
      <Trophy className="h-3.5 w-3.5" /> Challenges
    </div>

    <div className="mt-4 flex items-center gap-4">
      <div
        className="flex items-center gap-2 rounded-xl bg-foreground text-background px-3 py-2"
        style={{ animation: "pop 0.5s ease-out both" }}
      >
        <Flame className="h-4 w-4" />
        <div className="leading-tight">
          <div className="text-[9px] uppercase tracking-wider opacity-70">Streak</div>
          <div className="text-lg font-semibold tabular-nums" style={{ animation: "count 0.6s ease-out 0.2s both" }}>
            12d
          </div>
        </div>
      </div>
      <div
        className="rounded-xl bg-foreground/[0.06] border border-border/60 px-3 py-2"
        style={{ animation: "pop 0.5s ease-out 0.15s both" }}
      >
        <div className="text-[9px] uppercase tracking-wider text-muted-foreground">XP</div>
        <div className="text-lg font-semibold tabular-nums" style={{ animation: "count 0.6s ease-out 0.35s both" }}>
          1,840
        </div>
      </div>
    </div>

    <div className="mt-5 space-y-1.5">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Leaderboard</div>
      {[
        { n: "You", v: 1840 },
        { n: "Sam", v: 1620 },
        { n: "Riya", v: 1410 },
      ].map((r, i) => (
        <div
          key={r.n}
          className="flex items-center gap-2"
          style={{ animation: `slide-up 0.5s ease-out ${0.4 + i * 0.12}s both` }}
        >
          <span className="text-[10px] w-4 text-muted-foreground">{i + 1}.</span>
          <span className="text-xs flex-1">{r.n}</span>
          <div className="flex-1 h-1.5 rounded-full bg-foreground/10 overflow-hidden">
            <div
              className="h-full bg-foreground"
              style={{ animation: `grow 1.2s ease-out ${0.6 + i * 0.12}s both`, width: `${(r.v / 1840) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  </div>
);

export default PreviewChallenges;
