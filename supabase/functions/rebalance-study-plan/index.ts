// Smart rescheduling for an existing study plan (Premium only).
// Re-distributes the workload of all incomplete days from "today" forward.
// Honors the original plan's settings (subjects, study_days, daily_minutes,
// intensity, exam_date) and replaces every future, non-completed day's
// sessions with a fresh AI-generated schedule.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

type Intensity = "light" | "balanced" | "intensive";
type Technique =
  | "active_recall"
  | "spaced_repetition"
  | "practice_questions"
  | "review"
  | "feynman";

type AISession = {
  subject: string;
  topic?: string;
  technique: Technique;
  minutes: number;
  description?: string;
};
type AIDay = { day_date: string; sessions: AISession[] };

const INTENSITY_GUIDE: Record<Intensity, string> = {
  light: "Aim slightly under the daily minute budget. Sessions 15–25min.",
  balanced: "Use the full daily budget. Sessions 25–45min.",
  intensive: "Use the full budget aggressively. Sessions 30–60min.",
};

const planTool = {
  type: "function",
  function: {
    name: "build_study_plan",
    description: "Re-balance the remaining days of an existing plan.",
    parameters: {
      type: "object",
      properties: {
        days: {
          type: "array",
          items: {
            type: "object",
            properties: {
              day_date: { type: "string" },
              sessions: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    subject: { type: "string" },
                    topic: { type: "string" },
                    technique: {
                      type: "string",
                      enum: [
                        "active_recall",
                        "spaced_repetition",
                        "practice_questions",
                        "review",
                        "feynman",
                      ],
                    },
                    minutes: { type: "integer", minimum: 5, maximum: 240 },
                    description: { type: "string" },
                  },
                  required: ["subject", "technique", "minutes", "description"],
                  additionalProperties: false,
                },
              },
            },
            required: ["day_date", "sessions"],
            additionalProperties: false,
          },
        },
      },
      required: ["days"],
      additionalProperties: false,
    },
  },
};

