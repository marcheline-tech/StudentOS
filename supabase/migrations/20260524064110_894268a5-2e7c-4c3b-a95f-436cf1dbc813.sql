-- 1. xp_events: remove client INSERT policy, gate writes through SECURITY DEFINER RPC
DROP POLICY IF EXISTS "XP: own insert" ON public.xp_events;

CREATE OR REPLACE FUNCTION public.award_xp(
  _reason text,
  _delta integer,
  _ref_table text DEFAULT NULL,
  _ref_id uuid DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_max integer;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;
  IF _delta IS NULL OR _delta <= 0 THEN
    RAISE EXCEPTION 'invalid_delta';
  END IF;

  -- Whitelist of reasons -> max delta per single award
  v_max := CASE _reason
    WHEN 'task_complete'    THEN 25
    WHEN 'mcq_correct'      THEN 10
    WHEN 'mcq_submit'       THEN 5
    WHEN 'flashcard_good'   THEN 20
    WHEN 'flashcard_easy'   THEN 25
    WHEN 'solver_solve'     THEN 15
    WHEN 'streak_daily'     THEN 50
    WHEN 'note_create'      THEN 10
    ELSE NULL
  END;

  IF v_max IS NULL THEN
    RAISE EXCEPTION 'invalid_reason';
  END IF;
  IF _delta > v_max THEN
    _delta := v_max;
  END IF;

  INSERT INTO public.xp_events (user_id, reason, delta, ref_table, ref_id)
  VALUES (v_user, _reason, _delta, _ref_table, _ref_id);
END;
$$;

REVOKE ALL ON FUNCTION public.award_xp(text, integer, text, uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.award_xp(text, integer, text, uuid) TO authenticated;

-- 2. google_oauth_states: explicit policies so users can manage their own CSRF state
ALTER TABLE public.google_oauth_states ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "OAuth states: own insert" ON public.google_oauth_states;
CREATE POLICY "OAuth states: own insert" ON public.google_oauth_states
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "OAuth states: own delete" ON public.google_oauth_states;
CREATE POLICY "OAuth states: own delete" ON public.google_oauth_states
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- 3. referrals: lock down writes explicitly (only SECURITY DEFINER RPCs may write)
DROP POLICY IF EXISTS "Referrals: no direct insert" ON public.referrals;
CREATE POLICY "Referrals: no direct insert" ON public.referrals
  FOR INSERT TO authenticated
  WITH CHECK (false);

DROP POLICY IF EXISTS "Referrals: no direct update" ON public.referrals;
CREATE POLICY "Referrals: no direct update" ON public.referrals
  FOR UPDATE TO authenticated
  USING (false);

DROP POLICY IF EXISTS "Referrals: no direct delete" ON public.referrals;
CREATE POLICY "Referrals: no direct delete" ON public.referrals
  FOR DELETE TO authenticated
  USING (false);
