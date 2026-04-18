CREATE TABLE public.daily_review_log (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  review_date DATE NOT NULL,
  reviews_count INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, review_date)
);

ALTER TABLE public.daily_review_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Daily log: own select" ON public.daily_review_log
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Daily log: own insert" ON public.daily_review_log
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Daily log: own update" ON public.daily_review_log
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Daily log: own delete" ON public.daily_review_log
  FOR DELETE USING (auth.uid() = user_id);

CREATE INDEX idx_daily_review_log_user_date
  ON public.daily_review_log (user_id, review_date DESC);

CREATE TRIGGER update_daily_review_log_updated_at
  BEFORE UPDATE ON public.daily_review_log
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();