-- Add fingerprint column for anonymous attempts
ALTER TABLE public.quiz_share_attempts
  ADD COLUMN IF NOT EXISTS fingerprint text;

-- One attempt per signed-in user per share
CREATE UNIQUE INDEX IF NOT EXISTS quiz_share_attempts_unique_user
  ON public.quiz_share_attempts (share_id, attempter_user_id)
  WHERE attempter_user_id IS NOT NULL;

-- One attempt per anonymous browser fingerprint per share
CREATE UNIQUE INDEX IF NOT EXISTS quiz_share_attempts_unique_fingerprint
  ON public.quiz_share_attempts (share_id, fingerprint)
  WHERE attempter_user_id IS NULL AND fingerprint IS NOT NULL;