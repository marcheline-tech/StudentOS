import { Flame } from "lucide-react";

const PreviewChallenges = () => (
  <div className="h-full w-full rounded-2xl bg-background/60 border border-border/60 p-5 backdrop-blur">
    <div className="flex items-center gap-3">
      <div className="h-14 w-14 rounded-2xl bg-foreground text-background grid place-items-center">
        <Flame className="h-7 w-7" />
      </div>
      <div>
        <div className="text-2xl font-bold tabular-nums">
          <span style={{ animation: "count 1.5s ease-out" }}>12</span> day streak
        </div>
        <div className="text-xs text-muted-foreground">+340 XP this week</div>
      </div>
    </div>
    <div className="mt-4 space-y-2">
      {[
        { name: "You", xp: 2840, you: true },
        { name: "Alex", xp: 2510 },
        { name: "Sam", xp: 2190 },
      ].map((p, i) => (
        <div
          key={p.name}
          className={`flex items-center gap-3 px-3 py-2 rounded-lg animate-fade-in ${
            p.you ? "bg-foreground text-background" : "bg-foreground/[0.04]"
          }`}
          style={{ animationDelay: `${i * 150}ms` }}
        >
          <span className="text-xs font-bold w-4">{i + 1}</span>
          <span className="text-xs font-medium">{p.name}</span>
          <span className="ml-auto text-xs tabular-nums">{p.xp} XP</span>
        </div>
      ))}
    </div>
  </div>
);

export default PreviewChallenges;
