ALTER TABLE public.study_sets DROP CONSTRAINT IF EXISTS study_sets_mode_check;
ALTER TABLE public.study_sets ADD CONSTRAINT study_sets_mode_check
  CHECK (mode = ANY (ARRAY['flashcards'::text, 'mcq'::text, 'open'::text, 'mindmap'::text, 'table'::text]));