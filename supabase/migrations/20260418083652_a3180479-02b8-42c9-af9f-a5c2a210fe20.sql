-- Full-text search support for notes and chat messages
-- 1. Generated tsvector columns (English config) + GIN indexes
ALTER TABLE public.notes
  ADD COLUMN IF NOT EXISTS search_tsv tsvector
  GENERATED ALWAYS AS (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(summary, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(content, '')), 'C')
  ) STORED;

CREATE INDEX IF NOT EXISTS notes_search_tsv_idx
  ON public.notes USING GIN (search_tsv);

ALTER TABLE public.note_chat_messages
  ADD COLUMN IF NOT EXISTS search_tsv tsvector
  GENERATED ALWAYS AS (to_tsvector('english', coalesce(content, ''))) STORED;

CREATE INDEX IF NOT EXISTS note_chat_messages_search_tsv_idx
  ON public.note_chat_messages USING GIN (search_tsv);

-- 2. Ranked search RPCs. SECURITY INVOKER so RLS still applies (users only see their own rows).
CREATE OR REPLACE FUNCTION public.search_notes_ranked(q text, max_results int DEFAULT 8)
RETURNS TABLE (
  id uuid,
  title text,
  content text,
  summary text,
  updated_at timestamptz,
  rank real,
  matched_field text
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH query AS (
    SELECT websearch_to_tsquery('english', q) AS tsq
  )
  SELECT
    n.id,
    n.title,
    n.content,
    n.summary,
    n.updated_at,
    ts_rank(n.search_tsv, query.tsq) AS rank,
    CASE
      WHEN to_tsvector('english', coalesce(n.title, '')) @@ query.tsq THEN 'title'
      WHEN to_tsvector('english', coalesce(n.summary, '')) @@ query.tsq THEN 'summary'
      ELSE 'content'
    END AS matched_field
  FROM public.notes n, query
  WHERE n.search_tsv @@ query.tsq
  ORDER BY rank DESC, n.updated_at DESC
  LIMIT max_results;
$$;

CREATE OR REPLACE FUNCTION public.search_chat_messages_ranked(q text, max_results int DEFAULT 8)
RETURNS TABLE (
  id uuid,
  note_id uuid,
  role text,
  content text,
  created_at timestamptz,
  rank real
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH query AS (
    SELECT websearch_to_tsquery('english', q) AS tsq
  )
  SELECT
    m.id,
    m.note_id,
    m.role,
    m.content,
    m.created_at,
    ts_rank(m.search_tsv, query.tsq) AS rank
  FROM public.note_chat_messages m, query
  WHERE m.search_tsv @@ query.tsq
  ORDER BY rank DESC, m.created_at DESC
  LIMIT max_results;
$$;