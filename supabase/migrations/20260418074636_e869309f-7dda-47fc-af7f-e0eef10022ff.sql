-- Persist generated study sets per note
CREATE TABLE public.study_sets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  note_id UUID NOT NULL REFERENCES public.notes(id) ON DELETE CASCADE,
  mode TEXT NOT NULL CHECK (mode IN ('flashcards', 'mcq', 'open')),
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_study_sets_note_id ON public.study_sets(note_id);
CREATE INDEX idx_study_sets_user_id ON public.study_sets(user_id);

ALTER TABLE public.study_sets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Study sets: own select" ON public.study_sets
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Study sets: own insert" ON public.study_sets
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Study sets: own update" ON public.study_sets
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Study sets: own delete" ON public.study_sets
  FOR DELETE USING (auth.uid() = user_id);

CREATE TRIGGER update_study_sets_updated_at
  BEFORE UPDATE ON public.study_sets
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();