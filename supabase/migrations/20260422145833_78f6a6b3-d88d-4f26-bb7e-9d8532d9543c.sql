ALTER TABLE public.paddle_events
  ADD COLUMN IF NOT EXISTS diagnostics jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS paddle_events_processed_at_idx
  ON public.paddle_events (processed_at DESC);