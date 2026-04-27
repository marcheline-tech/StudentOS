// Generate quizzes, flashcards, mind maps and tables from a note using Lovable AI.
// Honors per-user free-tier daily caps via shared/dailyLimit.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { checkDailyLimit, logUsage } from "../_shared/dailyLimit.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

type Mode = "flashcards" | "mcq" | "open" | "mindmap" | "table";
type Technique = "active_recall" | "spaced_repetition" | "blurting" | "feynman" | "default";
type Difficulty = "easy" | "medium" | "hard" | "exam";

const DIFFICULTY_GUIDANCE: Record<Difficulty, string> = {
  easy: "Use straightforward recall questions, obvious-but-plausible distractors, and simple wording.",
  medium: "Use balanced comprehension questions with plausible distractors and concise explanations.",
  hard: "Use nuanced application questions that require connecting ideas, with highly plausible distractors.",
  exam: "Use exam-style scenario questions with realistic stems, common traps, and explanation of the tested concept.",
};

const TECHNIQUE_GUIDANCE: Record<Technique, string> = {
  default: "",
  active_recall:
    "Optimize for ACTIVE RECALL: phrase items as direct retrieval prompts. Avoid giving away the answer in the question stem. Force the learner to retrieve the concept from memory.",
  spaced_repetition:
    "Optimize for SPACED REPETITION: keep each item atomic (one fact per card), short, and unambiguous so it can be reviewed many times without context.",
  blurting:
    "Optimize for BLURTING: questions should be broad recall prompts that ask the learner to brain-dump everything they know about a topic, with the answer being a thorough checklist of key points.",
  feynman:
    "Optimize for the FEYNMAN TECHNIQUE: questions should ask the learner to explain a concept in plain, simple language as if teaching a beginner. Model answers should be analogy-rich and jargon-free.",
};

const toolFor = (mode: Mode, count: number, difficulty: Difficulty = "medium") => {
  if (mode === "flashcards") {
    return {
      type: "function",
      function: {
        name: "make_flashcards",
        description: `Create exactly ${count} concise study flashcards.`,
        parameters: {
          type: "object",
          properties: {
            cards: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  front: { type: "string", description: "Term, concept, or short question" },
                  back: { type: "string", description: "Clear, concise definition or answer" },
                },
                required: ["front", "back"],
                additionalProperties: false,
              },
            },
          },
          required: ["cards"],
          additionalProperties: false,
        },
      },
    };
  }
  if (mode === "mcq") {
    return {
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
                  options: {
                    type: "array",
                    items: { type: "string" },
                    minItems: 4,
                    maxItems: 4,
                  },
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
    };
  }
  if (mode === "open") {
    return {
      type: "function",
      function: {
        name: "make_open_questions",
        description: `Create exactly ${count} open-ended study questions with model answers.`,
        parameters: {
          type: "object",
          properties: {
            questions: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  question: { type: "string" },
                  answer: { type: "string", description: "A thorough model answer (2-4 sentences)." },
                },
                required: ["question", "answer"],
                additionalProperties: false,
              },
            },
          },
          required: ["questions"],
          additionalProperties: false,
        },
      },
    };
  }
  if (mode === "mindmap") {
    return {
      type: "function",
      function: {
        name: "make_mindmap",
        description: "Create a neatly organized hierarchical mind map of the note's main concepts. Use 4-6 balanced branches, short labels, and max 3 levels deep.",
        parameters: {
          type: "object",
          properties: {
            root: { type: "string", description: "Central topic of the mind map." },
            branches: {
              type: "array",
              description: "3-7 main branches off the root.",
              items: {
                type: "object",
                properties: {
                  label: { type: "string" },
                  children: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        label: { type: "string" },
                        children: {
                          type: "array",
                          items: { type: "object", properties: { label: { type: "string" } }, required: ["label"], additionalProperties: false },
                        },
                      },
                      required: ["label"],
                      additionalProperties: false,
                    },
                  },
                },
                required: ["label", "children"],
                additionalProperties: false,
              },
            },
          },
          required: ["root", "branches"],
          additionalProperties: false,
        },
      },
    };
  }
  // table
  return {
    type: "function",
    function: {
      name: "make_table",
      description: "Create a structured comparison/data table summarizing the note.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string" },
          columns: {
            type: "array",
            items: { type: "string" },
            minItems: 2,
            maxItems: 5,
            description: "2-5 column headers.",
          },
          rows: {
            type: "array",
            description: `Approximately ${count} rows of data, each row aligned to the columns.`,
            items: {
              type: "array",
              items: { type: "string" },
            },
          },
        },
        required: ["title", "columns", "rows"],
        additionalProperties: false,
      },
    },
  };
};

