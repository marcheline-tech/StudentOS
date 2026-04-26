CREATE TABLE public.note_sources (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  note_id uuid NOT NULL,
  source_type text NOT NULL,
  title text NOT NULL,
  content text,
  url text,
  file_path text,
  file_name text,
  file_size bigint,
  position integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.note_sources ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Note sources: own select"
ON public.note_sources
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Note sources: own insert"
ON public.note_sources
FOR INSERT
WITH CHECK (
  auth.uid() = user_id
  AND EXISTS (
    SELECT 1 FROM public.notes n
    WHERE n.id = note_sources.note_id
      AND n.user_id = auth.uid()
  )
);

CREATE POLICY "Note sources: own update"
ON public.note_sources
FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (
  auth.uid() = user_id
  AND EXISTS (
    SELECT 1 FROM public.notes n
    WHERE n.id = note_sources.note_id
      AND n.user_id = auth.uid()
  )
);

CREATE POLICY "Note sources: own delete"
ON public.note_sources
FOR DELETE
USING (auth.uid() = user_id);

CREATE INDEX idx_note_sources_note_id_position ON public.note_sources (note_id, position, created_at);
CREATE INDEX idx_note_sources_user_id_note_id ON public.note_sources (user_id, note_id);

CREATE TRIGGER update_note_sources_updated_at
BEFORE UPDATE ON public.note_sources
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();