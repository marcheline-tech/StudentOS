// Global search across notes (title/content/summary) and chat messages.
import { supabase } from "@/integrations/supabase/client";

export type SearchResult =
  | {
      kind: "note";
      noteId: string;
      title: string;
      snippet: string;
      matchedField: "title" | "content" | "summary";
      updatedAt: string;
    }
  | {
      kind: "chat";
      noteId: string;
      noteTitle: string;
      messageId: string;
      role: "user" | "assistant";
      snippet: string;
      createdAt: string;
    };

const MAX_PER_BUCKET = 8;
const SNIPPET_RADIUS = 60;

const escapeForLike = (s: string): string =>
  s.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");

/** Build a snippet centered on the first case-insensitive match of `q`. */
const buildSnippet = (text: string, q: string): string => {
  if (!text) return "";
  const lower = text.toLowerCase();
  const idx = lower.indexOf(q.toLowerCase());
  if (idx < 0) {
    return text.length > 140 ? text.slice(0, 140).trimEnd() + "…" : text;
  }
  const start = Math.max(0, idx - SNIPPET_RADIUS);
  const end = Math.min(text.length, idx + q.length + SNIPPET_RADIUS);
  const prefix = start > 0 ? "…" : "";
  const suffix = end < text.length ? "…" : "";
  return prefix + text.slice(start, end).replace(/\s+/g, " ").trim() + suffix;
};

export const searchAll = async (rawQuery: string): Promise<SearchResult[]> => {
  const q = rawQuery.trim();
  if (q.length < 2) return [];

  const like = `%${escapeForLike(q)}%`;

  // Run both queries in parallel.
  const [notesRes, chatsRes] = await Promise.all([
    supabase
      .from("notes")
      .select("id, title, content, summary, updated_at")
      .or(`title.ilike.${like},content.ilike.${like},summary.ilike.${like}`)
      .order("updated_at", { ascending: false })
      .limit(MAX_PER_BUCKET),
    supabase
      .from("note_chat_messages")
      .select("id, note_id, role, content, created_at")
      .ilike("content", like)
      .order("created_at", { ascending: false })
      .limit(MAX_PER_BUCKET),
  ]);

  const results: SearchResult[] = [];

  if (notesRes.data) {
    for (const n of notesRes.data) {
      const title = (n.title ?? "") as string;
      const content = (n.content ?? "") as string;
      const summary = (n.summary ?? "") as string;
      let matchedField: "title" | "content" | "summary" = "title";
      let source = title;
      const ql = q.toLowerCase();
      if (title.toLowerCase().includes(ql)) {
        matchedField = "title";
        source = title;
      } else if (summary.toLowerCase().includes(ql)) {
        matchedField = "summary";
        source = summary;
      } else {
        matchedField = "content";
        source = content;
      }
      results.push({
        kind: "note",
        noteId: n.id as string,
        title: title || "Untitled",
        snippet: buildSnippet(source, q),
        matchedField,
        updatedAt: n.updated_at as string,
      });
    }
  }

  if (chatsRes.data && chatsRes.data.length > 0) {
    // Fetch titles for the referenced notes in one go.
    const noteIds = Array.from(new Set(chatsRes.data.map((m) => m.note_id as string)));
    const { data: titlesData } = await supabase
      .from("notes")
      .select("id, title")
      .in("id", noteIds);
    const titleMap = new Map<string, string>(
      (titlesData ?? []).map((t) => [t.id as string, (t.title ?? "Untitled") as string]),
    );

    for (const m of chatsRes.data) {
      results.push({
        kind: "chat",
        noteId: m.note_id as string,
        noteTitle: titleMap.get(m.note_id as string) ?? "Untitled",
        messageId: m.id as string,
        role: ((m.role as string) === "assistant" ? "assistant" : "user"),
        snippet: buildSnippet((m.content ?? "") as string, q),
        createdAt: m.created_at as string,
      });
    }
  }

  return results;
};
