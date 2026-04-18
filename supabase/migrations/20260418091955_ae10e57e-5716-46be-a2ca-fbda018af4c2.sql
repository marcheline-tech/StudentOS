
ALTER TABLE public.quiz_shares
  ADD COLUMN IF NOT EXISTS payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS is_premium_at_share boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS quiz_shares_public_slug_idx
  ON public.quiz_shares (public_slug);
