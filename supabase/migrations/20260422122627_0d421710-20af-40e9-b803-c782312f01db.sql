ALTER TABLE public.quiz_shares
ADD COLUMN IF NOT EXISTS hide_watermark boolean NOT NULL DEFAULT false;