CREATE OR REPLACE FUNCTION public.admin_list_promo_redemptions(_promo_code_id uuid)
RETURNS TABLE(
  user_id uuid,
  email text,
  display_name text,
  days_granted integer,
  redeemed_at timestamptz
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_owner_user() THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  RETURN QUERY
  SELECT
    r.user_id,
    u.email::text,
    p.display_name,
    r.days_granted,
    r.redeemed_at
  FROM public.promo_redemptions r
  LEFT JOIN auth.users u ON u.id = r.user_id
  LEFT JOIN public.profiles p ON p.user_id = r.user_id
  WHERE r.promo_code_id = _promo_code_id
  ORDER BY r.redeemed_at DESC
  LIMIT 200;
END;
$$;