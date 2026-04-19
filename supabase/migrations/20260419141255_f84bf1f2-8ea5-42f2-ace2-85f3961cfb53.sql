-- Trigger: when a task linked to a study plan session changes its status,
-- mirror the completion onto the plan session.
CREATE OR REPLACE FUNCTION public.sync_task_to_plan_session()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session_id uuid;
  v_now timestamptz := now();
BEGIN
  -- Only act when the status field actually changes.
  IF TG_OP = 'UPDATE' AND NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;

  -- Find a plan session that points at this task (if any).
  SELECT id INTO v_session_id
  FROM public.study_plan_sessions
  WHERE task_id = NEW.id
    AND user_id = NEW.user_id
  LIMIT 1;

  IF v_session_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.status = 'done' THEN
    UPDATE public.study_plan_sessions
    SET completed = true,
        completed_at = COALESCE(completed_at, v_now),
        updated_at = v_now
    WHERE id = v_session_id
      AND completed = false;
  ELSE
    -- Reopened (todo / in_progress) → mirror back.
    UPDATE public.study_plan_sessions
    SET completed = false,
        completed_at = NULL,
        updated_at = v_now
    WHERE id = v_session_id
      AND completed = true;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_task_to_plan_session ON public.tasks;
CREATE TRIGGER trg_sync_task_to_plan_session
AFTER INSERT OR UPDATE OF status ON public.tasks
FOR EACH ROW
EXECUTE FUNCTION public.sync_task_to_plan_session();