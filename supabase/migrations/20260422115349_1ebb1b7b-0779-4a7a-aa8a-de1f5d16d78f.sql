-- Audit log of processed Paddle webhook events for idempotency.
CREATE TABLE IF NOT EXISTS public.paddle_events (
  event_id text PRIMARY KEY,
  event_type text NOT NULL,
  user_id uuid,
  payload jsonb NOT NULL,
  processed_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.paddle_events ENABLE ROW LEVEL SECURITY;

-- Only the service role / owner can read; no public policy = no anon access.
CREATE POLICY "Paddle events: owner select"
ON public.paddle_events
FOR SELECT
USING (public.is_owner_user());

CREATE INDEX IF NOT EXISTS paddle_events_user_id_idx ON public.paddle_events (user_id);
CREATE INDEX IF NOT EXISTS paddle_events_type_idx ON public.paddle_events (event_type);