// Dashboard "Today's Focus" widget. Shows the active plan's progress + the
// number of sessions due today. Clicks through to /study-plan.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Sparkles } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { todayKey, type StudyPlanRow } from "@/lib/studyPlan";
import { WidgetHeader } from "./WidgetHeader";

type Stats = {
  plan: StudyPlanRow;
  todaySessions: number;
  todayMinutes: number;
  totalDays: number;
  doneDays: number;
};

export function StudyPlanWidget() {
  const { user } = useAuth();
  const [data, setData] = useState<Stats | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      const { data: plans } = await supabase
        .from("study_plans")
        .select("*")
        .eq("user_id", user.id)
        .neq("status", "archived")
        .order("created_at", { ascending: false });
      // Prefer an active plan; fall back to any non-archived plan so a
      // finished plan still shows until the user explicitly archives it.
      const plan =
        plans?.find((p) => p.status === "active") ?? plans?.[0];
      if (!plan) {
        if (!cancelled) {
          setData(null);
          setLoaded(true);
        }
        return;
      }
      const [{ data: ds }, { data: today }] = await Promise.all([
        supabase
          .from("study_plan_days")
          .select("id, completed, day_date")
          .eq("plan_id", plan.id),
        supabase
          .from("study_plan_days")
          .select("id")
          .eq("plan_id", plan.id)
          .eq("day_date", todayKey())
          .maybeSingle(),
      ]);
      let todaySessions = 0;
      let todayMinutes = 0;
      if (today?.id) {
        const { data: ss } = await supabase
          .from("study_plan_sessions")
          .select("minutes, completed")
          .eq("day_id", today.id);
        todaySessions = ss?.length ?? 0;
        todayMinutes = (ss ?? []).reduce((a, s) => a + (s.minutes ?? 0), 0);
      }
      if (!cancelled) {
        setData({
          plan,
          todaySessions,
          todayMinutes,
          totalDays: ds?.length ?? 0,
          doneDays: (ds ?? []).filter((d) => d.completed).length,
        });
        setLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  if (!loaded) {
    return (
      <div className="paper-cell p-5 h-full min-h-[260px] flex flex-col">
        <WidgetHeader icon={Sparkles} label="Today's focus" />
        <div className="mt-4 h-16 rounded-xl bg-muted/40 animate-pulse" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="paper-cell p-5 h-full min-h-[260px] flex flex-col">
        <WidgetHeader icon={Sparkles} label="Today's focus" />
        <div className="mt-3 text-sm text-muted-foreground">
          No active study plan yet.
        </div>
        <Link
          to="/study-plan"
          className="mt-3 inline-flex items-center gap-1 text-xs font-medium hover:underline"
        >
          Create your study plan <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    );
  }

  const pct = data.totalDays === 0 ? 0 : Math.round((data.doneDays / data.totalDays) * 100);

  return (
    <Link to="/study-plan" className="focus-ring paper-cell p-5 h-full min-h-[260px] flex flex-col hover:bg-card/60 transition-colors">
      <WidgetHeader icon={Sparkles} label="Today's focus" />
      <div className="mt-3">
        <div className="text-sm font-medium truncate">{data.plan.title}</div>
        <div className="mt-1 text-xs text-muted-foreground">
          {data.todaySessions > 0
            ? `${data.todaySessions} session${data.todaySessions === 1 ? "" : "s"} today · ${data.todayMinutes} min`
            : "Rest day"}
        </div>
      </div>
      <div className="mt-auto">
        <Progress value={pct} className="h-1.5" />
        <div className="mt-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
          <span>{pct}% complete</span>
          <span>{data.doneDays}/{data.totalDays} days</span>
        </div>
      </div>
    </Link>
  );
}
