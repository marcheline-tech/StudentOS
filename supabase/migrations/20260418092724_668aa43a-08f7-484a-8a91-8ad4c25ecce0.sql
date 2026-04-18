ALTER TABLE public.feedback
ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'other';

ALTER TABLE public.feedback
DROP CONSTRAINT IF EXISTS feedback_category_check;

ALTER TABLE public.feedback
ADD CONSTRAINT feedback_category_check
CHECK (category IN ('bug', 'idea', 'question', 'praise', 'other'));