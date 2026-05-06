// Generate a multiple-choice quiz from the user's existing notes & uploaded
// sources for a free-form topic. NO web sources are fetched — content comes
// only from the user's library (notes + note_sources). The resulting set is
// saved as a study_sets row anchored to the best-matched note so it shows up
// in that note's "Recent" quizzes list.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { checkDailyLimit, logUsage } from "../_shared/dailyLimit.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

type Difficulty = "easy" | "medium" | "hard" | "exam";

const DIFFICULTY_GUIDANCE: Record<Difficulty, string> = {
  easy: "Use straightforward recall questions with simple wording.",
  medium: "Use balanced comprehension questions with plausible distractors and concise explanations.",
  hard: "Use nuanced application questions that require connecting ideas, with highly plausible distractors.",
  exam: "Use exam-style scenario questions with realistic stems, common traps, and explanation of the tested concept.",
};

const mcqTool = (count: number, difficulty: Difficulty) => ({
  type: "function",
  function: {
    name: "make_mcq",
    description: `Create exactly ${count} ${difficulty} multiple-choice questions with 4 options each.`,
    parameters: {
      type: "object",
      properties: {
        questions: {
          type: "array",
          items: {
            type: "object",
            properties: {
              question: { type: "string" },
              options: { type: "array", items: { type: "string" }, minItems: 4, maxItems: 4 },
              correctIndex: { type: "integer", minimum: 0, maximum: 3 },
              explanation: { type: "string" },
            },
            required: ["question", "options", "correctIndex", "explanation"],
            additionalProperties: false,
          },
        },
      },
      required: ["questions"],
      additionalProperties: false,
    },
  },
});

