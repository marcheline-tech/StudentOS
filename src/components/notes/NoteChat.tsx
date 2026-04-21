import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Markdown } from "./Markdown";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { MessageSquare, Send, Sparkles, Loader2, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";

type Msg = {
  id: string;        // local id (also DB id once persisted)
  role: "user" | "assistant";
  content: string;
};

const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chat-with-note`;

// Legacy localStorage key — used once per note for one-shot migration into the DB.
const legacyKey = (noteId: string) => `studentos.chat.${noteId}`;

export const NoteChat = ({ noteId, hasContext, embedded = false }: { noteId: string; hasContext: boolean; embedded?: boolean }) => {
  const { t } = useTranslation();
  const [messages, setMessages] = useState<Msg[]>([]);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Load transcript from DB (and migrate legacy localStorage on first load)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("note_chat_messages")
        .select("id, role, content, created_at")
        .eq("note_id", noteId)
        .order("created_at", { ascending: true });

      if (cancelled) return;

      if (error) {
        console.error(error);
        setMessages([]);
        setLoading(false);
        return;
      }

      const dbMessages: Msg[] = (data ?? []).map((r) => ({
        id: r.id,
        role: r.role as "user" | "assistant",
        content: r.content,
      }));

      // One-shot migration of any legacy localStorage transcript
      if (dbMessages.length === 0) {
        try {
          const raw = localStorage.getItem(legacyKey(noteId));
          if (raw) {
            const legacy = JSON.parse(raw) as { role: "user" | "assistant"; content: string }[];
            if (Array.isArray(legacy) && legacy.length > 0) {
              const { data: { user } } = await supabase.auth.getUser();
              if (user) {
                const rows = legacy
                  .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
                  .map((m) => ({
                    user_id: user.id,
                    note_id: noteId,
                    role: m.role,
                    content: m.content,
                  }));
                if (rows.length > 0) {
                  const { data: inserted, error: insErr } = await supabase
                    .from("note_chat_messages")
                    .insert(rows)
                    .select("id, role, content, created_at")
                    .order("created_at", { ascending: true });
                  if (!insErr && inserted) {
                    inserted.forEach((r) =>
                      dbMessages.push({
                        id: r.id,
                        role: r.role as "user" | "assistant",
                        content: r.content,
                      }),
                    );
                  }
                }
              }
            }
            // Clear legacy regardless to avoid re-importing
            localStorage.removeItem(legacyKey(noteId));
          }
        } catch {
          /* noop */
        }
      }

      if (!cancelled) {
        setMessages(dbMessages);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [noteId]);

  // Auto-scroll on message changes
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  useEffect(() => () => abortRef.current?.abort(), []);

  // Realtime: sync chat messages across devices for this note + user.
  // We listen for INSERT/UPDATE/DELETE filtered by note_id and reconcile against
  // local state (which already includes optimistic rows we just wrote ourselves).
  useEffect(() => {
    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || cancelled) return;

      channel = supabase
        .channel(`note_chat:${noteId}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "note_chat_messages",
            filter: `note_id=eq.${noteId}`,
          },
          (payload) => {
            const row = payload.new as { id: string; role: string; content: string; user_id: string };
            if (row.user_id !== user.id) return; // RLS already enforces this; belt & suspenders.
            setMessages((prev) => {
              if (prev.some((m) => m.id === row.id)) return prev; // we wrote it locally
              return [
                ...prev,
                { id: row.id, role: row.role as "user" | "assistant", content: row.content },
              ];
            });
          },
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "note_chat_messages",
            filter: `note_id=eq.${noteId}`,
          },
          (payload) => {
            const row = payload.new as { id: string; content: string; user_id: string };
            if (row.user_id !== user.id) return;
            setMessages((prev) =>
              prev.map((m) => (m.id === row.id ? { ...m, content: row.content } : m)),
            );
          },
        )
        .on(
          "postgres_changes",
          {
            event: "DELETE",
            schema: "public",
            table: "note_chat_messages",
            filter: `note_id=eq.${noteId}`,
          },
          (payload) => {
            const row = payload.old as { id?: string };
            if (!row?.id) {
              // Bulk delete (e.g. Clear) — fallback: clear the list.
              setMessages([]);
              return;
            }
            setMessages((prev) => prev.filter((m) => m.id !== row.id));
          },
        )
        .subscribe();
    })();

    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [noteId]);

  const send = async () => {
    const text = input.trim();
    if (!text || streaming) return;
    setInput("");

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      toast.error(t("pages.notes.chat.signInToChat"));
      return;
    }

    // 1) Persist user message to DB and append locally
    const { data: userRow, error: userInsErr } = await supabase
      .from("note_chat_messages")
      .insert({ user_id: user.id, note_id: noteId, role: "user", content: text })
      .select("id")
      .single();
    if (userInsErr) {
      toast.error(userInsErr.message);
      return;
    }
    const userMsg: Msg = { id: userRow.id, role: "user", content: text };

    // 2) Optimistic empty assistant placeholder (not yet in DB; we insert when content arrives)
    const placeholderId = `pending-${crypto.randomUUID()}`;
    const placeholder: Msg = { id: placeholderId, role: "assistant", content: "" };
    setMessages((prev) => [...prev, userMsg, placeholder]);
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    let assistantSoFar = "";
    let assistantDbId: string | null = null;

    const ensureAssistantRow = async () => {
      if (assistantDbId) return assistantDbId;
      const { data: row, error } = await supabase
        .from("note_chat_messages")
        .insert({ user_id: user.id, note_id: noteId, role: "assistant", content: assistantSoFar })
        .select("id")
        .single();
      if (error) throw error;
      assistantDbId = row.id;
      // Swap placeholder id for the real DB id
      setMessages((prev) =>
        prev.map((m) => (m.id === placeholderId ? { ...m, id: row.id } : m)),
      );
      return row.id;
    };

    const onChunk = (chunk: string) => {
      assistantSoFar += chunk;
      setMessages((prev) =>
        prev.map((m) =>
          m.id === (assistantDbId ?? placeholderId)
            ? { ...m, content: assistantSoFar }
            : m,
        ),
      );
    };

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      const resp = await fetch(CHAT_URL, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token ?? import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        },
        body: JSON.stringify({
          noteId,
          messages: [...messages, userMsg].map(({ role, content }) => ({ role, content })),
        }),
      });

      if (!resp.ok || !resp.body) {
        if (resp.status === 429) throw new Error(t("pages.notes.chat.rateLimit"));
        if (resp.status === 402) throw new Error(t("pages.notes.chat.creditsExhausted"));
        const j = await resp.json().catch(() => ({}));
        throw new Error(j?.error ?? t("pages.notes.chat.failedToStart"));
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let done = false;
      let createdRowYet = false;

      while (!done) {
        const { done: d, value } = await reader.read();
        if (d) break;
        buf += decoder.decode(value, { stream: true });

        let idx: number;
        while ((idx = buf.indexOf("\n")) !== -1) {
          let line = buf.slice(0, idx);
          buf = buf.slice(idx + 1);
          if (line.endsWith("\r")) line = line.slice(0, -1);
          if (!line || line.startsWith(":")) continue;
          if (!line.startsWith("data: ")) continue;
          const json = line.slice(6).trim();
          if (json === "[DONE]") { done = true; break; }
          try {
            const parsed = JSON.parse(json);
            const content = parsed?.choices?.[0]?.delta?.content as string | undefined;
            if (content) {
              if (!createdRowYet) {
                createdRowYet = true;
                // Create the row on first content chunk so empty replies don't pollute history
                ensureAssistantRow().catch((e) => console.error("ensureAssistantRow", e));
              }
              onChunk(content);
            }
          } catch {
            buf = line + "\n" + buf;
            break;
          }
        }
      }

      // Final write of full assistant content
      if (assistantSoFar) {
        const id = await ensureAssistantRow();
        await supabase
          .from("note_chat_messages")
          .update({ content: assistantSoFar })
          .eq("id", id);
      } else {
        // No content streamed back — drop placeholder
        setMessages((prev) => prev.filter((m) => m.id !== placeholderId));
      }
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === "AbortError") {
        // Persist whatever streamed so far (if anything)
        if (assistantSoFar && assistantDbId) {
          await supabase
            .from("note_chat_messages")
            .update({ content: assistantSoFar })
            .eq("id", assistantDbId);
        } else {
          setMessages((prev) => prev.filter((m) => m.id !== placeholderId));
        }
        return;
      }
      const msg = err instanceof Error ? err.message : t("pages.notes.chat.chatFailed");
      toast.error(msg);
      // Remove dangling empty assistant placeholder if no content arrived
      if (!assistantSoFar) {
        setMessages((prev) => prev.filter((m) => m.id !== placeholderId));
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  };

  const stop = () => abortRef.current?.abort();

  const clear = async () => {
    const prev = messages;
    setMessages([]);
    const { error } = await supabase
      .from("note_chat_messages")
      .delete()
      .eq("note_id", noteId);
    if (error) {
      toast.error(error.message);
      setMessages(prev);
    }
  };

  const suggestions = [
    t("pages.notes.chat.suggest1"),
    t("pages.notes.chat.suggest2"),
    t("pages.notes.chat.suggest3"),
  ];

  return (
    <div className={embedded ? "flex flex-col h-full" : "mt-8"}>
      {!embedded && (
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground flex items-center gap-1.5">
            <MessageSquare className="h-3.5 w-3.5" /> {t("pages.notes.chat.title")}
          </h3>
          {messages.length > 0 && (
            <Button variant="ghost" size="sm" onClick={clear} className="text-muted-foreground hover:text-destructive">
              <Trash2 className="h-3.5 w-3.5 mr-1.5" /> {t("pages.notes.chat.clear")}
            </Button>
          )}
        </div>
      )}
      {embedded && messages.length > 0 && (
        <div className="flex justify-end pb-1">
          <Button variant="ghost" size="sm" onClick={clear} className="h-6 text-[11px] text-muted-foreground hover:text-destructive">
            <Trash2 className="h-3 w-3 mr-1" /> {t("pages.notes.chat.clear")}
          </Button>
        </div>
      )}

      <div className={cn("rounded-2xl border border-border bg-secondary/30 overflow-hidden flex flex-col", embedded ? "flex-1 min-h-0" : "mt-3")}>
        <div ref={scrollRef} className={cn("overflow-y-auto p-4 space-y-3", embedded ? "flex-1 min-h-0" : "max-h-[400px]")}>
          {loading ? (
            <div className="py-10 grid place-items-center text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : messages.length === 0 ? (
            <div className="text-center py-6">
              <div className="h-10 w-10 rounded-xl bg-secondary text-foreground/70 grid place-items-center mx-auto">
                <Sparkles className="h-4 w-4" />
              </div>
              <p className="mt-3 text-sm text-muted-foreground">
                {hasContext ? t("pages.notes.chat.askAnything") : t("pages.notes.chat.addContentFirst")}
              </p>
              {hasContext && (
                <div className="mt-4 flex flex-wrap gap-2 justify-center">
                  {suggestions.map((s) => (
                    <button
                      key={s}
                      onClick={() => setInput(s)}
                      className="text-xs rounded-full border border-border bg-background px-3 py-1.5 hover:bg-secondary transition"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            messages.map((m) => (
              <div key={m.id} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                    m.role === "user"
                      ? "bg-primary text-primary-foreground"
                      : "bg-background border border-border text-foreground"
                  }`}
                >
                  {m.role === "assistant" ? (
                    m.content ? <Markdown>{m.content}</Markdown> : <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <span className="whitespace-pre-wrap break-words">{m.content}</span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="border-t border-border bg-background p-2 flex items-end gap-2">
          <Textarea
            data-note-chat-input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder={hasContext ? t("pages.notes.chat.askPlaceholder") : t("pages.notes.chat.summarizeFirst")}
            disabled={!hasContext || streaming}
            rows={1}
            className="min-h-[40px] max-h-[140px] resize-none border-0 focus-visible:ring-0 bg-transparent"
          />
          {streaming ? (
            <Button size="sm" variant="secondary" onClick={stop} className="rounded-full shrink-0">
              {t("pages.notes.chat.stop")}
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={send}
              disabled={!hasContext || !input.trim()}
              className="rounded-full shrink-0 shadow-soft"
            >
              <Send className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};