function dateKey(d: Date) {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function listStudyDates(start: Date, end: Date, allowedDows: Set<number>): string[] {
  const out: string[] = [];
  const cursor = new Date(
    Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()),
  );
  const last = new Date(
    Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()),
  );
  while (cursor <= last) {
    if (allowedDows.has(cursor.getUTCDay())) out.push(dateKey(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return out;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return new Response(JSON.stringify({ error: "AI not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: userData, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userData.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userId = userData.user.id;

    // Premium gate — smart rescheduling is Premium-only.
    const { data: profile } = await supabase
      .from("profiles")
      .select("is_premium, premium_until")
      .eq("user_id", userId)
      .maybeSingle();
    const isPremium =
      !!profile?.is_premium ||
      (profile?.premium_until && new Date(profile.premium_until).getTime() > Date.now());
    if (!isPremium) {
      return new Response(
        JSON.stringify({
          error: "Smart rescheduling is a Premium feature.",
          code: "free_limit_reached",
          feature: "smart rescheduling",
          limit: 0,
        }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const { plan_id } = (await req.json()) as { plan_id?: string };
    if (!plan_id) {
      return new Response(JSON.stringify({ error: "Missing plan_id" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Load plan + days + sessions
    const { data: plan, error: planErr } = await supabase
      .from("study_plans")
      .select("*")
      .eq("id", plan_id)
      .eq("user_id", userId)
      .maybeSingle();
    if (planErr || !plan) {
      return new Response(JSON.stringify({ error: "Plan not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: existingDays } = await supabase
      .from("study_plan_days")
      .select("*")
      .eq("plan_id", plan_id)
      .order("day_date", { ascending: true });

    const today = dateKey(new Date());
    const completedDates = (existingDays ?? [])
      .filter((d) => d.completed)
      .map((d) => d.day_date);

    const allowedDows = new Set<number>(
      (plan.study_days?.length ? plan.study_days : [1, 2, 3, 4, 5]).map(
        (n: number) => n % 7,
      ),
    );
    const start = new Date(`${today}T00:00:00Z`);
    const end = new Date(`${plan.exam_date}T00:00:00Z`);
    if (end < start) {
      return new Response(JSON.stringify({ error: "Exam date is in the past" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const futureDates = listStudyDates(start, end, allowedDows);
    if (futureDates.length === 0) {
      return new Response(JSON.stringify({ error: "No remaining study days before the exam" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const topicsLine = Object.entries((plan.topics ?? {}) as Record<string, string[]>)
      .filter(([, arr]) => Array.isArray(arr) && arr.length > 0)
      .map(([s, arr]) => `- ${s}: ${arr.join(", ")}`)
      .join("\n");

    const completedLine = completedDates.length
      ? `Already completed: ${completedDates.join(", ")}.`
      : "No days completed yet.";

    const systemPrompt = `You are an expert study coach re-balancing a student's plan because they fell behind or want to redistribute work. Be encouraging, realistic, and respect time budgets.`;

    const userPrompt = `Re-balance the remaining days of an existing plan from ${today} until ${plan.exam_date}.
Subjects: ${(plan.subjects as string[]).join(", ")}
${topicsLine ? `Topics:\n${topicsLine}` : "Topics: choose sensibly per subject."}
Allowed study days (0=Sun..6=Sat): ${[...allowedDows].sort().join(",")}
Daily time budget: ${plan.daily_minutes} minutes
Intensity: ${plan.intensity}. ${INTENSITY_GUIDE[plan.intensity as Intensity]}
${completedLine}

Rules:
- Output ONLY entries for these dates: ${futureDates.join(", ")}
- Each day's sessions must sum to roughly the daily budget (±15%).
- Spread subjects across the week.
- Re-cover material from completed days lightly via spaced_repetition.
- Final week: heavy on practice_questions + review.
- Each description = 1 concrete instruction.`;

    const aiResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        tools: [planTool],
        tool_choice: { type: "function", function: { name: "build_study_plan" } },
      }),
    });

    if (!aiResp.ok) {
      const txt = await aiResp.text();
      console.error("AI gateway error", aiResp.status, txt);
      if (aiResp.status === 429) {
        return new Response(JSON.stringify({ error: "AI is busy. Try again in a moment." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (aiResp.status === 402) {
        return new Response(
          JSON.stringify({ error: "AI credits exhausted. Add credits in Settings → Workspace." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({ error: "AI request failed" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const aiJson = await aiResp.json();
    const toolCall = aiJson?.choices?.[0]?.message?.tool_calls?.[0];
    if (!toolCall?.function?.arguments) {
      return new Response(JSON.stringify({ error: "AI returned no plan" }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let parsed: { days: AIDay[] };
    try {
      parsed = JSON.parse(toolCall.function.arguments);
    } catch {
      return new Response(JSON.stringify({ error: "AI returned malformed plan" }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const allowedSet = new Set(futureDates);
    const cleanedDays: AIDay[] = (parsed.days ?? [])
      .filter((d) => d?.day_date && allowedSet.has(d.day_date))
      .map((d) => ({
        day_date: d.day_date,
        sessions: (d.sessions ?? [])
          .filter((s) => s.subject && s.minutes > 0)
          .map((s) => ({
            subject: String(s.subject).slice(0, 80),
            topic: s.topic ? String(s.topic).slice(0, 120) : undefined,
            technique: (
              [
                "active_recall",
                "spaced_repetition",
                "practice_questions",
                "review",
                "feynman",
              ] as Technique[]
            ).includes(s.technique)
              ? s.technique
              : "active_recall",
            minutes: Math.max(5, Math.min(240, Math.round(s.minutes))),
            description: s.description ? String(s.description).slice(0, 400) : "",
          })),
      }))
      .filter((d) => d.sessions.length > 0)
      .sort((a, b) => (a.day_date < b.day_date ? -1 : 1));

    if (cleanedDays.length === 0) {
      return new Response(JSON.stringify({ error: "AI plan was empty" }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Replace future, non-completed days with the new sessions.
    // Strategy:
    //   1. Delete sessions of all non-completed future days (>= today).
    //   2. Delete those days themselves.
    //   3. Insert fresh days + sessions.
    const futureDayIds = (existingDays ?? [])
      .filter((d) => !d.completed && d.day_date >= today)
      .map((d) => d.id);

    if (futureDayIds.length > 0) {
      await supabase.from("study_plan_sessions").delete().in("day_id", futureDayIds);
      await supabase.from("study_plan_days").delete().in("id", futureDayIds);
    }

    const totalsPerDay = cleanedDays.map((d) =>
      d.sessions.reduce((acc, s) => acc + (s.minutes ?? 0), 0),
    );

    const dayRows = cleanedDays.map((d, i) => ({
      user_id: userId,
      plan_id,
      day_date: d.day_date,
      total_minutes: totalsPerDay[i],
    }));
    const { data: insertedDays, error: dErr } = await supabase
      .from("study_plan_days")
      .insert(dayRows)
      .select("id, day_date");
    if (dErr || !insertedDays) {
      return new Response(JSON.stringify({ error: dErr?.message ?? "Failed to insert days" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const dayIdByDate = new Map(insertedDays.map((d) => [d.day_date, d.id]));

    const sessionRows = cleanedDays.flatMap((d) =>
      d.sessions.map((s, i) => ({
        user_id: userId,
        plan_id,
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
      const { error: sErr } = await supabase.from("study_plan_sessions").insert(sessionRows);
      if (sErr) {
        return new Response(JSON.stringify({ error: sErr.message }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    // Recompute completion %
    const { data: allDays } = await supabase
      .from("study_plan_days")
      .select("completed")
      .eq("plan_id", plan_id);
    const total = (allDays ?? []).length;
    const done = (allDays ?? []).filter((d) => d.completed).length;
    const pct = total === 0 ? 0 : (done / total) * 100;
    await supabase
      .from("study_plans")
      .update({ completion_pct: pct, updated_at: new Date().toISOString() })
      .eq("id", plan_id);

    // Log generation
    await supabase.from("study_plan_generations").insert({
      user_id: userId,
      kind: "rebalance",
      plan_id,
      model: "google/gemini-2.5-flash",
    });

    return new Response(
      JSON.stringify({
        ok: true,
        days_replaced: futureDayIds.length,
        days_inserted: cleanedDays.length,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("rebalance-study-plan error", e);
    const msg = e instanceof Error ? e.message : "Unknown error";
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
