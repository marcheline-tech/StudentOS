import { useEffect, useState } from "react";
import { Flame } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/hooks/useAuth";
import { computeStreak, type StreakInfo } from "@/lib/streak";
import { WidgetHeader } from "./WidgetHeader";

export const StreakCard = () => {
  const { user } = useAuth();
  const { t } = useTranslation();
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

  const dayWord = info.current === 1 ? t("widgets.streak.day") : t("widgets.streak.days");
  const value = loading ? "…" : `${info.current} ${dayWord}`;

  let hint: string;
  if (loading) hint = t("widgets.streak.loading");
  else if (info.current === 0) hint = t("widgets.streak.start");
  else if (info.reviewedToday)
    hint = info.current === 1
      ? t("widgets.streak.day1")
      : t("widgets.streak.best", {
          count: info.longest,
          unit: info.longest === 1 ? t("widgets.streak.day") : t("widgets.streak.days"),
        });
  else hint = t("widgets.streak.warning");

  return (
    <div data-accent="mint" className="paper-cell p-5 h-full min-h-[260px] flex flex-col">
      <WidgetHeader icon={Flame} label={t("widgets.streak.label")} />
      <div className="mt-4 text-3xl font-semibold tracking-tight tabular-nums">{value}</div>
      <p className="mt-1 text-xs text-muted-foreground flex-1">{hint}</p>
    </div>
  );
};
