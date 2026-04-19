import { useEffect, useState } from "react";
import { Flame } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { computeStreak, type StreakInfo } from "@/lib/streak";
import { WidgetHeader } from "./WidgetHeader";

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
    <div data-accent="mint" className="paper-cell p-5 h-full min-h-[260px] flex flex-col">
      <WidgetHeader icon={Flame} label="Study streak" />
      <div className="mt-4 text-3xl font-semibold tracking-tight tabular-nums">{value}</div>
      <p className="mt-1 text-xs text-muted-foreground flex-1">{hint}</p>
    </div>
  );
};