type MatchedSource = {
  noteId: string;
  noteTitle: string;
  sourceTitle: string;
  kind: "note" | "source";
  text: string;
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const authHeader = req.headers.get("Authorization") ?? "";
    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userData.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userId = userData.user.id;

    const body = await req.json().catch(() => ({}));
    const topic: string = String(body.topic ?? "").trim();
    const rawDifficulty = String(body.difficulty ?? "medium");
    const difficulty: Difficulty = (["easy", "medium", "hard", "exam"] as const).includes(rawDifficulty as Difficulty)
      ? (rawDifficulty as Difficulty) : "medium";
    const count: number = Math.min(Math.max(Number(body.count) || 8, 3), 12);
    if (topic.length < 2) {
      return new Response(JSON.stringify({ error: "Topic is required." }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Free-tier daily cap (reuse mcq counter)
    const limit = await checkDailyLimit(supabase, userId, {
      reason: "study_set_mcq", freeMax: 3, featureLabel: "quizzes",
    });
    if (!limit.allowed) return limit.response;

    // 1) Find matching notes (ranked FTS). RLS scopes to current user.
    const matched: MatchedSource[] = [];
    const noteContext = new Map<string, { id: string; title: string }>();
    try {
      const { data: noteRows } = await supabase.rpc("search_notes_ranked", { q: topic, max_results: 12 });
      for (const n of (noteRows ?? []) as Array<{ id: string; title: string | null; content: string | null; summary: string | null }>) {
        const text = [n.summary, n.content].filter(Boolean).join("\n\n").trim();
        if (!text) continue;
        const title = n.title ?? "Untitled";
        noteContext.set(n.id, { id: n.id, title });
        matched.push({ noteId: n.id, noteTitle: title, sourceTitle: title, kind: "note", text });
      }
    } catch (e) {
      console.warn("search_notes_ranked failed, falling back to ILIKE", e);
    }

    // 2) Fallback / supplement: ILIKE search over notes + note_sources.
    const tokens = topic.split(/\s+/).filter((t) => t.length >= 2).slice(0, 4);
    const orFor = (cols: string[]) => cols.flatMap((c) => tokens.map((t) => `${c}.ilike.%${t}%`)).join(",");

    if (matched.length < 8) {
      const { data: extraNotes } = await supabase
        .from("notes")
        .select("id, title, content, summary")
        .or(orFor(["title", "content", "summary"]))
        .limit(12);
      for (const n of (extraNotes ?? []) as Array<{ id: string; title: string | null; content: string | null; summary: string | null }>) {
        if (noteContext.has(n.id)) continue;
        const text = [n.summary, n.content].filter(Boolean).join("\n\n").trim();
        if (!text) continue;
        const title = n.title ?? "Untitled";
        noteContext.set(n.id, { id: n.id, title });
        matched.push({ noteId: n.id, noteTitle: title, sourceTitle: title, kind: "note", text });
      }
    }

    // Search uploaded sources by title/content.
    const { data: srcRows } = await supabase
      .from("note_sources")
      .select("id, note_id, title, content, file_name, source_type")
      .or(orFor(["title", "content", "file_name"]))
      .limit(20);

    // For sources whose parent note isn't loaded yet, fetch the note title.
    const missingNoteIds = Array.from(
      new Set(((srcRows ?? []) as Array<{ note_id: string }>).map((r) => r.note_id).filter((id) => !noteContext.has(id))),
    );
    if (missingNoteIds.length > 0) {
      const { data: parentNotes } = await supabase
        .from("notes")
        .select("id, title")
        .in("id", missingNoteIds);
      for (const n of (parentNotes ?? []) as Array<{ id: string; title: string | null }>) {
        noteContext.set(n.id, { id: n.id, title: n.title ?? "Untitled" });
      }
    }

    for (const s of (srcRows ?? []) as Array<{ id: string; note_id: string; title: string | null; content: string | null; file_name: string | null; source_type: string }>) {
      const text = (s.content ?? "").trim();
      if (!text) continue;
      const parent = noteContext.get(s.note_id);
      matched.push({
        noteId: s.note_id,
        noteTitle: parent?.title ?? "Untitled",
        sourceTitle: s.title ?? s.file_name ?? `(${s.source_type})`,
        kind: "source",
        text,
      });
    }

    if (matched.length === 0) {
      return new Response(JSON.stringify({
        error: "No matching content in your notes or uploaded materials.",
        code: "no_matches",
      }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // 3) Pick anchor note = note with the most matched material.
    const weight = new Map<string, number>();
    for (const m of matched) weight.set(m.noteId, (weight.get(m.noteId) ?? 0) + m.text.length);
    const anchorId = [...weight.entries()].sort((a, b) => b[1] - a[1])[0][0];
    const anchor = noteContext.get(anchorId)!;

    // 4) Build the source corpus (cap each chunk to keep within token budget).
    const PER_CHUNK = 1800;
    const TOTAL_CAP = 9000;
    let total = 0;
    const usedSources: { noteId: string; noteTitle: string; sourceTitle: string; kind: "note" | "source" }[] = [];
    const chunks: string[] = [];
    for (const m of matched) {
      const slice = m.text.slice(0, PER_CHUNK);
      if (total + slice.length > TOTAL_CAP) break;
      total += slice.length;
      chunks.push(`### ${m.noteTitle} — ${m.sourceTitle}\n${slice}`);
      usedSources.push({ noteId: m.noteId, noteTitle: m.noteTitle, sourceTitle: m.sourceTitle, kind: m.kind });
    }
    const corpus = chunks.join("\n\n---\n\n");

    // 5) Adapt to user level
    const { data: profile } = await supabase
      .from("profiles").select("user_type").eq("user_id", userId).maybeSingle();
    const levelHint = profile?.user_type === "college"
      ? "Reader is a college student — use precise terminology and acknowledge nuance."
      : "Reader is a high school student — keep wording clear and concrete; minimize jargon.";

    const systemPrompt =
      "You are a study coach. Create a focused multiple-choice quiz on the user's TOPIC, " +
      "grounded ONLY in the provided source excerpts from the user's own notes and uploaded materials. " +
      "Do not invent facts and do not use outside knowledge. If a fact isn't supported by the excerpts, do not test it. " +
      levelHint;

    const userPrompt =
      `Topic: ${topic}\n\n` +
      `Excerpts from the user's notes & uploads:\n\n${corpus}\n\n` +
      `Generate ${count} multiple-choice questions about "${topic}" using only these excerpts. ` +
      `Difficulty: ${difficulty}. ${DIFFICULTY_GUIDANCE[difficulty]}`;

    const tool = mcqTool(count, difficulty);
    const aiRes = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${LOVABLE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        tools: [tool],
        tool_choice: { type: "function", function: { name: tool.function.name } },
      }),
    });

    if (aiRes.status === 429) {
      return new Response(JSON.stringify({ error: "Rate limit reached, please try again shortly." }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    if (aiRes.status === 402) {
      return new Response(JSON.stringify({ error: "AI credits exhausted. Add funds to continue." }),
        { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    if (!aiRes.ok) {
      const t = await aiRes.text();
      console.error("AI gateway error", aiRes.status, t);
      return new Response(JSON.stringify({ error: "AI gateway error" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const json = await aiRes.json();
    const call = json?.choices?.[0]?.message?.tool_calls?.[0];
    const argsStr = call?.function?.arguments ?? "{}";
    let parsed: { questions?: unknown[] } = {};
    try { parsed = JSON.parse(argsStr); } catch { parsed = {}; }
    const questions = Array.isArray(parsed.questions) ? parsed.questions : [];
    if (questions.length === 0) {
      return new Response(JSON.stringify({ error: "Couldn't build a quiz from the matched material." }),
        { status: 422, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // 6) Save as study_sets row anchored to the strongest-matching note.
    const payload = {
      questions,
      meta: {
        kind: "topic_quiz",
        topic,
        difficulty,
        generated_at: new Date().toISOString(),
        sources: usedSources,
      },
    };
    const { data: inserted, error: insErr } = await supabase
      .from("study_sets")
      .insert({ user_id: userId, note_id: anchorId, mode: "mcq", payload })
      .select("id")
      .single();
    if (insErr) {
      console.error("save study_set failed", insErr);
      return new Response(JSON.stringify({ error: "Couldn't save the quiz." }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    logUsage(supabase, userId, "study_set_mcq", 0).catch(() => {});

    return new Response(JSON.stringify({
      studySetId: inserted.id,
      noteId: anchorId,
      noteTitle: anchor.title,
      questionCount: questions.length,
      sourcesUsed: usedSources.length,
      sources: usedSources,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error("generate-topic-quiz error", e);
    const msg = e instanceof Error ? e.message : "Unknown error";
    return new Response(JSON.stringify({ error: msg }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
