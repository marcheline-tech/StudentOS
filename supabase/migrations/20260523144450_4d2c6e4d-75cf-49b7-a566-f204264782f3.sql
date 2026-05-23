
-- ============ lifetime_cards ============
DROP POLICY IF EXISTS "Anyone can view lifetime cards" ON public.lifetime_cards;

CREATE POLICY "Owners can view their own lifetime card"
ON public.lifetime_cards
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.get_public_lifetime_card(_slug text)
RETURNS TABLE (display_name text, purchased_at timestamptz, plan text, slug text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT lc.display_name, lc.purchased_at, lc.plan, lc.slug
  FROM public.lifetime_cards lc
  WHERE lc.slug = _slug
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_public_lifetime_card(text) FROM public;
GRANT EXECUTE ON FUNCTION public.get_public_lifetime_card(text) TO anon, authenticated;

-- ============ quiz_shares ============
DROP POLICY IF EXISTS "Quiz shares: public read" ON public.quiz_shares;

CREATE POLICY "Quiz shares: own read"
ON public.quiz_shares
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.get_public_quiz_share(_slug text)
RETURNS TABLE (
  id uuid,
  public_slug text,
  title text,
  score_correct integer,
  score_total integer,
  payload jsonb,
  is_premium_at_share boolean,
  hide_watermark boolean,
  taken_at timestamptz,
  created_at timestamptz,
  is_owner boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT qs.id,
         qs.public_slug,
         qs.title,
         qs.score_correct,
         qs.score_total,
         qs.payload,
         qs.is_premium_at_share,
         qs.hide_watermark,
         qs.taken_at,
         qs.created_at,
         (auth.uid() IS NOT NULL AND auth.uid() = qs.user_id) AS is_owner
  FROM public.quiz_shares qs
  WHERE qs.public_slug = _slug
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_public_quiz_share(text) FROM public;
GRANT EXECUTE ON FUNCTION public.get_public_quiz_share(text) TO anon, authenticated;

-- ============ quiz_share_attempts ============
DROP POLICY IF EXISTS "Share attempts: public read" ON public.quiz_share_attempts;

-- Owner of the underlying share can read all attempts on it (for the
-- Challenges page + dashboard widget).
CREATE POLICY "Share attempts: owner read"
ON public.quiz_share_attempts
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.quiz_shares qs
    WHERE qs.id = quiz_share_attempts.share_id
      AND qs.user_id = auth.uid()
  )
);

-- An attempter can read their own attempt.
CREATE POLICY "Share attempts: own attempt read"
ON public.quiz_share_attempts
FOR SELECT
TO authenticated
USING (attempter_user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.get_share_leaderboard(_share_id uuid)
RETURNS TABLE (
  id uuid,
  display_name text,
  score_correct integer,
  score_total integer,
  attempted_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT a.id, a.display_name, a.score_correct, a.score_total, a.attempted_at
  FROM public.quiz_share_attempts a
  WHERE a.share_id = _share_id
  ORDER BY a.score_correct DESC, a.attempted_at ASC
  LIMIT 100;
$$;

REVOKE ALL ON FUNCTION public.get_share_leaderboard(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.get_share_leaderboard(uuid) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_my_share_attempt(_share_id uuid, _fingerprint text DEFAULT NULL)
RETURNS TABLE (
  id uuid,
  display_name text,
  score_correct integer,
  score_total integer,
  attempted_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT a.id, a.display_name, a.score_correct, a.score_total, a.attempted_at
  FROM public.quiz_share_attempts a
  WHERE a.share_id = _share_id
    AND (
      (auth.uid() IS NOT NULL AND a.attempter_user_id = auth.uid())
      OR (auth.uid() IS NULL AND _fingerprint IS NOT NULL
          AND a.attempter_user_id IS NULL
          AND a.fingerprint = _fingerprint)
    )
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_my_share_attempt(uuid, text) FROM public;
GRANT EXECUTE ON FUNCTION public.get_my_share_attempt(uuid, text) TO anon, authenticated;

-- ============ referral_codes ============
DROP POLICY IF EXISTS "Referral codes: public read" ON public.referral_codes;

CREATE POLICY "Referral codes: own read"
ON public.referral_codes
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- ============ xp_events ============
DROP POLICY IF EXISTS "XP: own delete" ON public.xp_events;
