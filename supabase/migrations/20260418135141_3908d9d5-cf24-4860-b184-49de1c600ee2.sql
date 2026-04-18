-- Add metadata columns to google_calendar_tokens
ALTER TABLE public.google_calendar_tokens
  ADD COLUMN IF NOT EXISTS google_user_email text,
  ADD COLUMN IF NOT EXISTS granted_scopes text,
  ADD COLUMN IF NOT EXISTS revoked_at timestamptz;

-- Unique constraint: one connection per user
CREATE UNIQUE INDEX IF NOT EXISTS google_calendar_tokens_user_id_key
  ON public.google_calendar_tokens(user_id);

-- updated_at trigger
DROP TRIGGER IF EXISTS update_google_calendar_tokens_updated_at ON public.google_calendar_tokens;
CREATE TRIGGER update_google_calendar_tokens_updated_at
  BEFORE UPDATE ON public.google_calendar_tokens
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- OAuth state table (CSRF protection for the OAuth flow)
CREATE TABLE IF NOT EXISTS public.google_oauth_states (
  state text PRIMARY KEY,
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '10 minutes')
);

ALTER TABLE public.google_oauth_states ENABLE ROW LEVEL SECURITY;

-- No client-side access — only edge functions (service role) touch this table.
-- Intentionally no policies => locked down for anon/authenticated roles.

-- Index for cleanup
CREATE INDEX IF NOT EXISTS google_oauth_states_expires_at_idx
  ON public.google_oauth_states(expires_at);

-- updated_at trigger for calendar_events (already exists in many setups, ensure it)
DROP TRIGGER IF EXISTS update_calendar_events_updated_at ON public.calendar_events;
CREATE TRIGGER update_calendar_events_updated_at
  BEFORE UPDATE ON public.calendar_events
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Validation trigger for calendar_events (ensure ends_at >= starts_at)
DROP TRIGGER IF EXISTS calendar_events_validate_trigger ON public.calendar_events;
CREATE TRIGGER calendar_events_validate_trigger
  BEFORE INSERT OR UPDATE ON public.calendar_events
  FOR EACH ROW EXECUTE FUNCTION public.calendar_events_validate();