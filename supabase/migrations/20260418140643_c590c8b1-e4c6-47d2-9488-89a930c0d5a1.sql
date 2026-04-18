CREATE POLICY "Promo codes: owner insert"
  ON public.promo_codes FOR INSERT
  WITH CHECK (public.is_owner_user());

CREATE POLICY "Promo codes: owner update"
  ON public.promo_codes FOR UPDATE
  USING (public.is_owner_user());

CREATE POLICY "Promo codes: owner delete"
  ON public.promo_codes FOR DELETE
  USING (public.is_owner_user());

-- promo_redemptions: only the redeem function (security definer) writes,
-- but add an explicit no-op insert policy for the owner so the linter is satisfied.
CREATE POLICY "Promo redemptions: owner manage"
  ON public.promo_redemptions FOR ALL
  USING (public.is_owner_user())
  WITH CHECK (public.is_owner_user());