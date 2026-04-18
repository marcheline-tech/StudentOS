import { useEffect, useState } from "react";
import { Flame } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { computeStreak, type StreakInfo } from "@/lib/streak";

export const StreakCard = () => {
  const { user } = useAuth();
  const [info, setInfo] = useState<StreakInfo>({
    current: 0,
    longest: 0,
    reviewedToday: false,
    totalDays: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      const s = await computeStreak(user.id);
      if (!cancelled) {
        setInfo(s);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const dayWord = info.current === 1 ? "day" : "days";
  const value = loading ? "…" : `${info.current} ${dayWord}`;

  let hint: string;
  if (loading) hint = "Loading your streak…";
  else if (info.current === 0)
    hint = "Rate one flashcard today to start your streak 🔥";
  else if (info.reviewedToday)
    hint = info.current === 1
      ? "Day 1 — keep it going tomorrow!"
      : `Best streak: ${info.longest} ${info.longest === 1 ? "day" : "days"}`;
  else hint = "Review today before midnight to keep your streak alive ⚠️";

  return (
    <div className="glass rounded-2xl p-5">
      <div className="flex items-center gap-2 text-muted-foreground text-sm">
        <span
          className={`h-8 w-8 grid place-items-center rounded-lg ${
            info.reviewedToday
              ? "bg-orange-500/15 text-orange-500"
              : "bg-primary-soft text-primary"
          }`}
        >
          <Flame className="h-5 w-5" />
        </span>
        Study streak
      </div>
      <div className="mt-3 text-3xl font-semibold tracking-tight">{value}</div>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
};
