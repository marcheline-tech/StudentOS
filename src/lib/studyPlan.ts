// Client helpers for the AI Study Plan System.
// All heavy logic (AI generation) lives in the edge function. This file only
// orchestrates persistence + integration with calendar / tasks / streak.
import { supabase } from "@/integrations/supabase/client";
import { invokeAI } from "@/lib/aiInvoke";
import { fetchGcalConnection, pushEventToGoogle } from "@/lib/gcal";
import type { Database } from "@/integrations/supabase/types";

export type StudyPlanRow = Database["public"]["Tables"]["study_plans"]["Row"];
export type StudyPlanDayRow = Database["public"]["Tables"]["study_plan_days"]["Row"];
export type StudyPlanSessionRow = Database["public"]["Tables"]["study_plan_sessions"]["Row"];
export type Intensity = Database["public"]["Enums"]["study_plan_intensity"];
export type Technique = Database["public"]["Enums"]["study_technique"];

export const FREE_WEEKLY_GENERATIONS = 3;

export const TECHNIQUE_LABEL: Record<Technique, string> = {
  active_recall: "Active recall",
  spaced_repetition: "Spaced repetition",
  practice_questions: "Practice questions",
  review: "Review",
  feynman: "Feynman",
};

export const INTENSITY_LABEL: Record<Intensity, string> = {
  light: "Light",
  balanced: "Balanced",
  intensive: "Intensive",
};

export const DOW_LABEL = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// Local YYYY-MM-DD (used for "today" comparisons; the plan stores UTC dates).
export function todayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function daysBetween(a: string, b: string): number {
  const da = new Date(a + "T00:00:00").getTime();
  const db = new Date(b + "T00:00:00").getTime();
  return Math.round((db - da) / (24 * 60 * 60 * 1000));
}

export type GenInput = {
  exam_date: string;
  subjects: string[];
  topics: Record<string, string[]>;
  daily_minutes: number;
  intensity: Intensity;
  study_days: number[];
};

type GenResponse = {
  days: {
    day_date: string;
    sessions: {
      subject: string;
      topic?: string;
      technique: Technique;
      minutes: number;
      description?: string;
    }[];
  }[];
  meta: Record<string, unknown>;
};

/**
 * Generate via AI + persist a brand-new plan. Returns the new plan id.
 * Honors the free-plan weekly limit through the edge function (which throws
 * AILimitError that opens the upgrade modal).
 */
export async function createPlan(
  userId: string,
  input: GenInput,
  title?: string,
): Promise<string> {
  const ai = await invokeAI<GenResponse>("generate-study-plan", {
    body: input,
    // Smart Plans are premium-gated — consume the one-time trial on success.
    consumesTrial: true,
  });

  const totalMinutesPerDay = ai.days.map((d) =>
    d.sessions.reduce((acc, s) => acc + (s.minutes ?? 0), 0),
  );

  const planTitle =
    title?.trim() ||
    `${input.subjects.slice(0, 2).join(" + ")}${input.subjects.length > 2 ? " +" : ""} · until ${input.exam_date}`;

  const { data: plan, error: planErr } = await supabase
    .from("study_plans")
    .insert({
      user_id: userId,
      title: planTitle,
      exam_date: input.exam_date,
      subjects: input.subjects,
      topics: input.topics as never,
      daily_minutes: input.daily_minutes,
      intensity: input.intensity,
      study_days: input.study_days,
      status: "active",
      generation_meta: ai.meta as never,
    })
    .select("id")
    .single();
  if (planErr || !plan) throw new Error(planErr?.message ?? "Failed to create plan");

  // Insert days
  const dayRows = ai.days.map((d, i) => ({
    user_id: userId,
    plan_id: plan.id,
    day_date: d.day_date,
    total_minutes: totalMinutesPerDay[i],
  }));
  const { data: insertedDays, error: daysErr } = await supabase
    .from("study_plan_days")
    .insert(dayRows)
    .select("id, day_date");
  if (daysErr || !insertedDays) throw new Error(daysErr?.message ?? "Failed to create days");

  const dayIdByDate = new Map(insertedDays.map((d) => [d.day_date, d.id]));

  // Insert sessions
  const sessionRows = ai.days.flatMap((d) =>
    d.sessions.map((s, i) => ({
      user_id: userId,
      plan_id: plan.id,
      day_id: dayIdByDate.get(d.day_date)!,
      position: i,
      subject: s.subject,
      topic: s.topic ?? null,
      technique: s.technique,
      minutes: s.minutes,
      description: s.description ?? null,
    })),
  );
  if (sessionRows.length > 0) {
    const { error: sessErr } = await supabase.from("study_plan_sessions").insert(sessionRows);
    if (sessErr) throw new Error(sessErr.message);
  }

  return plan.id;
}

/** Mark a single session as completed/uncompleted; recompute the day total below. */
export async function setSessionDone(sessionId: string, done: boolean) {
  const { error } = await supabase
    .from("study_plan_sessions")
    .update({ completed: done, completed_at: done ? new Date().toISOString() : null })
    .eq("id", sessionId);
  if (error) throw error;
}

