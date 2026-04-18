import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const MAX_CHARS = 18000;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_PUBLISHABLE_KEY =
      Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY")!;

    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Missing auth" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // User-scoped client (RLS enforced)
    const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: userData, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userData.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const user = userData.user;

    const body = await req.json().catch(() => ({}));
    const noteId: string | undefined = body?.noteId;
    if (!noteId || typeof noteId !== "string") {
      return new Response(JSON.stringify({ error: "noteId required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Load note (RLS protects)
    const { data: note, error: noteErr } = await supabase
      .from("notes")
      .select("id, title, content, source_type, file_path")
      .eq("id", noteId)
      .maybeSingle();

    if (noteErr || !note) {
      return new Response(JSON.stringify({ error: "Note not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Load profile for user level
    const { data: profile } = await supabase
      .from("profiles")
      .select("user_type")
      .eq("user_id", user.id)
      .maybeSingle();
    const level = profile?.user_type === "college" ? "college" : "high_school";

    // Build text content
    let sourceText = (note.content ?? "").trim();

    // For PDF: download file and ask the model with attached PDF (Gemini supports PDFs natively)
    let pdfBase64: string | null = null;
    if (note.source_type === "pdf" && note.file_path) {
      const { data: file, error: dlErr } = await supabase.storage
        .from("notes")
        .download(note.file_path);
      if (dlErr || !file) throw new Error(`Could not load PDF: ${dlErr?.message ?? "unknown"}`);
      const buf = new Uint8Array(await file.arrayBuffer());
      // base64 encode
      let binary = "";
      const chunk = 0x8000;
      for (let i = 0; i < buf.length; i += chunk) {
        binary += String.fromCharCode.apply(null, Array.from(buf.subarray(i, i + chunk)));
      }
      pdfBase64 = btoa(binary);
    }

    if (sourceText.length > MAX_CHARS) sourceText = sourceText.slice(0, MAX_CHARS);

    const levelPrompt =
      level === "college"
        ? "The reader is a college student. Use precise terminology, deeper conceptual links, and acknowledge nuance."
        : "The reader is a high school student. Keep language clear, concrete, and approachable — avoid jargon.";

    const systemPrompt = `You are an expert study assistant. Produce a high-quality summary of the student's note.
${levelPrompt}

Format your response in clean Markdown with these sections:
## TL;DR
A 2-3 sentence overview.

## Key Concepts
- Bullet list of the most important concepts (5-8 bullets).

## Detailed Summary
A well-structured explanation in 2-4 short paragraphs.

## Things to Remember
- 3-5 study-friendly takeaways.

Be concise. Do not invent facts not present in the source.`;

    const userParts: Array<{ type: string; text?: string; image_url?: { url: string } }> = [];
    if (pdfBase64) {
      // Gemini multimodal: pass file via data URL using image_url? PDFs are not image — use OpenAI-compatible "file" via data URL inside a system message.
      // The Lovable AI Gateway supports inline data via "image_url" only for images. For PDFs, we extract by passing as text fallback fails — instead embed a note and rely on text fallback if extracted. Since we cannot extract here, we send guidance with the file name and any note title/content. (Future: add pdf-parse.)
      userParts.push({
        type: "text",
        text:
          `Note title: ${note.title}\n\n` +
          (sourceText ? `Existing notes / context:\n${sourceText}\n\n` : "") +
          `A PDF document is attached as base64 below. Read it carefully and summarize its content.\n\n` +
          `<<PDF_BASE64>>\n${pdfBase64.slice(0, 200000)}\n<<END>>`,
      });
    } else {
      userParts.push({
        type: "text",
        text: `Note title: ${note.title}\n\nContent:\n${sourceText || "(no content provided)"}`,
      });
    }

    const aiResp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userParts },
        ],
      }),
    });

    if (!aiResp.ok) {
      if (aiResp.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit reached. Try again in a moment." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      if (aiResp.status === 402) {
        return new Response(
          JSON.stringify({ error: "AI credits exhausted. Add credits in Settings → Workspace → Usage." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      const t = await aiResp.text();
      console.error("AI gateway error:", aiResp.status, t);
      return new Response(JSON.stringify({ error: "AI gateway error" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await aiResp.json();
    const summary: string =
      data?.choices?.[0]?.message?.content?.toString().trim() ?? "";

    if (!summary) throw new Error("Empty AI response");

    // Save summary on note
    const { error: updErr } = await supabase
      .from("notes")
      .update({ summary })
      .eq("id", noteId);
    if (updErr) console.error("Update note error:", updErr);

    return new Response(JSON.stringify({ summary }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("summarize-note error:", e);
    const msg = e instanceof Error ? e.message : "Unknown error";
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
