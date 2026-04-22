-- One-time premium trial: track when a user activated their trial and when it expires.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS trial_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS trial_expires_at timestamptz;

-- Activate the one-time premium trial for the current user.
-- Returns { ok, reason?, trial_started_at?, trial_expires_at? }.
CREATE OR REPLACE FUNCTION public.activate_premium_trial(_duration_minutes int DEFAULT 1440)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_profile public.profiles%ROWTYPE;
  v_now timestamptz := now();
  v_expires timestamptz;
BEGIN
  IF v_user IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'not_authenticated');
  END IF;

  -- Cap duration between 5 minutes and 7 days for safety.
  IF _duration_minutes IS NULL OR _duration_minutes < 5 THEN
    _duration_minutes := 1440;
  END IF;
  IF _duration_minutes > 10080 THEN
    _duration_minutes := 10080;
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE user_id = v_user;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'no_profile');
  END IF;

  -- Already a paying premium user — no need for trial.
  IF v_profile.is_premium = true
     AND (v_profile.premium_until IS NULL OR v_profile.premium_until > v_now)
     AND COALESCE(v_profile.plan, '') <> '' THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'already_premium');
  END IF;

  -- One-time only.
  IF v_profile.trial_started_at IS NOT NULL THEN
    RETURN jsonb_build_object(
      'ok', false,
      'reason', 'trial_already_used',
      'trial_started_at', v_profile.trial_started_at,
      'trial_expires_at', v_profile.trial_expires_at
    );
  END IF;

  v_expires := v_now + make_interval(mins => _duration_minutes);

  UPDATE public.profiles
  SET trial_started_at = v_now,
      trial_expires_at = v_expires,
      updated_at = v_now
  WHERE user_id = v_user;

  RETURN jsonb_build_object(
    'ok', true,
    'trial_started_at', v_now,
    'trial_expires_at', v_expires
  );
END;
$$;