CREATE TABLE public.note_chat_messages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  note_id UUID NOT NULL REFERENCES public.notes(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.note_chat_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Chat: own select" ON public.note_chat_messages
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Chat: own insert" ON public.note_chat_messages
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Chat: own update" ON public.note_chat_messages
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Chat: own delete" ON public.note_chat_messages
  FOR DELETE USING (auth.uid() = user_id);

CREATE INDEX idx_note_chat_messages_note
  ON public.note_chat_messages (user_id, note_id, created_at);