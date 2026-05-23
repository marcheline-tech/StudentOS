
-- 1) Prevent users from modifying privileged billing columns on their own profile.
CREATE OR REPLACE FUNCTION public.profiles_block_privileged_updates()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- Service role (e.g. webhooks, edge functions with service key) bypasses this guard.
  IF auth.role() = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF NEW.is_premium IS DISTINCT FROM OLD.is_premium
     OR NEW.plan IS DISTINCT FROM OLD.plan
     OR NEW.premium_until IS DISTINCT FROM OLD.premium_until
     OR NEW.paddle_customer_id IS DISTINCT FROM OLD.paddle_customer_id
     OR NEW.paddle_subscription_id IS DISTINCT FROM OLD.paddle_subscription_id
     OR NEW.trial_started_at IS DISTINCT FROM OLD.trial_started_at
     OR NEW.trial_expires_at IS DISTINCT FROM OLD.trial_expires_at
  THEN
    RAISE EXCEPTION 'profiles: privileged billing/trial columns can only be modified server-side';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_block_privileged_updates_trg ON public.profiles;
CREATE TRIGGER profiles_block_privileged_updates_trg
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.profiles_block_privileged_updates();

-- 2) Explicit INSERT policy on promo_redemptions: regular users cannot insert directly.
--    Owner ALL policy already exists; redemption flow uses redeem_promo_code() SECURITY DEFINER.
CREATE POLICY "Promo redemptions: deny direct user insert"
ON public.promo_redemptions
FOR INSERT
TO authenticated
WITH CHECK (public.is_owner_user());