const FREE_LIMITS: Record<Mode, number> = {
  flashcards: 3,
  mcq: 3,
  open: 3,
  mindmap: 2,
  table: 2,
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
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json().catch(() => ({}));
    const noteId: string | undefined = body.noteId;
    const mode: Mode = (body.mode ?? "flashcards") as Mode;
    const technique: Technique = (body.technique ?? "default") as Technique;
    const sourceIds: string[] = Array.isArray(body.sourceIds)
      ? body.sourceIds.filter((id: unknown) => typeof id === "string")
      : [];
    const rawDifficulty = String(body.difficulty ?? "medium");
    const difficulty: Difficulty = ["easy", "medium", "hard", "exam"].includes(rawDifficulty)
      ? rawDifficulty as Difficulty
      : "medium";
    const count: number = Math.min(Math.max(Number(body.count) || 6, 3), 12);
    if (!noteId || !["flashcards", "mcq", "open", "mindmap", "table"].includes(mode)) {
      return new Response(JSON.stringify({ error: "noteId and valid mode required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Free-tier daily cap
    const limit = await checkDailyLimit(supabase, userData.user.id, {
      reason: `study_set_${mode}`,
      freeMax: FREE_LIMITS[mode],
      featureLabel: `${mode === "mcq" ? "quizzes" : mode === "open" ? "open-ended sets" : mode + "s"}`,
    });
    if (!limit.allowed) return limit.response;

    const { data: note, error: noteErr } = await supabase
      .from("notes")
      .select("id, title, content, summary")
      .eq("id", noteId)
      .maybeSingle();
    if (noteErr || !note) {
      return new Response(JSON.stringify({ error: "Note not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: noteSources } = await supabase
      .from("note_sources")
      .select("id, title, source_type, content, url, file_name")
      .eq("note_id", noteId)
      .order("position", { ascending: true })
      .order("created_at", { ascending: true });

    const selectedSet = new Set(sourceIds);
    const useMainNote = sourceIds.length === 0 || selectedSet.has(noteId);
    const selectedSources = (noteSources ?? []).filter((source) => sourceIds.length === 0 || selectedSet.has(source.id));
    const sourceParts = [
      useMainNote ? [
        `Source: ${note.title} (main note)`,
        note.summary && note.summary.trim().length > 40 ? note.summary : note.content ?? "",
      ].filter(Boolean).join("\n") : "",
      ...selectedSources.map((source) => [
        `Source: ${source.title ?? source.file_name ?? source.url ?? "Untitled"} (${source.source_type})`,
        source.url ? `URL: ${source.url}` : "",
        source.content ?? (source.file_name ? `Attached file: ${source.file_name}` : ""),
      ].filter(Boolean).join("\n")),
    ].filter((part) => part.trim().length > 0);
    const source = sourceParts.join("\n\n---\n\n");
    if (!source || source.trim().length < 20) {
      return new Response(
        JSON.stringify({ error: "Selected sources do not have enough text yet. Add text snippets or summarize the note first." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Adapt to the user's level
    const { data: profile } = await supabase
      .from("profiles")
      .select("user_type")
      .eq("user_id", userData.user.id)
      .maybeSingle();
    const levelHint = profile?.user_type === "college"
      ? "Reader is a college student — use precise terminology and acknowledge nuance."
      : "Reader is a high school student — keep wording clear and concrete; minimize jargon.";

    const techniqueHint = TECHNIQUE_GUIDANCE[technique] ?? "";

    const systemPrompt =
      "You are a study coach. Create high-quality study materials grounded ONLY in the provided note. " +
      "Do not invent facts. Keep wording concise and student-friendly. " +
      levelHint +
      (techniqueHint ? ` ${techniqueHint}` : "");

    const modeLabel =
      mode === "flashcards" ? "flashcards"
      : mode === "mcq" ? "multiple-choice questions"
      : mode === "open" ? "open-ended questions"
      : mode === "mindmap" ? "a mind map"
      : "a comparison/data table";

    const userPrompt =
      `Note title: ${note.title}\n\nNote content:\n${source.slice(0, 8000)}\n\n` +
      `Generate ${mode === "mindmap" || mode === "table" ? "" : count + " "}${modeLabel} that cover the most important ideas.` +
      (mode === "mcq" ? ` Difficulty: ${difficulty}. ${DIFFICULTY_GUIDANCE[difficulty]}` : "") +
      (mode === "mindmap" ? " Organize it like a clean NotebookLM-style concept map: balanced branches, compact labels, no duplicate ideas, and clear parent-child relationships." : "");

    const tool = toolFor(mode, count, difficulty);
    const aiRes = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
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
        tools: [tool],
        tool_choice: { type: "function", function: { name: tool.function.name } },
      }),
    });

    if (aiRes.status === 429) {
      return new Response(JSON.stringify({ error: "Rate limit reached, please try again shortly." }), {
        status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (aiRes.status === 402) {
      return new Response(JSON.stringify({ error: "AI credits exhausted. Add funds to continue." }), {
        status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!aiRes.ok) {
      const t = await aiRes.text();
      console.error("AI gateway error", aiRes.status, t);
      return new Response(JSON.stringify({ error: "AI gateway error" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const json = await aiRes.json();
    const call = json?.choices?.[0]?.message?.tool_calls?.[0];
    const argsStr = call?.function?.arguments ?? "{}";
    let parsed: unknown = {};
    try { parsed = JSON.parse(argsStr); } catch { parsed = {}; }

    // Track usage (no XP, just for daily cap counting)
    logUsage(supabase, userData.user.id, `study_set_${mode}`, 0).catch(() => {});

    return new Response(JSON.stringify({ mode, technique, data: parsed }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("generate-study-set error", e);
    const msg = e instanceof Error ? e.message : "Unknown error";
    return new Response(JSON.stringify({ error: msg }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
