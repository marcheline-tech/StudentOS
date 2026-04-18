import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { checkDailyLimit, logUsage } from "../_shared/dailyLimit.ts";

const FREE_DAILY_LINKS = 3;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const MAX_OUTPUT_CHARS = 22000;

function isValidUrl(s: string): boolean {
  try {
    const u = new URL(s);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

function detectKind(url: string): "youtube" | "article" {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");
    if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "music.youtube.com" ||
      host === "youtu.be"
    ) {
      return "youtube";
    }
  } catch { /* ignore */ }
  return "article";
}

function youtubeIdFromUrl(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.includes("youtu.be")) {
      return u.pathname.replace(/^\//, "").split("/")[0] || null;
    }
    if (u.searchParams.get("v")) return u.searchParams.get("v");
    // /embed/ID  /shorts/ID
    const m = u.pathname.match(/\/(embed|shorts|live)\/([^/?#]+)/);
    if (m) return m[2];
    return null;
  } catch {
    return null;
  }
}

async function callGeminiForUrl(args: {
  apiKey: string;
  url: string;
  kind: "youtube" | "article";
}): Promise<{ title: string; content: string }> {
  const systemPrompt =
    args.kind === "youtube"
      ? `You are a study-notes assistant. Given a YouTube link, produce a clean, faithful transcript-style write-up of the video's spoken content. If you can access captions, transcribe them. If not, summarize the visible content as faithfully as possible. Preserve the natural order. Do not add commentary, opinions, or "as an AI". Output only the transcript/notes text — no preface.`
      : `You are a study-notes assistant. Given an article URL, fetch and extract its main readable content as clean plain text. Strip nav, ads, comments, sidebars, cookie banners. Preserve headings as "## Heading" and paragraphs. Do not summarize, do not add commentary. Output only the article text.`;

  const userPrompt =
    args.kind === "youtube"
      ? `Video URL: ${args.url}\n\nReturn a clean transcript or detailed notes of the spoken content of this video, in the speaker's order.`
      : `Article URL: ${args.url}\n\nExtract the article's main text content. Use the tool to return a title and the cleaned body.`;

  const tools = [
    {
      type: "function",
      function: {
        name: "save_extracted",
        description: "Return the extracted title and the cleaned text content.",
        parameters: {
          type: "object",
          properties: {
            title: {
              type: "string",
              description:
                "A short title for the source (video or article title). Max 120 chars.",
            },
            content: {
              type: "string",
              description:
                "The cleaned, readable text content (transcript for video, article body for articles). Plain text only.",
            },
          },
          required: ["title", "content"],
          additionalProperties: false,
        },
      },
    },
  ];

  const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${args.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "google/gemini-2.5-flash",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      tools,
      tool_choice: { type: "function", function: { name: "save_extracted" } },
    }),
  });

  if (!resp.ok) {
    const text = await resp.text().catch(() => "");
    if (resp.status === 429) {
      throw new Error("RATE_LIMIT");
    }
    if (resp.status === 402) {
      throw new Error("PAYMENT_REQUIRED");
    }
    console.error("Gateway error", resp.status, text);
    throw new Error(`AI gateway error ${resp.status}`);
  }

  const data = await resp.json();
  const call = data?.choices?.[0]?.message?.tool_calls?.[0];
  const argsStr = call?.function?.arguments;
  if (!argsStr) throw new Error("No structured response from model");

  let parsed: { title?: string; content?: string };
  try {
    parsed = JSON.parse(argsStr);
  } catch {
    throw new Error("Invalid model output");
  }

  const title = (parsed.title ?? "").toString().trim().slice(0, 120) || "Untitled";
  let content = (parsed.content ?? "").toString().trim();
  if (!content) throw new Error("No content extracted from URL");
  if (content.length > MAX_OUTPUT_CHARS) {
    content = content.slice(0, MAX_OUTPUT_CHARS) + "\n\n…[truncated]";
  }
  return { title, content };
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
      reason: "link_ingested",
      freeMax: FREE_DAILY_LINKS,
      featureLabel: "link imports",
    });
    if (!limit.allowed) return limit.response;

    const body = await req.json().catch(() => ({}));
    const url: string | undefined = body?.url;
    const titleHint: string | undefined = body?.title;
    const subjectId: string | null = body?.subjectId ?? null;

    if (!url || typeof url !== "string" || !isValidUrl(url)) {
      return new Response(JSON.stringify({ error: "A valid http(s) URL is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const kind = detectKind(url);
    const ytId = kind === "youtube" ? youtubeIdFromUrl(url) : null;
    if (kind === "youtube" && !ytId) {
      return new Response(JSON.stringify({ error: "Couldn't parse YouTube URL" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let extracted: { title: string; content: string };
    try {
      extracted = await callGeminiForUrl({ apiKey: LOVABLE_API_KEY, url, kind });
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "extract_failed";
      if (msg === "RATE_LIMIT") {
        return new Response(
          JSON.stringify({ error: "Rate limit reached. Try again in a minute." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      if (msg === "PAYMENT_REQUIRED") {
        return new Response(
          JSON.stringify({ error: "AI credits exhausted on this workspace." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      console.error("ingest-link extract error:", e);
      return new Response(
        JSON.stringify({
          error:
            kind === "youtube"
              ? "Couldn't extract a transcript from that video. It may have no captions or restricted access."
              : "Couldn't extract readable content from that page.",
        }),
        { status: 422, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const finalTitle =
      (titleHint && titleHint.trim().slice(0, 200)) || extracted.title.slice(0, 200);

    // Prepend a small source attribution in the body so the user can always trace it
    const fullContent = `Source: ${url}\n\n${extracted.content}`;

    const { data: inserted, error: insErr } = await supabase
      .from("notes")
      .insert({
        user_id: user.id,
        subject_id: subjectId,
        title: finalTitle,
        content: fullContent,
        source_type: "link",
        file_name: url,
      })
      .select("id")
      .single();

    if (insErr || !inserted) {
      console.error("insert note error:", insErr);
      return new Response(JSON.stringify({ error: "Couldn't save the note" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    await logUsage(supabase, user.id, {
      reason: "link_ingested",
      refTable: "notes",
      refId: inserted.id,
    });

    return new Response(
      JSON.stringify({ noteId: inserted.id, kind, title: finalTitle }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e: unknown) {
    console.error("ingest-link error:", e);
    const msg = e instanceof Error ? e.message : "Unknown error";
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
