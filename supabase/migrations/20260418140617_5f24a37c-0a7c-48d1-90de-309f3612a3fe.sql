-- ===== Promo codes table =====
CREATE TABLE public.promo_codes (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  code text NOT NULL UNIQUE,
  days_granted integer NOT NULL CHECK (days_granted > 0 AND days_granted <= 3650),
  max_redemptions integer NOT NULL CHECK (max_redemptions > 0 AND max_redemptions <= 100000),
  expires_at timestamptz,
  notes text,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_promo_codes_code ON public.promo_codes (code);

ALTER TABLE public.promo_codes ENABLE ROW LEVEL SECURITY;

-- Only the owner email can read/manage codes directly.
-- All redemption goes through the SECURITY DEFINER function below.
CREATE POLICY "Promo codes: owner select"
  ON public.promo_codes FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM auth.users u
      WHERE u.id = auth.uid()
        AND lower(u.email) = 'setiawanmarcheline@gmail.com'
    )
  );

CREATE TRIGGER trg_promo_codes_updated_at
  BEFORE UPDATE ON public.promo_codes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ===== Promo redemptions table =====
CREATE TABLE public.promo_redemptions (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  promo_code_id uuid NOT NULL REFERENCES public.promo_codes(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  days_granted integer NOT NULL,
  premium_until_after timestamptz NOT NULL,
  redeemed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (promo_code_id, user_id)
);

CREATE INDEX idx_promo_redemptions_user ON public.promo_redemptions (user_id);
CREATE INDEX idx_promo_redemptions_code ON public.promo_redemptions (promo_code_id);

ALTER TABLE public.promo_redemptions ENABLE ROW LEVEL SECURITY;

-- Users see their own redemptions; owner sees all.
CREATE POLICY "Promo redemptions: own or owner select"
  ON public.promo_redemptions FOR SELECT
  USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM auth.users u
      WHERE u.id = auth.uid()
        AND lower(u.email) = 'setiawanmarcheline@gmail.com'
    )
  );

-- ===== Helper: is the caller the owner? =====
CREATE OR REPLACE FUNCTION public.is_owner_user()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM auth.users u
    WHERE u.id = auth.uid()
      AND lower(u.email) = 'setiawanmarcheline@gmail.com'
  );
$$;

-- ===== Owner-only: create a promo code =====
CREATE OR REPLACE FUNCTION public.admin_create_promo_code(
  _code text,
  _days_granted integer,
  _max_redemptions integer,
  _expires_at timestamptz DEFAULT NULL,
  _notes text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_normalized text;
  v_row public.promo_codes%ROWTYPE;
BEGIN
  IF v_user IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'not_authenticated');
  END IF;
  IF NOT public.is_owner_user() THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'not_authorized');
  END IF;
  IF _code IS NULL OR length(trim(_code)) < 3 OR length(trim(_code)) > 32 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid_code');
  END IF;
  IF _days_granted IS NULL OR _days_granted <= 0 OR _days_granted > 3650 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid_days');
  END IF;
  IF _max_redemptions IS NULL OR _max_redemptions <= 0 OR _max_redemptions > 100000 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid_max_redemptions');
  END IF;

  v_normalized := upper(trim(_code));

  INSERT INTO public.promo_codes (code, days_granted, max_redemptions, expires_at, notes, created_by)
  VALUES (v_normalized, _days_granted, _max_redemptions, _expires_at, NULLIF(trim(_notes), ''), v_user)
  RETURNING * INTO v_row;

  RETURN jsonb_build_object('ok', true, 'id', v_row.id, 'code', v_row.code);
EXCEPTION WHEN unique_violation THEN
  RETURN jsonb_build_object('ok', false, 'reason', 'duplicate_code');
END;
$$;

-- ===== Owner-only: list promo codes with redemption counts =====
CREATE OR REPLACE FUNCTION public.admin_list_promo_codes()
RETURNS TABLE (
  id uuid,
  code text,
  days_granted integer,
  max_redemptions integer,
  redemptions_used integer,
  expires_at timestamptz,
  notes text,
  created_at timestamptz
) LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_owner_user() THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  RETURN QUERY
  SELECT
    pc.id,
    pc.code,
    pc.days_granted,
    pc.max_redemptions,
    COALESCE((SELECT count(*)::int FROM public.promo_redemptions r WHERE r.promo_code_id = pc.id), 0) AS redemptions_used,
    pc.expires_at,
    pc.notes,
    pc.created_at
  FROM public.promo_codes pc
  ORDER BY pc.created_at DESC;
END;
$$;

-- ===== Owner-only: delete a promo code =====
CREATE OR REPLACE FUNCTION public.admin_delete_promo_code(_id uuid)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_owner_user() THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'not_authorized');
  END IF;
  DELETE FROM public.promo_codes WHERE id = _id;
  RETURN jsonb_build_object('ok', true);
END;
$$;

-- ===== Public: redeem a promo code =====
CREATE OR REPLACE FUNCTION public.redeem_promo_code(_code text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_normalized text;
  v_pc public.promo_codes%ROWTYPE;
  v_used integer;
  v_current_until timestamptz;
  v_new_until timestamptz;
  v_owner_id uuid;
BEGIN
  IF v_user IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'not_authenticated');
  END IF;
  IF _code IS NULL OR length(trim(_code)) = 0 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'empty_code');
  END IF;

  v_normalized := upper(trim(_code));

  SELECT * INTO v_pc FROM public.promo_codes WHERE code = v_normalized;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid_code');
  END IF;

  IF v_pc.expires_at IS NOT NULL AND v_pc.expires_at < now() THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'expired');
  END IF;

  -- Already redeemed by this user?
  IF EXISTS (SELECT 1 FROM public.promo_redemptions WHERE promo_code_id = v_pc.id AND user_id = v_user) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'already_redeemed');
  END IF;

  SELECT count(*) INTO v_used FROM public.promo_redemptions WHERE promo_code_id = v_pc.id;
  IF v_used >= v_pc.max_redemptions THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'max_redemptions_reached');
  END IF;

  -- Extend premium.
  SELECT premium_until INTO v_current_until FROM public.profiles WHERE user_id = v_user;
  v_new_until := GREATEST(COALESCE(v_current_until, now()), now()) + (v_pc.days_granted || ' days')::interval;

  UPDATE public.profiles
    SET premium_until = v_new_until,
        is_premium = true,
        updated_at = now()
    WHERE user_id = v_user;

  INSERT INTO public.promo_redemptions (promo_code_id, user_id, days_granted, premium_until_after)
  VALUES (v_pc.id, v_user, v_pc.days_granted, v_new_until);

  -- Credit a referral to the owner (if user isn't already referred and isn't the owner).
  v_owner_id := v_pc.created_by;
  IF v_owner_id IS NOT NULL AND v_owner_id <> v_user THEN
    IF NOT EXISTS (SELECT 1 FROM public.referrals WHERE referred_user_id = v_user) THEN
      INSERT INTO public.referrals (code, referrer_user_id, referred_user_id, status, qualified_at)
      VALUES (v_pc.code, v_owner_id, v_user, 'qualified', now());
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'days_granted', v_pc.days_granted,
    'premium_until', v_new_until
  );
END;
$$;