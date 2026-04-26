// Stream a chat response grounded in a single note.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

type ChatMsg = { role: "user" | "assistant"; content: string };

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

    const body = await req.json().catch(() => ({}));
    const noteId: string | undefined = body.noteId;
    const messages: ChatMsg[] = Array.isArray(body.messages) ? body.messages : [];
    if (!noteId || messages.length === 0) {
      return new Response(JSON.stringify({ error: "noteId and messages required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch the note (RLS restricts to owner)
    const { data: note, error: noteErr } = await supabase
      .from("notes")
      .select("id, title, content, summary")
      .eq("id", noteId)
      .maybeSingle();
    if (noteErr || !note) {
      return new Response(JSON.stringify({ error: "Note not found" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: sources } = await supabase
      .from("note_sources")
      .select("title, source_type, content, url, file_name")
      .eq("note_id", noteId)
      .order("position", { ascending: true })
      .order("created_at", { ascending: true });

    const sourcesContext = (sources ?? [])
      .map((source, index) => [
        `Source ${index + 1}: ${source.title ?? source.file_name ?? source.url ?? "Untitled"} (${source.source_type})`,
        source.url ? `URL: ${source.url}` : "",
        source.content ? source.content.slice(0, 6000) : source.file_name ? `File: ${source.file_name}` : "",
      ].filter(Boolean).join("\n"))
      .join("\n\n---\n\n");

    const noteContext = [
      `Title: ${note.title}`,
      note.summary ? `\nSummary:\n${note.summary}` : "",
      note.content ? `\nFull note content:\n${note.content.slice(0, 12000)}` : "",
      sourcesContext ? `\nAdditional sources:\n${sourcesContext.slice(0, 12000)}` : "",
    ].join("\n").trim();

    const systemPrompt =
      "You are a focused study tutor for a single note. Answer ONLY using the note context below. " +
      "If the answer isn't in the note, say so honestly and suggest what might help. " +
      "Be concise, use markdown, and quote short excerpts when useful.\n\n" +
      "=== NOTE CONTEXT START ===\n" + noteContext + "\n=== NOTE CONTEXT END ===";

    const aiRes = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        stream: true,
        messages: [
          { role: "system", content: systemPrompt },
          ...messages.slice(-12),
        ],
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
    if (!aiRes.ok || !aiRes.body) {
      const t = await aiRes.text().catch(() => "");
      console.error("AI gateway error", aiRes.status, t);
      return new Response(JSON.stringify({ error: "AI gateway error" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(aiRes.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (e) {
    console.error("chat-with-note error", e);
    const msg = e instanceof Error ? e.message : "Unknown error";
    return new Response(JSON.stringify({ error: msg }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
