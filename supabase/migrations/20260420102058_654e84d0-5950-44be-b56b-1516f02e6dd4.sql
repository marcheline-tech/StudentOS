ALTER TABLE public.notes
ADD COLUMN IF NOT EXISTS study_mode text NOT NULL DEFAULT 'standard';