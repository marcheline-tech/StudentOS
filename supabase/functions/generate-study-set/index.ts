// Generate quizzes and flashcards from a note using Lovable AI
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

type Mode = "flashcards" | "mcq" | "open";

const toolFor = (mode: Mode, count: number) => {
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
        description: `Create exactly ${count} multiple-choice questions with 4 options each.`,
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
    const count: number = Math.min(Math.max(Number(body.count) || 6, 3), 12);
    if (!noteId || !["flashcards", "mcq", "open"].includes(mode)) {
      return new Response(JSON.stringify({ error: "noteId and valid mode required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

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

    const source = (note.summary && note.summary.trim().length > 40)
      ? note.summary
      : (note.content ?? "");
    if (!source || source.trim().length < 20) {
      return new Response(
        JSON.stringify({ error: "Note has no summary or content yet. Summarize it first." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const systemPrompt =
      "You are a study coach. Create high-quality study materials grounded ONLY in the provided note. " +
      "Do not invent facts. Keep wording concise and student-friendly.";
    const userPrompt =
      `Note title: ${note.title}\n\nNote content:\n${source.slice(0, 8000)}\n\n` +
      `Generate ${count} ${mode === "flashcards" ? "flashcards" : mode === "mcq" ? "multiple-choice questions" : "open-ended questions"} that cover the most important ideas.`;

    const tool = toolFor(mode, count);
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

    return new Response(JSON.stringify({ mode, data: parsed }), {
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
