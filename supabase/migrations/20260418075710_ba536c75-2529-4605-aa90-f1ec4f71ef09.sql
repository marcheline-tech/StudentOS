
CREATE TABLE public.flashcard_reviews (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  study_set_id UUID NOT NULL REFERENCES public.study_sets(id) ON DELETE CASCADE,
  card_key TEXT NOT NULL,
  ease REAL NOT NULL DEFAULT 2.5,
  interval_days REAL NOT NULL DEFAULT 0,
  repetitions INTEGER NOT NULL DEFAULT 0,
  lapses INTEGER NOT NULL DEFAULT 0,
  last_rating TEXT,
  last_reviewed_at TIMESTAMPTZ,
  due_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, study_set_id, card_key)
);

ALTER TABLE public.flashcard_reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Reviews: own select" ON public.flashcard_reviews
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Reviews: own insert" ON public.flashcard_reviews
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Reviews: own update" ON public.flashcard_reviews
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Reviews: own delete" ON public.flashcard_reviews
  FOR DELETE USING (auth.uid() = user_id);

CREATE INDEX idx_flashcard_reviews_due
  ON public.flashcard_reviews (user_id, study_set_id, due_at);

CREATE TRIGGER update_flashcard_reviews_updated_at
  BEFORE UPDATE ON public.flashcard_reviews
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
