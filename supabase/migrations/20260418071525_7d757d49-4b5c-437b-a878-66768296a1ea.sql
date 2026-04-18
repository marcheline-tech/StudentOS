-- Subjects
CREATE TABLE public.subjects (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  emoji TEXT NOT NULL DEFAULT '📘',
  color TEXT NOT NULL DEFAULT 'indigo',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Subjects: own select" ON public.subjects FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Subjects: own insert" ON public.subjects FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Subjects: own update" ON public.subjects FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Subjects: own delete" ON public.subjects FOR DELETE USING (auth.uid() = user_id);
CREATE TRIGGER update_subjects_updated_at BEFORE UPDATE ON public.subjects
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE INDEX idx_subjects_user ON public.subjects(user_id);

-- Notes
CREATE TABLE public.notes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  content TEXT,
  source_type TEXT NOT NULL DEFAULT 'text' CHECK (source_type IN ('text','pdf','image','audio','video','link')),
  file_path TEXT,
  file_name TEXT,
  file_size BIGINT,
  summary TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Notes: own select" ON public.notes FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Notes: own insert" ON public.notes FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Notes: own update" ON public.notes FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Notes: own delete" ON public.notes FOR DELETE USING (auth.uid() = user_id);
CREATE TRIGGER update_notes_updated_at BEFORE UPDATE ON public.notes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE INDEX idx_notes_user ON public.notes(user_id);
CREATE INDEX idx_notes_subject ON public.notes(subject_id);

-- Storage bucket (private)
INSERT INTO storage.buckets (id, name, public) VALUES ('notes', 'notes', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Notes files: own select" ON storage.objects FOR SELECT
  USING (bucket_id = 'notes' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Notes files: own insert" ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'notes' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Notes files: own update" ON storage.objects FOR UPDATE
  USING (bucket_id = 'notes' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Notes files: own delete" ON storage.objects FOR DELETE
  USING (bucket_id = 'notes' AND auth.uid()::text = (storage.foldername(name))[1]);