export async function setSessionSkipped(sessionId: string, skipped: boolean) {
  const { error } = await supabase
    .from("study_plan_sessions")
    .update({ skipped })
    .eq("id", sessionId);
  if (error) throw error;
}

/** Mark the entire day complete via the SECURITY DEFINER RPC (also bumps streak). */
export async function markDayComplete(dayId: string): Promise<{
  ok: boolean;
  reason?: string;
  completion_pct?: number;
  plan_completed?: boolean;
}> {
  const { data, error } = await supabase.rpc("mark_plan_day_complete", { _day_id: dayId });
  if (error) throw error;
  return (data ?? { ok: false }) as never;
}

/** Add this session to the user's tasks list. Returns the task id. */
export async function addSessionToTasks(
  session: StudyPlanSessionRow,
  dayDate: string,
): Promise<string | null> {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return null;
  // Default due time: 9pm on the session's day
  const due = new Date(`${dayDate}T21:00:00`);
  const title = `${session.subject}${session.topic ? ` — ${session.topic}` : ""} · ${session.minutes} min`;
  const { data, error } = await supabase
    .from("tasks")
    .insert({
      user_id: u.user.id,
      title,
      notes: session.description ?? null,
      due_at: due.toISOString(),
      priority: "medium",
      status: "todo",
    })
    .select("id")
    .single();
  if (error) throw error;

  await supabase.from("study_plan_sessions").update({ task_id: data.id }).eq("id", session.id);
  return data.id;
}

/**
 * Add this session to the calendar as a study event at a default time.
 * If the user has a Google Calendar connection, the event is also pushed
 * to Google in the background (best-effort — failures don't surface).
 */
export async function addSessionToCalendar(
  session: StudyPlanSessionRow,
  dayDate: string,
): Promise<string | null> {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return null;

  // Naive scheduling: stack sessions starting at 17:00, 18:00, … on that day.
  const baseHour = 17 + (session.position ?? 0);
  const start = new Date(`${dayDate}T00:00:00`);
  start.setHours(baseHour, 0, 0, 0);
  const end = new Date(start);
  end.setMinutes(end.getMinutes() + session.minutes);

  const title = `📚 ${session.subject}${session.topic ? `: ${session.topic}` : ""}`;
  const { data, error } = await supabase
    .from("calendar_events")
    .insert({
      user_id: u.user.id,
      title,
      description: session.description ?? null,
      starts_at: start.toISOString(),
      ends_at: end.toISOString(),
      kind: "study",
      sync_status: "local",
    })
    .select("id")
    .single();
  if (error) throw error;

  await supabase
    .from("study_plan_sessions")
    .update({ calendar_event_id: data.id })
    .eq("id", session.id);

  // Best-effort Google push — only if user has connected Google Calendar.
  void (async () => {
    try {
      const conn = await fetchGcalConnection();
      if (conn) await pushEventToGoogle(data.id, "upsert");
    } catch (e) {
      console.warn("gcal push (plan session) failed", e);
    }
  })();

  return data.id;
}

/** Add every non-skipped session in a day to calendar in one click. */
export async function addDayToCalendar(
  sessions: StudyPlanSessionRow[],
  dayDate: string,
): Promise<number> {
  let n = 0;
  for (const s of sessions) {
    if (s.skipped || s.calendar_event_id) continue;
    await addSessionToCalendar(s, dayDate);
    n++;
  }
  return n;
}

/**
 * Premium-only: ask the AI to redistribute the workload of all incomplete
 * future days. Replaces those days' sessions in place.
 */
export async function rebalancePlan(planId: string): Promise<{
  ok: boolean;
  days_replaced?: number;
  days_inserted?: number;
}> {
  return invokeAI("rebalance-study-plan", { body: { plan_id: planId } });
}

/**
 * Returns a streak-warning state based on the user's plan_streak_last_day.
 *   - "ok"          → completed today (or has no streak yet)
 *   - "at_risk"     → has a streak, completed yesterday, today not yet done
 *   - "will_reset"  → has a streak, missed yesterday too — completing today
 *                     resets to 1 (still better than nothing)
 */
export type PlanStreakStatus = "ok" | "at_risk" | "will_reset";
export function planStreakStatus(
  current: number,
  lastDay: string | null | undefined,
): PlanStreakStatus {
  if (!current || current <= 0 || !lastDay) return "ok";
  const today = todayKey();
  if (lastDay === today) return "ok";
  // Compute yesterday in local time
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const yesterday = `${y}-${m}-${day}`;
  if (lastDay === yesterday) return "at_risk";
  return "will_reset";
}

export async function deletePlan(planId: string): Promise<void> {
  const { error } = await supabase.from("study_plans").delete().eq("id", planId);
  if (error) throw error;
}

export async function archivePlan(planId: string): Promise<void> {
  const { error } = await supabase
    .from("study_plans")
    .update({ status: "archived" })
    .eq("id", planId);
  if (error) throw error;
}
