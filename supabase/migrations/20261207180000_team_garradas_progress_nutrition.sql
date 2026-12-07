-- Team Garradas Gym Methodology, Mifflin-St Jeor Calorie Plan History & Diet Adherence Tracking
-- Safe additive migration (preserves all existing member data, workout logs, payments & profiles)

ALTER TABLE public.member_assessments
  ADD COLUMN IF NOT EXISTS activity_factor numeric;

ALTER TABLE public.member_workout_plans
  ADD COLUMN IF NOT EXISTS program_code text,
  ADD COLUMN IF NOT EXISTS methodology_version text DEFAULT 'team_garradas_v1';

CREATE TABLE IF NOT EXISTS public.diet_adherence_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  logged_date date NOT NULL,
  adherence_pct integer NOT NULL CHECK (adherence_pct >= 0 AND adherence_pct <= 100),
  target_calories integer,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, logged_date)
);

ALTER TABLE public.diet_adherence_logs ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'diet_adherence_logs' AND policyname = 'Users manage own diet adherence logs'
  ) THEN
    CREATE POLICY "Users manage own diet adherence logs"
      ON public.diet_adherence_logs
      FOR ALL
      TO authenticated
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.calorie_plan_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  bmr integer NOT NULL,
  tdee integer NOT NULL,
  activity_factor numeric NOT NULL,
  target_calories integer NOT NULL,
  protein_g integer NOT NULL,
  fat_g integer NOT NULL,
  carbs_g integer NOT NULL,
  goal text NOT NULL,
  adjustment_delta_kcal integer NOT NULL DEFAULT 0,
  adjustment_reason text,
  meal_plan_json jsonb DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.calorie_plan_history ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'calorie_plan_history' AND policyname = 'Users manage own calorie plan history'
  ) THEN
    CREATE POLICY "Users manage own calorie plan history"
      ON public.calorie_plan_history
      FOR ALL
      TO authenticated
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_diet_adherence_user_date
  ON public.diet_adherence_logs (user_id, logged_date DESC);

CREATE INDEX IF NOT EXISTS idx_calorie_plan_history_user_created
  ON public.calorie_plan_history (user_id, created_at DESC);
