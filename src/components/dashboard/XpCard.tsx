// XP + level card for the dashboard. Subscribes to xp_events realtime so the
// bar fills as soon as awardXp() writes a row anywhere in the app.
import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { fetchTotalXp, levelFromXp } from "@/lib/xp";
import { WidgetHeader } from "./WidgetHeader";

export const XpCard = () => {
  const { user } = useAuth();
  const { t } = useTranslation();
  const [xp, setXp] = useState<number | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    fetchTotalXp().then((v) => { if (!cancelled) setXp(v); });

    const channel = supabase
      .channel(`xp-events-${user.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "xp_events", filter: `user_id=eq.${user.id}` },
        (payload) => {
          const delta = (payload.new as { delta?: number })?.delta ?? 0;
          setXp((prev) => (prev ?? 0) + delta);
        },
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [user]);

  const total = xp ?? 0;
  const { level, into, span, progress, nextLevelXp } = levelFromXp(total);
  const pct = Math.round(Math.min(1, Math.max(0, progress)) * 100);

  return (
    <div data-accent="mint" className="paper-cell p-5 h-full min-h-[260px] flex flex-col">
      <WidgetHeader
        icon={Sparkles}
        label={t("widgets.xp.label")}
        right={
          <span className="text-[10px] font-mono uppercase tracking-[0.14em] px-2 py-0.5 rounded-full bg-secondary text-foreground">
            {t("widgets.xp.level", { level })}
          </span>
        }
      />

      <div className="mt-4 text-3xl font-semibold tracking-tight tabular-nums">
        {xp === null ? "—" : total.toLocaleString()}
      </div>

      <div className="mt-auto pt-4">
        <div className="h-2 w-full rounded-full bg-secondary overflow-hidden">
          <div
            className="h-full bg-foreground transition-[width] duration-500"
            style={{ width: `${pct}%` }}
            aria-label={t("widgets.xp.ariaProgress", { pct, level: level + 1 })}
          />
        </div>
        <p className="mt-2 text-xs text-muted-foreground tabular-nums font-mono">
          {xp === null
            ? t("widgets.xp.loading")
            : t("widgets.xp.progress", {
                into,
                span,
                remaining: nextLevelXp - total,
                next: level + 1,
              })}
        </p>
      </div>
    </div>
  );
};
