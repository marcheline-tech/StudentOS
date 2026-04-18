import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Markdown } from "./Markdown";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { MessageSquare, Send, Sparkles, Loader2, Trash2 } from "lucide-react";

type Msg = { role: "user" | "assistant"; content: string };

const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chat-with-note`;
const storageKey = (noteId: string) => `studentos.chat.${noteId}`;

export const NoteChat = ({ noteId, hasContext }: { noteId: string; hasContext: boolean }) => {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Load + persist transcript per note
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey(noteId));
      setMessages(raw ? (JSON.parse(raw) as Msg[]) : []);
    } catch { setMessages([]); }
  }, [noteId]);

  useEffect(() => {
    try { localStorage.setItem(storageKey(noteId), JSON.stringify(messages)); } catch { /* noop */ }
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, noteId]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const send = async () => {
    const text = input.trim();
    if (!text || streaming) return;
    setInput("");
    const next: Msg[] = [...messages, { role: "user", content: text }];
    setMessages(next);
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    let assistantSoFar = "";
    const upsert = (chunk: string) => {
      assistantSoFar += chunk;
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        if (last?.role === "assistant") {
          return prev.map((m, i) => (i === prev.length - 1 ? { ...m, content: assistantSoFar } : m));
        }
        return [...prev, { role: "assistant", content: assistantSoFar }];
      });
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
        body: JSON.stringify({ noteId, messages: next }),
      });

      if (!resp.ok || !resp.body) {
        if (resp.status === 429) throw new Error("Rate limit reached. Try again in a moment.");
        if (resp.status === 402) throw new Error("AI credits exhausted. Add funds to continue.");
        const j = await resp.json().catch(() => ({}));
        throw new Error(j?.error ?? "Failed to start chat");
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let done = false;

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
            if (content) upsert(content);
          } catch {
            // Incomplete JSON — re-buffer and wait
            buf = line + "\n" + buf;
            break;
          }
        }
      }
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === "AbortError") return;
      const msg = err instanceof Error ? err.message : "Chat failed";
      toast.error(msg);
      // Remove dangling empty assistant if any
      setMessages((prev) => prev.filter((m, i) => !(i === prev.length - 1 && m.role === "assistant" && !m.content)));
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  };

  const stop = () => abortRef.current?.abort();
  const clear = () => { setMessages([]); try { localStorage.removeItem(storageKey(noteId)); } catch { /* noop */ } };

  const suggestions = [
    "Summarize the key ideas in 3 bullets",
    "Quiz me on this note",
    "Explain it like I'm new to the topic",
  ];

  return (
    <div className="mt-8">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground flex items-center gap-1.5">
          <MessageSquare className="h-3.5 w-3.5" /> Chat with this note
        </h3>
        {messages.length > 0 && (
          <Button variant="ghost" size="sm" onClick={clear} className="text-muted-foreground hover:text-destructive">
            <Trash2 className="h-3.5 w-3.5 mr-1.5" /> Clear
          </Button>
        )}
      </div>

      <div className="mt-3 rounded-2xl border border-border bg-secondary/30 overflow-hidden">
        <div ref={scrollRef} className="max-h-[400px] overflow-y-auto p-4 space-y-3">
          {messages.length === 0 ? (
            <div className="text-center py-6">
              <div className="h-10 w-10 rounded-xl bg-secondary text-foreground/70 grid place-items-center mx-auto">
                <Sparkles className="h-4 w-4" />
              </div>
              <p className="mt-3 text-sm text-muted-foreground">
                {hasContext ? "Ask anything about this note." : "Add content or a summary to start chatting."}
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
            messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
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
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder={hasContext ? "Ask about this note…" : "Summarize the note first to enable chat"}
            disabled={!hasContext || streaming}
            rows={1}
            className="min-h-[40px] max-h-[140px] resize-none border-0 focus-visible:ring-0 bg-transparent"
          />
          {streaming ? (
            <Button size="sm" variant="secondary" onClick={stop} className="rounded-full shrink-0">
              Stop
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
