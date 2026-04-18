-- Track every MCQ answer so the Weakness Detector can surface
-- recurring wrong-answer patterns (independent of study-set regenerations).
CREATE TABLE public.mcq_attempts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  study_set_id UUID NOT NULL REFERENCES public.study_sets(id) ON DELETE CASCADE,
  note_id UUID NOT NULL REFERENCES public.notes(id) ON DELETE CASCADE,
  question_index INTEGER NOT NULL,
  question_hash TEXT NOT NULL,        -- sha256 of normalized question text
  question_text TEXT NOT NULL,        -- snapshot for display in weakness UI
  picked_index INTEGER NOT NULL,
  correct_index INTEGER NOT NULL,
  is_correct BOOLEAN NOT NULL,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for the analytics queries we'll run.
CREATE INDEX mcq_attempts_user_recent_idx
  ON public.mcq_attempts (user_id, attempted_at DESC);
CREATE INDEX mcq_attempts_user_note_idx
  ON public.mcq_attempts (user_id, note_id);
CREATE INDEX mcq_attempts_user_qhash_idx
  ON public.mcq_attempts (user_id, question_hash);

ALTER TABLE public.mcq_attempts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "MCQ attempts: own select"
  ON public.mcq_attempts FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "MCQ attempts: own insert"
  ON public.mcq_attempts FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "MCQ attempts: own delete"
  ON public.mcq_attempts FOR DELETE
  USING (auth.uid() = user_id);

-- No update policy: attempts are immutable history.