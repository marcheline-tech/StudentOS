// Smart Question Solver — accepts a text prompt and/or an image (data URL),
// asks Lovable AI to produce a structured step-by-step explanation in two
// modes (standard + ELI10), and persists the session to solver_sessions.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { checkDailyLimit, logUsage } from "../_shared/dailyLimit.ts";

const FREE_DAILY_SOLVES = 3;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

type SolveBody = {
  prompt?: string;
  imageDataUrl?: string; // data:image/...;base64,XXX
  imagePath?: string;    // optional storage path already uploaded by client
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return new Response(JSON.stringify({ error: "LOVABLE_API_KEY not configured" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const authHeader = req.headers.get("Authorization") ?? "";
    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: auth, error: authErr } = await supabase.auth.getUser();
    if (authErr || !auth.user) {
      return new Response(JSON.stringify({ error: "Not authenticated" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userId = auth.user.id;

    // Free-tier daily cap
    const limit = await checkDailyLimit(supabase, userId, {
      reason: "question_solved",
      freeMax: FREE_DAILY_SOLVES,
      featureLabel: "question solves",
    });
    if (!limit.allowed) return limit.response;
    const isPremium = limit.isPremium;

    // Premium users get OpenAI GPT-5 with medium reasoning for sharper, more
    // detailed step-by-step solutions. Free users stay on Gemini Flash.
    const model = isPremium ? "openai/gpt-5" : "google/gemini-2.5-flash";

    const body = (await req.json().catch(() => ({}))) as SolveBody;
    const prompt = (body.prompt ?? "").trim();
    const imageDataUrl = body.imageDataUrl?.trim();
    const imagePath = body.imagePath?.trim();

    if (!prompt && !imageDataUrl) {
      return new Response(JSON.stringify({ error: "Provide a question or an image." }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (prompt && prompt.length > 4000) {
      return new Response(JSON.stringify({ error: "Question is too long (max 4000 chars)." }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (imageDataUrl && imageDataUrl.length > 8 * 1024 * 1024) {
      return new Response(JSON.stringify({ error: "Image is too large (max ~6MB)." }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const inputKind: "text" | "image" | "mixed" =
      imageDataUrl && prompt ? "mixed" : imageDataUrl ? "image" : "text";

    // Insert pending session row up-front so we always have a record.
    const { data: session, error: insertErr } = await supabase
      .from("solver_sessions")
      .insert({
        user_id: userId,
        input_kind: inputKind,
        prompt: prompt || null,
        image_path: imagePath || null,
        model,
      })
      .select("id")
      .single();
    if (insertErr || !session) {
      console.error("Failed to create session", insertErr);
      return new Response(JSON.stringify({ error: "Couldn't start a solver session." }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const sessionId = session.id as string;

    const systemPrompt = [
      "You are an expert tutor. The student will give you a question (text and/or an image of a problem).",
      "Carefully read the question. If an image is included, transcribe what is shown before solving.",
      "Return TWO explanations of the same answer:",
      "  1) standard — clear, step-by-step solution at a typical study level.",
      "  2) eli10 — the same answer re-explained for a 10-year-old: short sentences, simple words, fun analogies.",
      "Both explanations must arrive at the same final answer. Use markdown for steps and lists.",
      "If the question is unclear, do your best with reasonable assumptions and state them.",
    ].join(" ");

    const userContent: Array<Record<string, unknown>> = [];
    if (prompt) userContent.push({ type: "text", text: prompt });
    else userContent.push({ type: "text", text: "Solve the question shown in the image." });
    if (imageDataUrl) {
      userContent.push({ type: "image_url", image_url: { url: imageDataUrl } });
    }

    const aiBody: Record<string, unknown> = {
      model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userContent },
      ],
      tools: [
        {
          type: "function",
          function: {
            name: "submit_solution",
            description: "Return a structured solution with two explanations.",
            parameters: {
              type: "object",
              properties: {
                question_summary: {
                  type: "string",
                  description: "One-sentence restatement of the question.",
                },
                final_answer: {
                  type: "string",
                  description: "The final answer in concise form.",
                },
                standard: {
                  type: "object",
                  properties: {
                    steps: {
                      type: "array",
                      items: { type: "string" },
                      description: "Ordered solution steps in markdown.",
                    },
                    summary: { type: "string", description: "1-2 sentence wrap-up." },
                  },
                  required: ["steps", "summary"],
                  additionalProperties: false,
                },
                eli10: {
                  type: "object",
                  properties: {
                    steps: {
                      type: "array",
                      items: { type: "string" },
                      description: "Ordered steps explained for a 10-year-old.",
                    },
                    summary: { type: "string", description: "Friendly 1-2 sentence wrap-up." },
                  },
                  required: ["steps", "summary"],
                  additionalProperties: false,
                },
              },
              required: ["question_summary", "final_answer", "standard", "eli10"],
              additionalProperties: false,
            },
          },
        },
      ],
      tool_choice: { type: "function", function: { name: "submit_solution" } },
    };
    if (isPremium) {
      // Extra reasoning depth on Premium for harder math/logic problems.
      aiBody.reasoning = { effort: "medium" };
    }

    const aiRes = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(aiBody),
    });

    if (aiRes.status === 429) {
      await supabase.from("solver_sessions").update({ error: "rate_limited" }).eq("id", sessionId);
      return new Response(JSON.stringify({ error: "Rate limit reached. Please try again in a moment." }), {
        status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (aiRes.status === 402) {
      await supabase.from("solver_sessions").update({ error: "payment_required" }).eq("id", sessionId);
      return new Response(JSON.stringify({ error: "AI credits exhausted. Add credits in Settings → Workspace → Usage." }), {
        status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!aiRes.ok) {
      const t = await aiRes.text();
      console.error("AI gateway error", aiRes.status, t);
      await supabase.from("solver_sessions").update({ error: `ai_${aiRes.status}` }).eq("id", sessionId);
      return new Response(JSON.stringify({ error: "The AI couldn't process this question." }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await aiRes.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    const argsRaw = toolCall?.function?.arguments;
    let answer: Record<string, unknown> | null = null;
    if (argsRaw) {
      try { answer = typeof argsRaw === "string" ? JSON.parse(argsRaw) : argsRaw; }
      catch (e) { console.error("Tool args parse failed", e); }
    }
    if (!answer) {
      const text = data.choices?.[0]?.message?.content;
      if (text) answer = { final_answer: "", question_summary: "", standard: { steps: [String(text)], summary: "" }, eli10: { steps: [], summary: "" } };
    }
    if (!answer) {
      await supabase.from("solver_sessions").update({ error: "no_answer" }).eq("id", sessionId);
      return new Response(JSON.stringify({ error: "The AI returned an empty answer." }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    await supabase
      .from("solver_sessions")
      .update({ answer })
      .eq("id", sessionId);

    logUsage(supabase, userId, "question_solved", 0).catch(() => {});

    return new Response(JSON.stringify({ sessionId, answer }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("solve-question error", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
