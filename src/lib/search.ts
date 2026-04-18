// Global search across notes (title/content/summary) and chat messages.
// Uses Postgres full-text search (tsvector + GIN) via ranked RPCs so results
// are ordered by relevance, with a recency tiebreaker.
import { supabase } from "@/integrations/supabase/client";

export type SearchResult =
  | {
      kind: "note";
      noteId: string;
      title: string;
      snippet: string;
      matchedField: "title" | "content" | "summary";
      updatedAt: string;
      rank: number;
    }
  | {
      kind: "chat";
      noteId: string;
      noteTitle: string;
      messageId: string;
      role: "user" | "assistant";
      snippet: string;
      createdAt: string;
      rank: number;
    };

const MAX_PER_BUCKET = 8;
const SNIPPET_RADIUS = 60;

/** Build a snippet centered on the first whole-word match of any token in `q`. */
const buildSnippet = (text: string, q: string): string => {
  if (!text) return "";
  const tokens = q
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 2);
  const lower = text.toLowerCase();
  let idx = -1;
  let matchLen = 0;
  for (const t of tokens) {
    const i = lower.indexOf(t);
    if (i >= 0 && (idx < 0 || i < idx)) {
      idx = i;
      matchLen = t.length;
    }
  }
  if (idx < 0) {
    return text.length > 140 ? text.slice(0, 140).trimEnd() + "…" : text;
  }
  const start = Math.max(0, idx - SNIPPET_RADIUS);
  const end = Math.min(text.length, idx + matchLen + SNIPPET_RADIUS);
  const prefix = start > 0 ? "…" : "";
  const suffix = end < text.length ? "…" : "";
  return prefix + text.slice(start, end).replace(/\s+/g, " ").trim() + suffix;
};

export const searchAll = async (rawQuery: string): Promise<SearchResult[]> => {
  const q = rawQuery.trim();
  if (q.length < 2) return [];

  // Run both ranked RPCs in parallel. RLS still applies (SECURITY INVOKER).
  const [notesRes, chatsRes] = await Promise.all([
    supabase.rpc("search_notes_ranked", { q, max_results: MAX_PER_BUCKET }),
    supabase.rpc("search_chat_messages_ranked", { q, max_results: MAX_PER_BUCKET }),
  ]);

  const results: SearchResult[] = [];

  if (notesRes.data) {
    for (const n of notesRes.data as Array<{
      id: string;
      title: string | null;
      content: string | null;
      summary: string | null;
      updated_at: string;
      rank: number;
      matched_field: "title" | "content" | "summary";
    }>) {
      const title = n.title ?? "";
      const content = n.content ?? "";
      const summary = n.summary ?? "";
      const source =
        n.matched_field === "title" ? title : n.matched_field === "summary" ? summary : content;
      results.push({
        kind: "note",
        noteId: n.id,
        title: title || "Untitled",
        snippet: buildSnippet(source, q),
        matchedField: n.matched_field,
        updatedAt: n.updated_at,
        rank: n.rank ?? 0,
      });
    }
  }

  if (chatsRes.data && (chatsRes.data as unknown[]).length > 0) {
    const rows = chatsRes.data as Array<{
      id: string;
      note_id: string;
      role: string;
      content: string;
      created_at: string;
      rank: number;
    }>;
    // Fetch titles for the referenced notes in one go.
    const noteIds = Array.from(new Set(rows.map((m) => m.note_id)));
    const { data: titlesData } = await supabase
      .from("notes")
      .select("id, title")
      .in("id", noteIds);
    const titleMap = new Map<string, string>(
      (titlesData ?? []).map((t) => [t.id as string, (t.title ?? "Untitled") as string]),
    );

    for (const m of rows) {
      results.push({
        kind: "chat",
        noteId: m.note_id,
        noteTitle: titleMap.get(m.note_id) ?? "Untitled",
        messageId: m.id,
        role: m.role === "assistant" ? "assistant" : "user",
        snippet: buildSnippet(m.content ?? "", q),
        createdAt: m.created_at,
        rank: m.rank ?? 0,
      });
    }
  }

  // Final ordering across both buckets is preserved per-bucket (already by rank
  // DESC from the RPC). Consumers group by kind for display.
  return results;
};
