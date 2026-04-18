-- Replace the overly-permissive anonymous insert policy on quiz_share_attempts
-- with one that requires the share to exist and caps abuse.
DROP POLICY IF EXISTS "Share attempts: public insert" ON public.quiz_share_attempts;

CREATE POLICY "Share attempts: public insert"
  ON public.quiz_share_attempts
  FOR INSERT
  WITH CHECK (
    -- The share must exist...
    EXISTS (
      SELECT 1 FROM public.quiz_shares qs
      WHERE qs.id = quiz_share_attempts.share_id
    )
    -- ...and we cap total attempts per share to mitigate spam.
    AND (
      SELECT count(*) FROM public.quiz_share_attempts a
      WHERE a.share_id = quiz_share_attempts.share_id
    ) < 1000
    -- If the attempter is signed in, the row's attempter_user_id must match them
    -- (signed-out attempts leave attempter_user_id NULL).
    AND (
      auth.uid() IS NULL
      OR attempter_user_id IS NULL
      OR attempter_user_id = auth.uid()
    )
  );