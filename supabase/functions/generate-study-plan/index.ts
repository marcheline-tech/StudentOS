// Generate a personalized day-by-day study plan via Lovable AI Gateway.
// Free plan: max 3 generations per rolling 7 days. Premium: unlimited.
// Returns a structured plan (days + sessions) which the client persists.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const FREE_WEEKLY_LIMIT = 3;

type Intensity = "light" | "balanced" | "intensive";
type Technique = "active_recall" | "spaced_repetition" | "practice_questions" | "review" | "feynman";

type GenInput = {
  exam_date: string; // YYYY-MM-DD
  subjects: string[];
  topics: Record<string, string[]>;
  daily_minutes: number;
  intensity: Intensity;
  study_days: number[]; // 0..6, Sun..Sat
  start_date?: string; // optional override (default: today)
  kind?: "create" | "regenerate" | "rebalance";
};

type AISession = {
  subject: string;
  topic?: string;
  technique: Technique;
  minutes: number;
  description?: string;
};
type AIDay = {
  day_date: string;
  sessions: AISession[];
};

const INTENSITY_GUIDE: Record<Intensity, string> = {
  light: "Aim slightly under the daily minute budget. Keep sessions short (15–25min).",
  balanced: "Use the full daily budget. Mix techniques. Sessions 25–45min.",
  intensive: "Use the full budget aggressively. Sessions 30–60min. Add practice-question blocks.",
};

const planTool = {
  type: "function",
  function: {
    name: "build_study_plan",
    description: "Build a day-by-day study plan from now until the exam.",
    parameters: {
      type: "object",
      properties: {
        days: {
          type: "array",
          description: "Each item is one calendar day (only days the user studies).",
          items: {
            type: "object",
            properties: {
              day_date: { type: "string", description: "ISO date YYYY-MM-DD." },
              sessions: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    subject: { type: "string" },
                    topic: { type: "string" },
                    technique: {
                      type: "string",
                      enum: ["active_recall", "spaced_repetition", "practice_questions", "review", "feynman"],
                    },
                    minutes: { type: "integer", minimum: 5, maximum: 240 },
                    description: { type: "string", description: "1-sentence concrete instruction." },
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
  const cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  const last = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()));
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

    // Premium check
    const { data: profile } = await supabase
      .from("profiles")
      .select("is_premium, premium_until")
      .eq("user_id", userId)
      .maybeSingle();
    const isPremium =
      !!profile?.is_premium ||
      (profile?.premium_until && new Date(profile.premium_until).getTime() > Date.now());

    // Free-tier rate-limit check (rolling 7 days)
    if (!isPremium) {
      const { data: usedRow } = await supabase.rpc("study_plan_generations_last_7d");
      const used = (typeof usedRow === "number" ? usedRow : 0) ?? 0;
      if (used >= FREE_WEEKLY_LIMIT) {
        return new Response(
          JSON.stringify({
            error: `Free plan includes ${FREE_WEEKLY_LIMIT} plan generations per week.`,
            code: "free_limit_reached",
            feature: "study plan generations",
            limit: FREE_WEEKLY_LIMIT,
            used,
          }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
    }

    const input = (await req.json()) as GenInput;

    // Validate
    if (!input.exam_date || !Array.isArray(input.subjects) || input.subjects.length === 0) {
      return new Response(JSON.stringify({ error: "Missing exam_date or subjects" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const allowedDows = new Set<number>(
      (input.study_days?.length ? input.study_days : [1, 2, 3, 4, 5]).map((n) => n % 7),
    );
    const startStr = input.start_date ?? dateKey(new Date());
    const start = new Date(`${startStr}T00:00:00Z`);
    const end = new Date(`${input.exam_date}T00:00:00Z`);
    if (end < start) {
      return new Response(JSON.stringify({ error: "Exam date must be in the future" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const dates = listStudyDates(start, end, allowedDows);
    if (dates.length === 0) {
      return new Response(JSON.stringify({ error: "No study days between today and the exam" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const dailyMinutes = Math.max(10, Math.min(600, Number(input.daily_minutes ?? 60)));
    const intensity: Intensity = (input.intensity ?? "balanced") as Intensity;

    const topicsLine = Object.entries(input.topics ?? {})
      .filter(([, arr]) => Array.isArray(arr) && arr.length > 0)
      .map(([s, arr]) => `- ${s}: ${arr.join(", ")}`)
      .join("\n");

    const systemPrompt = `You are an expert study coach. You design realistic, motivating, day-by-day study plans for students. Always honor the time budget and respect the listed study days. Never schedule on excluded days.`;

    const userPrompt = `Build a study plan from ${startStr} to ${input.exam_date} (the exam date).
Subjects: ${input.subjects.join(", ")}
${topicsLine ? `Topics:\n${topicsLine}` : "Topics: choose sensibly per subject."}
Allowed study days (0=Sun..6=Sat): ${[...allowedDows].sort().join(",")}
Daily time budget: ${dailyMinutes} minutes
Intensity: ${intensity}. ${INTENSITY_GUIDE[intensity]}

Rules:
- Output ONLY entries for these dates: ${dates.join(", ")}
- Each day's sessions must sum to roughly the daily budget (±15%).
- Use a healthy mix of techniques: active_recall (default), spaced_repetition (frequent), practice_questions (closer to exam), review (mid-plan), feynman (sparingly).
- Spread subjects across the week — don't do one subject for many days in a row.
- The week before the exam should be heavy on practice_questions + review of weak spots.
- Each session description must be a single concrete instruction (not "study Biology"; instead "Active recall: list all 8 phases of mitosis from memory, then check.").`;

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
        return new Response(
          JSON.stringify({ error: "AI is busy. Try again in a moment." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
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

    // Filter to allowed dates & sanitize
    const allowedSet = new Set(dates);
    const cleanedDays: AIDay[] = (parsed.days ?? [])
      .filter((d) => d?.day_date && allowedSet.has(d.day_date))
      .map((d) => ({
        day_date: d.day_date,
        sessions: (d.sessions ?? [])
          .filter((s) => s.subject && s.minutes > 0)
          .map((s) => ({
            subject: String(s.subject).slice(0, 80),
            topic: s.topic ? String(s.topic).slice(0, 120) : undefined,
            technique: (["active_recall", "spaced_repetition", "practice_questions", "review", "feynman"] as Technique[]).includes(s.technique)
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

    // Log generation (used for the rolling weekly limit)
    await supabase.from("study_plan_generations").insert({
      user_id: userId,
      kind: input.kind ?? "create",
      model: "google/gemini-2.5-flash",
    });

    return new Response(
      JSON.stringify({
        days: cleanedDays,
        meta: {
          allowed_dates: dates,
          intensity,
          daily_minutes: dailyMinutes,
          model: "google/gemini-2.5-flash",
        },
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("generate-study-plan error", e);
    const msg = e instanceof Error ? e.message : "Unknown error";
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
