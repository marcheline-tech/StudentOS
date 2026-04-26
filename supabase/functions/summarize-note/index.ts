import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { checkDailyLimit, logUsage } from "../_shared/dailyLimit.ts";

const FREE_DAILY_SUMMARIES = 3;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const MAX_CHARS = 18000;

// Cap inline media sent to the model (Gemini supports inline data; keep under ~15MB to stay safe)
const MAX_INLINE_BYTES = 14 * 1024 * 1024;

function bufferToBase64(buf: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < buf.length; i += chunk) {
    binary += String.fromCharCode.apply(null, Array.from(buf.subarray(i, i + chunk)));
  }
  return btoa(binary);
}

function guessMime(sourceType: string, fileName: string | null): string {
  const ext = (fileName ?? "").toLowerCase().split(".").pop() ?? "";
  if (sourceType === "pdf") return "application/pdf";
  if (sourceType === "image") {
    if (ext === "png") return "image/png";
    if (ext === "webp") return "image/webp";
    if (ext === "heic" || ext === "heif") return "image/heic";
    return "image/jpeg";
  }
  if (sourceType === "audio") {
    if (ext === "wav") return "audio/wav";
    if (ext === "ogg") return "audio/ogg";
    if (ext === "webm") return "audio/webm";
    if (ext === "m4a" || ext === "mp4") return "audio/mp4";
    if (ext === "flac") return "audio/flac";
    return "audio/mpeg";
  }
  if (sourceType === "video") {
    if (ext === "mov") return "video/quicktime";
    if (ext === "webm") return "video/webm";
    if (ext === "mkv") return "video/x-matroska";
    if (ext === "avi") return "video/x-msvideo";
    return "video/mp4";
  }
  return "application/octet-stream";
}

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

    // Free-tier daily cap
    const limit = await checkDailyLimit(supabase, user.id, {
      reason: "summary_generated",
      freeMax: FREE_DAILY_SUMMARIES,
      featureLabel: "summaries",
    });
    if (!limit.allowed) return limit.response;

    const body = await req.json().catch(() => ({}));
    const noteId: string | undefined = body?.noteId;
    if (!noteId || typeof noteId !== "string") {
      return new Response(JSON.stringify({ error: "noteId required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: note, error: noteErr } = await supabase
      .from("notes")
      .select("id, title, content, source_type, file_path, file_name")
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
      .select("title, source_type, content, url, file_path, file_name")
      .eq("note_id", noteId)
      .order("position", { ascending: true })
      .order("created_at", { ascending: true });

    const { data: profile } = await supabase
      .from("profiles")
      .select("user_type")
      .eq("user_id", user.id)
      .maybeSingle();
    const level = profile?.user_type === "college" ? "college" : "high_school";

    let sourceText = (note.content ?? "").trim();
    const extraText = (noteSources ?? [])
      .filter((source) => source.source_type === "text" || source.source_type === "link")
      .map((source) => [
        `Source: ${source.title ?? source.file_name ?? source.url ?? "Untitled"}`,
        source.url ? `URL: ${source.url}` : "",
        source.content ?? "",
      ].filter(Boolean).join("\n"))
      .join("\n\n---\n\n");
    if (extraText) sourceText = [sourceText, extraText].filter(Boolean).join("\n\n--- Additional sources ---\n\n");

    // Build multimodal user content. Gemini (via OpenAI-compatible gateway) accepts inline files
    // as `image_url` data URLs for images, PDFs and audio.
    type Part =
      | { type: "text"; text: string }
      | { type: "image_url"; image_url: { url: string } };

    const parts: Part[] = [];

    const sourceType = note.source_type as "text" | "pdf" | "image" | "audio" | "video" | "link";
    const needsMedia = (sourceType === "pdf" || sourceType === "image" || sourceType === "audio" || sourceType === "video") && !!note.file_path;

    if (needsMedia) {
      const { data: file, error: dlErr } = await supabase.storage
        .from("notes")
        .download(note.file_path!);
      if (dlErr || !file) throw new Error(`Could not load file: ${dlErr?.message ?? "unknown"}`);
      const buf = new Uint8Array(await file.arrayBuffer());
      if (buf.length > MAX_INLINE_BYTES) {
        return new Response(
          JSON.stringify({ error: "File too large to process. Try a smaller file." }),
          { status: 413, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      const mime = guessMime(sourceType, note.file_name);
      const b64 = bufferToBase64(buf);
      parts.push({ type: "image_url", image_url: { url: `data:${mime};base64,${b64}` } });
    }

    for (const source of (noteSources ?? []).filter((s) => ["pdf", "image", "audio", "video"].includes(s.source_type) && s.file_path)) {
      const { data: file } = await supabase.storage.from("notes").download(source.file_path!);
      if (!file) continue;
      const buf = new Uint8Array(await file.arrayBuffer());
      if (buf.length > MAX_INLINE_BYTES) continue;
      const mime = guessMime(source.source_type, source.file_name);
      parts.push({ type: "image_url", image_url: { url: `data:${mime};base64,${bufferToBase64(buf)}` } });
    }

    if (sourceText.length > MAX_CHARS) sourceText = sourceText.slice(0, MAX_CHARS);

    const intro =
      sourceType === "image"
        ? `An image is attached. First, perform OCR to extract any visible text/handwriting. Then summarize the content (text + visual context).`
        : sourceType === "audio"
        ? `An audio recording is attached. Transcribe it briefly internally, then produce the summary based on the spoken content.`
        : sourceType === "video"
        ? `A video file is attached. Transcribe its spoken audio internally, then summarize the content.`
        : sourceType === "pdf"
        ? `A PDF document is attached. Read it carefully and summarize.`
        : sourceType === "link"
        ? `The student imported the following content from a link. Summarize it.`
        : `Summarize the typed notes below.`;

    parts.push({
      type: "text",
      text:
        `Note title: ${note.title}\n\n` +
        `${intro}\n\n` +
        (noteSources?.length ? `This note has ${noteSources.length} additional source(s). Synthesize across all sources.\n\n` : "") +
        (sourceText ? `Additional context from the student:\n${sourceText}\n` : ""),
    });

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
          { role: "user", content: parts },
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

    const { error: updErr } = await supabase
      .from("notes")
      .update({ summary })
      .eq("id", noteId);
    if (updErr) console.error("Update note error:", updErr);

    logUsage(supabase, user.id, "summary_generated", 0).catch(() => {});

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
