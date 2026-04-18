// XP + level card for the dashboard. Subscribes to xp_events realtime so the
// bar fills as soon as awardXp() writes a row anywhere in the app.
import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { fetchTotalXp, levelFromXp } from "@/lib/xp";

export const XpCard = () => {
  const { user } = useAuth();
  const [xp, setXp] = useState<number | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    fetchTotalXp().then((v) => { if (!cancelled) setXp(v); });

    // Realtime: any new xp_events row → optimistically bump the total.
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
    <div className="glass rounded-2xl p-5">
      <div className="flex items-center gap-2 text-muted-foreground text-sm">
        <span className="h-8 w-8 grid place-items-center rounded-lg bg-primary-soft text-primary">
          <Sparkles className="h-5 w-5" />
        </span>
        XP
      </div>

      <div className="mt-3 flex items-baseline justify-between gap-3">
        <div className="text-3xl font-semibold tracking-tight tabular-nums">
          {xp === null ? "—" : total.toLocaleString()}
        </div>
        <div className="text-xs font-medium px-2 py-0.5 rounded-full bg-primary/10 text-primary">
          Lv {level}
        </div>
      </div>

      <div className="mt-3 h-2 w-full rounded-full bg-secondary overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-primary to-primary/70 transition-[width] duration-500"
          style={{ width: `${pct}%` }}
          aria-label={`${pct}% to level ${level + 1}`}
        />
      </div>
      <p className="mt-2 text-xs text-muted-foreground tabular-nums">
        {xp === null ? "Loading…" : `${into} / ${span} XP to Lv ${level + 1} · ${nextLevelXp - total} to go`}
      </p>
    </div>
  );
};
