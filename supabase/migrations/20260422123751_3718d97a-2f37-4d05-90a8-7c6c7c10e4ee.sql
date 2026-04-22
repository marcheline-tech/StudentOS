-- Allow the trial to be ended early (e.g. right after the first premium-gated
-- generation completes). Sets trial_expires_at = now() so all gating logic
-- that already checks the expiry timestamp immediately treats the user as free.
CREATE OR REPLACE FUNCTION public.consume_premium_trial(_reason text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_profile public.profiles%ROWTYPE;
  v_now timestamptz := now();
BEGIN
  IF v_user IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'not_authenticated');
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE user_id = v_user;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'no_profile');
  END IF;

  -- Only act on a currently-active trial. Paying premium users are untouched.
  IF v_profile.is_premium = true
     AND COALESCE(v_profile.plan, '') <> ''
     AND (v_profile.premium_until IS NULL OR v_profile.premium_until > v_now) THEN
    RETURN jsonb_build_object('ok', true, 'reason', 'paying_premium_skipped');
  END IF;

  IF v_profile.trial_started_at IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'no_trial');
  END IF;

  IF v_profile.trial_expires_at IS NOT NULL AND v_profile.trial_expires_at <= v_now THEN
    RETURN jsonb_build_object('ok', true, 'reason', 'already_expired',
      'trial_expires_at', v_profile.trial_expires_at);
  END IF;

  UPDATE public.profiles
  SET trial_expires_at = v_now,
      updated_at = v_now
  WHERE user_id = v_user;

  RETURN jsonb_build_object(
    'ok', true,
    'reason', COALESCE(_reason, 'consumed'),
    'trial_expires_at', v_now
  );
END;
$$;