-- 1. Track premium expiry on profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS premium_until timestamptz;

-- 2. Code generator: 8-char base32 (no easily confused chars)
CREATE OR REPLACE FUNCTION public.generate_referral_code()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  alphabet text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  candidate text;
  i int;
  exists_already boolean;
BEGIN
  LOOP
    candidate := '';
    FOR i IN 1..8 LOOP
      candidate := candidate || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    END LOOP;
    SELECT EXISTS (SELECT 1 FROM public.referral_codes WHERE code = candidate)
      INTO exists_already;
    EXIT WHEN NOT exists_already;
  END LOOP;
  RETURN candidate;
END;
$$;

-- 3. Auto-create referral_codes row on user creation
CREATE OR REPLACE FUNCTION public.handle_new_user_referral_code()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.referral_codes (user_id, code)
  VALUES (NEW.id, public.generate_referral_code())
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

-- referral_codes uses user_id as PK already (read-only file confirms columns); ensure uniqueness on user_id
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'referral_codes_user_id_key'
      AND conrelid = 'public.referral_codes'::regclass
  ) THEN
    BEGIN
      ALTER TABLE public.referral_codes ADD CONSTRAINT referral_codes_user_id_key UNIQUE (user_id);
    EXCEPTION WHEN duplicate_table OR duplicate_object THEN
      -- already there in some form
      NULL;
    END;
  END IF;
END $$;

DROP TRIGGER IF EXISTS on_auth_user_created_referral ON auth.users;
CREATE TRIGGER on_auth_user_created_referral
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_referral_code();

-- 4. Backfill referral_codes for users who don't have one yet
INSERT INTO public.referral_codes (user_id, code)
SELECT u.id, public.generate_referral_code()
FROM auth.users u
LEFT JOIN public.referral_codes rc ON rc.user_id = u.id
WHERE rc.user_id IS NULL;

-- 5. claim_referral(code): called by the new user right after signup
CREATE OR REPLACE FUNCTION public.claim_referral(_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_referrer uuid;
  v_existing public.referrals%ROWTYPE;
  v_normalized text;
BEGIN
  IF v_user IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'not_authenticated');
  END IF;
  IF _code IS NULL OR length(trim(_code)) = 0 THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'empty_code');
  END IF;

  v_normalized := upper(trim(_code));

  SELECT user_id INTO v_referrer
  FROM public.referral_codes
  WHERE code = v_normalized;

  IF v_referrer IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid_code');
  END IF;
  IF v_referrer = v_user THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'self_referral');
  END IF;

  -- already attached?
  SELECT * INTO v_existing
  FROM public.referrals
  WHERE referred_user_id = v_user
  LIMIT 1;
  IF FOUND THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'already_referred');
  END IF;

  INSERT INTO public.referrals (code, referrer_user_id, referred_user_id, status)
  VALUES (v_normalized, v_referrer, v_user, 'pending');

  RETURN jsonb_build_object('ok', true);
END;
$$;

-- 6. qualify_referral(): called when the user finishes onboarding
--    Marks their referral row qualified and grants the referrer 1 day premium per 3 qualified referrals.
CREATE OR REPLACE FUNCTION public.qualify_referral()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_ref public.referrals%ROWTYPE;
  v_qualified_total int;
  v_rewards_earned int;
  v_rewards_already int;
  v_new_rewards int;
  v_current_until timestamptz;
  v_new_until timestamptz;
BEGIN
  IF v_user IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'not_authenticated');
  END IF;

  SELECT * INTO v_ref
  FROM public.referrals
  WHERE referred_user_id = v_user
  LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', true, 'reason', 'no_referral');
  END IF;
  IF v_ref.status <> 'pending' THEN
    RETURN jsonb_build_object('ok', true, 'reason', 'already_processed');
  END IF;

  UPDATE public.referrals
  SET status = 'qualified', qualified_at = now(), updated_at = now()
  WHERE id = v_ref.id;

  -- How many total qualified referrals does the referrer now have?
  SELECT count(*) INTO v_qualified_total
  FROM public.referrals
  WHERE referrer_user_id = v_ref.referrer_user_id
    AND status IN ('qualified', 'rewarded');

  v_rewards_earned := v_qualified_total / 3;

  -- How many rewards have already been applied?
  SELECT count(*) INTO v_rewards_already
  FROM public.referrals
  WHERE referrer_user_id = v_ref.referrer_user_id
    AND status = 'rewarded'
    AND rewarded_at IS NOT NULL;
  -- We model 1 reward per 3 qualified, so rewards_already = floor(rewarded_count / 3) but
  -- since we mark exactly the milestone-triggering row "rewarded", rewards_already == count of rewarded rows.

  v_new_rewards := v_rewards_earned - v_rewards_already;

  IF v_new_rewards > 0 THEN
    -- Grant v_new_rewards day(s) of premium to the referrer, extending any existing premium.
    SELECT premium_until INTO v_current_until
    FROM public.profiles
    WHERE user_id = v_ref.referrer_user_id;

    v_new_until := GREATEST(COALESCE(v_current_until, now()), now()) + (v_new_rewards || ' days')::interval;

    UPDATE public.profiles
    SET premium_until = v_new_until,
        is_premium = true,
        updated_at = now()
    WHERE user_id = v_ref.referrer_user_id;

    -- Mark this referral as the one that triggered the reward.
    UPDATE public.referrals
    SET status = 'rewarded',
        rewarded_at = now(),
        premium_granted_until = v_new_until,
        updated_at = now()
    WHERE id = v_ref.id;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'qualified_total', v_qualified_total,
    'rewards_granted', v_new_rewards
  );
END;
$$;

-- 7. Stats RPC for the dashboard
CREATE OR REPLACE FUNCTION public.get_my_referral_stats()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_code text;
  v_qualified int;
  v_pending int;
  v_premium_until timestamptz;
  v_next_at int;
BEGIN
  IF v_user IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'not_authenticated');
  END IF;

  SELECT code INTO v_code FROM public.referral_codes WHERE user_id = v_user;

  SELECT
    count(*) FILTER (WHERE status IN ('qualified', 'rewarded')),
    count(*) FILTER (WHERE status = 'pending')
  INTO v_qualified, v_pending
  FROM public.referrals
  WHERE referrer_user_id = v_user;

  SELECT premium_until INTO v_premium_until
  FROM public.profiles WHERE user_id = v_user;

  v_next_at := 3 - (v_qualified % 3);
  IF v_next_at = 3 AND v_qualified > 0 THEN
    v_next_at := 3; -- next milestone is always +3 from current count
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'code', v_code,
    'qualified', v_qualified,
    'pending', v_pending,
    'premium_until', v_premium_until,
    'until_next_reward', v_next_at
  );
END;
$$;