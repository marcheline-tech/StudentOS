ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS notes_shortcuts jsonb NOT NULL DEFAULT '{}'::jsonb;