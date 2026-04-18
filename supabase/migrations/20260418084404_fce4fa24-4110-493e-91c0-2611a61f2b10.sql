-- =========================================================
-- PHASE 1 FOUNDATION
-- =========================================================

-- 1. PREMIUM FLAG ------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_premium BOOLEAN NOT NULL DEFAULT false;

-- 2. XP EVENTS ---------------------------------------------------
CREATE TABLE public.xp_events (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  delta INTEGER NOT NULL,                 -- positive = earned, negative = correction
  reason TEXT NOT NULL,                   -- e.g. 'task_complete', 'mcq_correct'
  ref_table TEXT,                         -- optional: which table the source row lives in
  ref_id UUID,                            -- optional: id of the source row
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX xp_events_user_created_idx
  ON public.xp_events (user_id, created_at DESC);

ALTER TABLE public.xp_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "XP: own select" ON public.xp_events
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "XP: own insert" ON public.xp_events
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "XP: own delete" ON public.xp_events
  FOR DELETE USING (auth.uid() = user_id);
-- Immutable history: no update policy.

-- 3. TASKS -------------------------------------------------------
CREATE TYPE public.task_priority AS ENUM ('low', 'medium', 'high', 'urgent');
CREATE TYPE public.task_status   AS ENUM ('todo', 'in_progress', 'done');

CREATE TABLE public.tasks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  notes TEXT,
  due_at TIMESTAMPTZ,
  priority public.task_priority NOT NULL DEFAULT 'medium',
  status public.task_status NOT NULL DEFAULT 'todo',
  position REAL NOT NULL DEFAULT 0,       -- for drag-reorder later
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX tasks_user_status_due_idx
  ON public.tasks (user_id, status, due_at NULLS LAST);

ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tasks: own select" ON public.tasks
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Tasks: own insert" ON public.tasks
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Tasks: own update" ON public.tasks
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Tasks: own delete" ON public.tasks
  FOR DELETE USING (auth.uid() = user_id);

CREATE TRIGGER tasks_set_updated_at
  BEFORE UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 4. CALENDAR EVENTS --------------------------------------------
CREATE TYPE public.calendar_event_kind AS ENUM ('exam', 'study', 'deadline', 'other');
CREATE TYPE public.sync_status AS ENUM ('local', 'synced', 'pending', 'error');

CREATE TABLE public.calendar_events (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  all_day BOOLEAN NOT NULL DEFAULT false,
  kind public.calendar_event_kind NOT NULL DEFAULT 'other',
  color TEXT,                             -- optional override (else from subject)
  -- Google Calendar sync fields (filled by Phase 6)
  google_event_id TEXT,
  google_etag TEXT,
  sync_status public.sync_status NOT NULL DEFAULT 'local',
  last_synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX calendar_events_user_starts_idx
  ON public.calendar_events (user_id, starts_at);
CREATE UNIQUE INDEX calendar_events_user_google_uniq
  ON public.calendar_events (user_id, google_event_id)
  WHERE google_event_id IS NOT NULL;

ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Events: own select" ON public.calendar_events
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Events: own insert" ON public.calendar_events
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Events: own update" ON public.calendar_events
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Events: own delete" ON public.calendar_events
  FOR DELETE USING (auth.uid() = user_id);

CREATE TRIGGER calendar_events_set_updated_at
  BEFORE UPDATE ON public.calendar_events
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Validation: ends_at must be >= starts_at (use a trigger, not a CHECK,
-- so we can extend it later with time-based logic without immutability headaches).
CREATE OR REPLACE FUNCTION public.calendar_events_validate()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.ends_at < NEW.starts_at THEN
    RAISE EXCEPTION 'calendar_events.ends_at must be >= starts_at';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER calendar_events_validate_trg
  BEFORE INSERT OR UPDATE ON public.calendar_events
  FOR EACH ROW EXECUTE FUNCTION public.calendar_events_validate();

-- 5. GOOGLE CALENDAR TOKENS -------------------------------------
-- Enable pgcrypto for symmetric encryption of refresh tokens (Phase 6).
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE public.google_calendar_tokens (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE,
  -- Stored encrypted (pgp_sym_encrypt) by edge functions; never selected client-side.
  access_token_enc BYTEA,
  refresh_token_enc BYTEA,
  expires_at TIMESTAMPTZ,
  calendar_id TEXT NOT NULL DEFAULT 'primary',
  sync_token TEXT,
  channel_id TEXT,
  resource_id TEXT,
  channel_expires_at TIMESTAMPTZ,
  last_synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.google_calendar_tokens ENABLE ROW LEVEL SECURITY;
-- Owner can see existence + non-secret fields, but the encrypted blobs are still
-- meaningless without the server-side encryption key.
CREATE POLICY "GCal tokens: own select" ON public.google_calendar_tokens
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "GCal tokens: own insert" ON public.google_calendar_tokens
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "GCal tokens: own update" ON public.google_calendar_tokens
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "GCal tokens: own delete" ON public.google_calendar_tokens
  FOR DELETE USING (auth.uid() = user_id);

CREATE TRIGGER gcal_tokens_set_updated_at
  BEFORE UPDATE ON public.google_calendar_tokens
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 6. SOLVER SESSIONS --------------------------------------------
CREATE TYPE public.solver_input_kind AS ENUM ('text', 'image', 'voice', 'mixed');

CREATE TABLE public.solver_sessions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  input_kind public.solver_input_kind NOT NULL,
  prompt TEXT,                            -- typed text or voice transcript
  image_path TEXT,                        -- storage path in 'solver' bucket
  audio_path TEXT,
  -- Structured answer payload from the AI: { steps, final_answer, eli10_steps, eli10_final }
  answer JSONB,
  model TEXT,
  error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX solver_sessions_user_created_idx
  ON public.solver_sessions (user_id, created_at DESC);

ALTER TABLE public.solver_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Solver: own select" ON public.solver_sessions
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Solver: own insert" ON public.solver_sessions
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Solver: own update" ON public.solver_sessions
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Solver: own delete" ON public.solver_sessions
  FOR DELETE USING (auth.uid() = user_id);

-- 7. QUIZ SHARES (viral) ----------------------------------------
CREATE TABLE public.quiz_shares (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,                  -- owner
  study_set_id UUID NOT NULL REFERENCES public.study_sets(id) ON DELETE CASCADE,
  note_id UUID REFERENCES public.notes(id) ON DELETE SET NULL,
  public_slug TEXT NOT NULL UNIQUE,       -- short id used in /q/:slug
  title TEXT,                             -- snapshot for the share card
  score_correct INTEGER NOT NULL DEFAULT 0,
  score_total INTEGER NOT NULL DEFAULT 0,
  taken_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  allow_retake BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX quiz_shares_user_created_idx
  ON public.quiz_shares (user_id, created_at DESC);

ALTER TABLE public.quiz_shares ENABLE ROW LEVEL SECURITY;
-- Public can read by slug (the slug itself is the secret).
CREATE POLICY "Quiz shares: public read" ON public.quiz_shares
  FOR SELECT USING (true);
CREATE POLICY "Quiz shares: own insert" ON public.quiz_shares
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Quiz shares: own update" ON public.quiz_shares
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Quiz shares: own delete" ON public.quiz_shares
  FOR DELETE USING (auth.uid() = user_id);

CREATE TRIGGER quiz_shares_set_updated_at
  BEFORE UPDATE ON public.quiz_shares
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Friend attempts on a shared quiz (viewer fills these in).
CREATE TABLE public.quiz_share_attempts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  share_id UUID NOT NULL REFERENCES public.quiz_shares(id) ON DELETE CASCADE,
  attempter_user_id UUID,                 -- nullable: anonymous attempts allowed
  display_name TEXT,                      -- shown on comparison view
  score_correct INTEGER NOT NULL DEFAULT 0,
  score_total INTEGER NOT NULL DEFAULT 0,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX quiz_share_attempts_share_idx
  ON public.quiz_share_attempts (share_id, attempted_at DESC);

ALTER TABLE public.quiz_share_attempts ENABLE ROW LEVEL SECURITY;
-- Anyone can read attempts (so the public share page can show comparisons).
CREATE POLICY "Share attempts: public read" ON public.quiz_share_attempts
  FOR SELECT USING (true);
-- Anyone (incl. anonymous) can insert their own attempt against a share.
CREATE POLICY "Share attempts: public insert" ON public.quiz_share_attempts
  FOR INSERT WITH CHECK (true);
-- Only the share owner can clean up attempts on their share.
CREATE POLICY "Share attempts: owner delete" ON public.quiz_share_attempts
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.quiz_shares qs
      WHERE qs.id = quiz_share_attempts.share_id
        AND qs.user_id = auth.uid()
    )
  );

-- 8. REFERRALS --------------------------------------------------
CREATE TYPE public.referral_status AS ENUM ('pending', 'qualified', 'rewarded');

-- Each user has one referral code (auto-created on first read in app code).
CREATE TABLE public.referral_codes (
  user_id UUID NOT NULL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.referral_codes ENABLE ROW LEVEL SECURITY;
-- Public read so /r/:code can resolve the referrer at signup.
CREATE POLICY "Referral codes: public read" ON public.referral_codes
  FOR SELECT USING (true);
CREATE POLICY "Referral codes: own insert" ON public.referral_codes
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- One row per referred friend.
CREATE TABLE public.referrals (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  referrer_user_id UUID NOT NULL,
  referred_user_id UUID NOT NULL UNIQUE,  -- a user can only be referred once
  code TEXT NOT NULL,
  status public.referral_status NOT NULL DEFAULT 'pending',
  qualified_at TIMESTAMPTZ,
  rewarded_at TIMESTAMPTZ,
  premium_granted_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX referrals_referrer_idx
  ON public.referrals (referrer_user_id, created_at DESC);

ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;
-- Both sides of the referral can see the row.
CREATE POLICY "Referrals: involved select" ON public.referrals
  FOR SELECT USING (
    auth.uid() = referrer_user_id OR auth.uid() = referred_user_id
  );
-- Inserts happen from edge functions (service role) on signup; no client insert policy.

CREATE TRIGGER referrals_set_updated_at
  BEFORE UPDATE ON public.referrals
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 9. SOLVER STORAGE BUCKET --------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('solver', 'solver', false)
ON CONFLICT (id) DO NOTHING;

-- Owner-only access; files must be stored under '<user_id>/...'.
CREATE POLICY "Solver bucket: read own"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'solver'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );
CREATE POLICY "Solver bucket: insert own"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'solver'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );
CREATE POLICY "Solver bucket: update own"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'solver'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );
CREATE POLICY "Solver bucket: delete own"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'solver'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );