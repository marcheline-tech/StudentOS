-- Add sync_frequency column to control how often we auto-push events to Google.
-- Values: 'manual' (no auto-sync), 'hourly', 'daily'. Default 'hourly' for new connections.
ALTER TABLE public.google_calendar_tokens
  ADD COLUMN IF NOT EXISTS sync_frequency text NOT NULL DEFAULT 'hourly'
    CHECK (sync_frequency IN ('manual', 'hourly', 'daily'));

-- Track when the auto-sync job last ran for this user, so the scheduler can
-- skip users not yet due for their next sync.
ALTER TABLE public.google_calendar_tokens
  ADD COLUMN IF NOT EXISTS last_auto_sync_at timestamptz;

-- Index to quickly find users due for sync.
CREATE INDEX IF NOT EXISTS idx_gcal_tokens_sync_freq
  ON public.google_calendar_tokens (sync_frequency, last_auto_sync_at)
  WHERE revoked_at IS NULL;