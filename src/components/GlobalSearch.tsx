import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, FileText, MessageSquare, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { searchAll, type SearchResult } from "@/lib/search";
import { useAuth } from "@/hooks/useAuth";

const DEBOUNCE_MS = 220;

/** Highlights all case-insensitive occurrences of `q` inside `text`. */
const Highlight = ({ text, q }: { text: string; q: string }) => {
  if (!q) return <>{text}</>;
  const parts: React.ReactNode[] = [];
  const lower = text.toLowerCase();
  const ql = q.toLowerCase();
  let i = 0;
  let key = 0;
  while (i < text.length) {
    const idx = lower.indexOf(ql, i);
    if (idx < 0) {
      parts.push(<span key={key++}>{text.slice(i)}</span>);
      break;
    }
    if (idx > i) parts.push(<span key={key++}>{text.slice(i, idx)}</span>);
    parts.push(
      <mark key={key++} className="bg-primary/20 text-foreground rounded px-0.5">
        {text.slice(idx, idx + q.length)}
      </mark>,
    );
    i = idx + q.length;
  }
  return <>{parts}</>;
};

type Props = {
  /** Render a button trigger. If false, only opens via ⌘K shortcut or external `open` prop. */
  asTrigger?: boolean;
  /** Compact icon-only trigger (good for tight navs). */
  compact?: boolean;
};

export const GlobalSearch = ({ asTrigger = true, compact = false }: Props) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const reqIdRef = useRef(0);

  // ⌘K / Ctrl+K to toggle
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Debounced search
  useEffect(() => {
    if (!user) return;
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const myId = ++reqIdRef.current;
    const t = setTimeout(async () => {
      const r = await searchAll(q);
      if (reqIdRef.current === myId) {
        setResults(r);
        setLoading(false);
      }
    }, DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [query, user]);

  // Reset when closing
  useEffect(() => {
    if (!open) {
      setQuery("");
      setResults([]);
      setLoading(false);
    }
  }, [open]);

  const grouped = useMemo(() => {
    const notes = results.filter((r): r is Extract<SearchResult, { kind: "note" }> => r.kind === "note");
    const chats = results.filter((r): r is Extract<SearchResult, { kind: "chat" }> => r.kind === "chat");
    return { notes, chats };
  }, [results]);

  const goToNote = (noteId: string) => {
    setOpen(false);
    navigate(`/notes?note=${noteId}`);
  };

  const trigger = asTrigger ? (
    compact ? (
      <Button
        variant="ghost"
        size="icon"
        className="h-9 w-9"
        onClick={() => setOpen(true)}
        aria-label="Search notes and chats"
      >
        <Search className="h-4 w-4" />
      </Button>
    ) : (
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        className="rounded-full text-muted-foreground gap-2 pr-2"
      >
        <Search className="h-4 w-4" />
        <span className="hidden sm:inline">Search…</span>
        <kbd className="hidden sm:inline-flex pointer-events-none h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground">
          <span className="text-xs">⌘</span>K
        </kbd>
      </Button>
    )
  ) : null;

  return (
    <>
      {trigger}
      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput
          placeholder="Search notes and chats…"
          value={query}
          onValueChange={setQuery}
        />
        <CommandList>
          {loading && (
            <div className="py-6 grid place-items-center text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          )}

          {!loading && query.trim().length < 2 && (
            <div className="py-8 text-center text-sm text-muted-foreground">
              <Sparkles className="h-5 w-5 mx-auto mb-2 text-primary/70" />
              Type at least 2 characters to search your notes & chats.
            </div>
          )}

          {!loading && query.trim().length >= 2 && results.length === 0 && (
            <CommandEmpty>No results for "{query}".</CommandEmpty>
          )}

          {!loading && grouped.notes.length > 0 && (
            <CommandGroup heading="Notes">
              {grouped.notes.map((r) => (
                <CommandItem
                  key={`note-${r.noteId}-${r.matchedField}`}
                  value={`note-${r.noteId}-${r.title}-${r.snippet}`}
                  onSelect={() => goToNote(r.noteId)}
                  className="flex items-start gap-3"
                >
                  <span className="mt-0.5 h-7 w-7 shrink-0 rounded-md bg-secondary text-foreground/70 grid place-items-center">
                    <FileText className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium truncate">
                      <Highlight text={r.title} q={query} />
                    </div>
                    <div className="text-xs text-muted-foreground line-clamp-2">
                      <span className="uppercase tracking-wide mr-1.5 text-[10px] text-primary/80">
                        {r.matchedField}
                      </span>
                      <Highlight text={r.snippet} q={query} />
                    </div>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {!loading && grouped.chats.length > 0 && (
            <CommandGroup heading="Chat messages">
              {grouped.chats.map((r) => (
                <CommandItem
                  key={`chat-${r.messageId}`}
                  value={`chat-${r.messageId}-${r.snippet}`}
                  onSelect={() => goToNote(r.noteId)}
                  className="flex items-start gap-3"
                >
                  <span className="mt-0.5 h-7 w-7 shrink-0 rounded-md bg-secondary text-foreground/70 grid place-items-center">
                    <MessageSquare className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium truncate">
                      <span className="text-muted-foreground mr-1.5 text-xs">
                        {r.role === "assistant" ? "AI" : "You"} in
                      </span>
                      {r.noteTitle}
                    </div>
                    <div className="text-xs text-muted-foreground line-clamp-2">
                      <Highlight text={r.snippet} q={query} />
                    </div>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </CommandDialog>
    </>
  );
};
