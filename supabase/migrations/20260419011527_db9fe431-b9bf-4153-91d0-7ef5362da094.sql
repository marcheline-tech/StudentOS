ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS bg_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS bg_palette text NOT NULL DEFAULT 'aurora',
  ADD COLUMN IF NOT EXISTS bg_intensity real NOT NULL DEFAULT 1.0;