-- 1) Enums
DO $$ BEGIN
  CREATE TYPE public.study_plan_status AS ENUM ('active', 'archived', 'completed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.study_plan_intensity AS ENUM ('light', 'balanced', 'intensive');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.study_technique AS ENUM ('active_recall', 'spaced_repetition', 'practice_questions', 'review', 'feynman');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2) Plans
CREATE TABLE IF NOT EXISTS public.study_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL,
  exam_date date NOT NULL,
  subjects text[] NOT NULL DEFAULT '{}',
  topics jsonb NOT NULL DEFAULT '{}'::jsonb,         -- { "Biology": ["Cells","Genetics"], ... }
  daily_minutes int NOT NULL DEFAULT 60 CHECK (daily_minutes BETWEEN 10 AND 600),
  intensity public.study_plan_intensity NOT NULL DEFAULT 'balanced',
  study_days smallint[] NOT NULL DEFAULT '{1,2,3,4,5}', -- 0=Sun..6=Sat
  status public.study_plan_status NOT NULL DEFAULT 'active',
  completion_pct real NOT NULL DEFAULT 0,
  generation_meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.study_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Plans: own select" ON public.study_plans FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Plans: own insert" ON public.study_plans FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Plans: own update" ON public.study_plans FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Plans: own delete" ON public.study_plans FOR DELETE USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_study_plans_user_status ON public.study_plans(user_id, status);

CREATE TRIGGER trg_study_plans_updated_at
  BEFORE UPDATE ON public.study_plans
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3) Days
CREATE TABLE IF NOT EXISTS public.study_plan_days (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  plan_id uuid NOT NULL REFERENCES public.study_plans(id) ON DELETE CASCADE,
  day_date date NOT NULL,
  total_minutes int NOT NULL DEFAULT 0,
  completed boolean NOT NULL DEFAULT false,
  completed_at timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (plan_id, day_date)
);

ALTER TABLE public.study_plan_days ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Plan days: own select" ON public.study_plan_days FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Plan days: own insert" ON public.study_plan_days FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Plan days: own update" ON public.study_plan_days FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Plan days: own delete" ON public.study_plan_days FOR DELETE USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_plan_days_plan_date ON public.study_plan_days(plan_id, day_date);

CREATE TRIGGER trg_plan_days_updated_at
  BEFORE UPDATE ON public.study_plan_days
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 4) Sessions
CREATE TABLE IF NOT EXISTS public.study_plan_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  plan_id uuid NOT NULL REFERENCES public.study_plans(id) ON DELETE CASCADE,
  day_id uuid NOT NULL REFERENCES public.study_plan_days(id) ON DELETE CASCADE,
  position int NOT NULL DEFAULT 0,
  subject text NOT NULL,
  topic text,
  technique public.study_technique NOT NULL DEFAULT 'active_recall',
  minutes int NOT NULL DEFAULT 30 CHECK (minutes BETWEEN 5 AND 240),
  description text,
  completed boolean NOT NULL DEFAULT false,
  completed_at timestamptz,
  skipped boolean NOT NULL DEFAULT false,
  task_id uuid REFERENCES public.tasks(id) ON DELETE SET NULL,
  calendar_event_id uuid REFERENCES public.calendar_events(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.study_plan_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Plan sessions: own select" ON public.study_plan_sessions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Plan sessions: own insert" ON public.study_plan_sessions FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Plan sessions: own update" ON public.study_plan_sessions FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Plan sessions: own delete" ON public.study_plan_sessions FOR DELETE USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_plan_sessions_day ON public.study_plan_sessions(day_id, position);
CREATE INDEX IF NOT EXISTS idx_plan_sessions_plan ON public.study_plan_sessions(plan_id);

CREATE TRIGGER trg_plan_sessions_updated_at
  BEFORE UPDATE ON public.study_plan_sessions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 5) Generation log (used to enforce free-plan weekly limit)
CREATE TABLE IF NOT EXISTS public.study_plan_generations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  plan_id uuid REFERENCES public.study_plans(id) ON DELETE SET NULL,
  kind text NOT NULL DEFAULT 'create',  -- 'create' | 'regenerate' | 'rebalance'
  model text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.study_plan_generations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Plan gens: own select" ON public.study_plan_generations FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Plan gens: own insert" ON public.study_plan_generations FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_plan_gens_user_time ON public.study_plan_generations(user_id, created_at DESC);

-- 6) Plan streak fields on profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS plan_streak_current int NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS plan_streak_best int NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS plan_streak_last_day date;

-- 7) Helper: count generations in last 7 days for current user
CREATE OR REPLACE FUNCTION public.study_plan_generations_last_7d()
RETURNS int
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT count(*)::int
  FROM public.study_plan_generations
  WHERE user_id = auth.uid()
    AND created_at >= now() - interval '7 days';
$$;

-- 8) Atomic helper: mark a day complete, bump plan streak, recompute plan completion
CREATE OR REPLACE FUNCTION public.mark_plan_day_complete(_day_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_day public.study_plan_days%ROWTYPE;
  v_plan_id uuid;
  v_total int;
  v_done int;
  v_pct real;
  v_today date := (now() at time zone 'UTC')::date;
  v_last date;
  v_current int;
  v_best int;
BEGIN
  IF v_user IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'not_authenticated');
  END IF;

  SELECT * INTO v_day FROM public.study_plan_days WHERE id = _day_id AND user_id = v_user;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'not_found');
  END IF;

  IF NOT v_day.completed THEN
    UPDATE public.study_plan_days
    SET completed = true, completed_at = now(), updated_at = now()
    WHERE id = _day_id;

    -- mark all non-skipped sessions complete
    UPDATE public.study_plan_sessions
    SET completed = true, completed_at = now(), updated_at = now()
    WHERE day_id = _day_id AND completed = false AND skipped = false;
  END IF;

  v_plan_id := v_day.plan_id;

  -- recompute plan completion %
  SELECT count(*) INTO v_total FROM public.study_plan_days WHERE plan_id = v_plan_id;
  SELECT count(*) INTO v_done  FROM public.study_plan_days WHERE plan_id = v_plan_id AND completed = true;
  v_pct := CASE WHEN v_total = 0 THEN 0 ELSE (v_done::real / v_total::real) * 100 END;

  UPDATE public.study_plans
  SET completion_pct = v_pct,
      status = CASE WHEN v_done = v_total AND v_total > 0 THEN 'completed'::public.study_plan_status ELSE status END,
      updated_at = now()
  WHERE id = v_plan_id;

  -- bump plan streak (only when completing today's day)
  IF v_day.day_date = v_today THEN
    SELECT plan_streak_last_day, plan_streak_current, plan_streak_best
      INTO v_last, v_current, v_best
    FROM public.profiles WHERE user_id = v_user;

    IF v_last = v_today THEN
      -- already counted today
      NULL;
    ELSIF v_last = v_today - 1 THEN
      v_current := v_current + 1;
    ELSE
      v_current := 1;
    END IF;

    IF v_current > COALESCE(v_best, 0) THEN
      v_best := v_current;
    END IF;

    UPDATE public.profiles
    SET plan_streak_current = v_current,
        plan_streak_best = v_best,
        plan_streak_last_day = v_today,
        updated_at = now()
    WHERE user_id = v_user;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'completion_pct', v_pct,
    'plan_completed', v_done = v_total AND v_total > 0
  );
END;
$function$;