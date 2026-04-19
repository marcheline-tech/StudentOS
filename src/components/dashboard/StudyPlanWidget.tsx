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
        .eq("status", "active")
        .order("created_at", { ascending: false })
        .limit(1);
      const plan = plans?.[0];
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
      <Link
        to="/study-plan"
        className="paper-cell p-5 h-full min-h-[260px] flex flex-col hover:bg-card/60 transition-colors group"
      >
        <WidgetHeader icon={Sparkles} label="Today's focus" />
        <div className="mt-4 flex flex-col items-start gap-3 flex-1">
          <div className="h-10 w-10 rounded-xl bg-foreground/5 text-foreground/70 grid place-items-center">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <div className="text-sm font-semibold tracking-tight">
              No plan yet
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Tell us about your exam and we'll build a daily plan that tells you exactly what to study.
            </p>
          </div>
        </div>
        <div className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-full bg-foreground text-background text-xs font-medium px-3 py-2 group-hover:opacity-90 transition-opacity">
          Create your first plan <ArrowRight className="h-3.5 w-3.5" />
        </div>
      </Link>
    );
  }

  const pct = data.totalDays === 0 ? 0 : Math.round((data.doneDays / data.totalDays) * 100);

  return (
    <Link to="/study-plan" className="paper-cell p-5 h-full min-h-[260px] flex flex-col hover:bg-card/60 transition-colors">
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
