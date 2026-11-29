-- Migration: 20261129_complete_member_experience.sql
-- Non-destructive additive schema for Member Identity, Multi-Week Progression,
-- Assessment Versioning, Body Measurements, Private Progress Photos, Nutrition Preferences,
-- Referrals & Rewards, Notifications, Audit Events, and Coach Review Queue.

-- 1. Extend public.profiles safely
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS referral_code TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS referred_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS onboarding_dismissed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS timezone TEXT NOT NULL DEFAULT 'Europe/Zurich',
  ADD COLUMN IF NOT EXISTS notification_preferences JSONB NOT NULL DEFAULT '{"email_workout":true,"email_expiry":true,"email_referral":true,"in_app":true}'::jsonb;

-- Backfill referral codes deterministically for any existing profile without one
UPDATE public.profiles
SET referral_code = 'SR-' || UPPER(SUBSTRING(REPLACE(id::text, '-', ''), 1, 8))
WHERE referral_code IS NULL;

-- Ensure trigger keeps role, membership_status, membership_tier protected
CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS TRIGGER AS $$
BEGIN
  IF current_user IN ('service_role', 'postgres', 'supabase_admin') THEN
    RETURN NEW;
  END IF;

  IF NEW.role IS DISTINCT FROM OLD.role THEN
    RAISE EXCEPTION 'Unauthorized: cannot modify role';
  END IF;

  IF NEW.membership_status IS DISTINCT FROM OLD.membership_status THEN
    RAISE EXCEPTION 'Unauthorized: cannot modify membership_status';
  END IF;

  IF NEW.membership_tier IS DISTINCT FROM OLD.membership_tier THEN
    RAISE EXCEPTION 'Unauthorized: cannot modify membership_tier';
  END IF;

  IF OLD.referred_by IS NOT NULL AND NEW.referred_by IS DISTINCT FROM OLD.referred_by THEN
    RAISE EXCEPTION 'Unauthorized: cannot modify existing referral attribution';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY INVOKER SET search_path = public;

-- 2. Assessment Version History
CREATE TABLE IF NOT EXISTS public.member_assessment_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  version_number INT NOT NULL DEFAULT 1,
  answers_json JSONB NOT NULL,
  change_summary TEXT,
  affects_eligibility BOOLEAN NOT NULL DEFAULT false,
  requires_professional_review BOOLEAN NOT NULL DEFAULT false,
  review_status TEXT NOT NULL DEFAULT 'approved' CHECK (review_status IN ('approved', 'pending_review', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.member_assessment_versions ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='member_assessment_versions' AND policyname='Users manage own assessment versions') THEN
    CREATE POLICY "Users manage own assessment versions" ON public.member_assessment_versions
      FOR ALL USING (auth.uid() = user_id OR is_admin()) WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

-- 3. Multi-Week Program Progression
ALTER TABLE public.member_workout_plans
  ADD COLUMN IF NOT EXISTS total_weeks INT NOT NULL DEFAULT 12,
  ADD COLUMN IF NOT EXISTS current_week INT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS public.workout_program_weeks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  plan_id TEXT NOT NULL REFERENCES public.member_workout_plans(id) ON DELETE CASCADE,
  week_number INT NOT NULL CHECK (week_number >= 1 AND week_number <= 52),
  status TEXT NOT NULL DEFAULT 'locked' CHECK (status IN ('current', 'locked', 'completed')),
  sessions_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  monthly_review_json JSONB,
  unlocked_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, plan_id, week_number)
);

ALTER TABLE public.workout_program_weeks ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='workout_program_weeks' AND policyname='Users manage own program weeks') THEN
    CREATE POLICY "Users manage own program weeks" ON public.workout_program_weeks
      FOR ALL USING (auth.uid() = user_id OR is_admin()) WITH CHECK (auth.uid() = user_id OR is_admin());
  END IF;
END $$;

-- 4. Individual Session States (not_started, in_progress, completed, recovery, skipped, rescheduled, pending_review)
CREATE TABLE IF NOT EXISTS public.workout_session_states (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  plan_id TEXT NOT NULL REFERENCES public.member_workout_plans(id) ON DELETE CASCADE,
  week_number INT NOT NULL,
  session_id TEXT NOT NULL,
  scheduled_day_index INT NOT NULL,
  status TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'completed', 'recovery', 'skipped', 'rescheduled', 'pending_review')),
  skip_reason TEXT,
  completed_exercises INT NOT NULL DEFAULT 0,
  total_exercises INT NOT NULL DEFAULT 0,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, plan_id, week_number, session_id)
);

ALTER TABLE public.workout_session_states ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='workout_session_states' AND policyname='Users manage own session states') THEN
    CREATE POLICY "Users manage own session states" ON public.workout_session_states
      FOR ALL USING (auth.uid() = user_id OR is_admin()) WITH CHECK (auth.uid() = user_id OR is_admin());
  END IF;
END $$;

-- 5. Extend workout_logs cleanly
ALTER TABLE public.workout_logs
  ADD COLUMN IF NOT EXISTS week_number INT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'completed',
  ADD COLUMN IF NOT EXISTS total_volume_kg NUMERIC NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_sets INT NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_workout_logs_user_date ON public.workout_logs(user_id, completed_at DESC);

-- 6. Body Measurements
CREATE TABLE IF NOT EXISTS public.body_measurements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  measurement_type TEXT NOT NULL CHECK (measurement_type IN ('weight', 'waist', 'hips', 'chest', 'arms', 'thighs')),
  value NUMERIC NOT NULL CHECK (value > 0),
  unit TEXT NOT NULL DEFAULT 'kg',
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  source TEXT NOT NULL DEFAULT 'self_reported' CHECK (source IN ('self_reported', 'verified')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.body_measurements ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='body_measurements' AND policyname='Users manage own body measurements') THEN
    CREATE POLICY "Users manage own body measurements" ON public.body_measurements
      FOR ALL USING (auth.uid() = user_id OR is_admin()) WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

-- 7. Private Progress Photos + Storage Buckets
CREATE TABLE IF NOT EXISTS public.progress_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  angle TEXT NOT NULL CHECK (angle IN ('front', 'side', 'back')),
  storage_path TEXT NOT NULL,
  program_week INT,
  milestone TEXT,
  note TEXT,
  taken_at DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.progress_photos ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='progress_photos' AND policyname='Users manage own progress photos') THEN
    CREATE POLICY "Users manage own progress photos" ON public.progress_photos
      FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

-- Create private bucket for progress-photos and public bucket for avatars
INSERT INTO storage.buckets (id, name, public)
VALUES ('progress-photos', 'progress-photos', false)
ON CONFLICT (id) DO UPDATE SET public = false;

INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='Users access own private progress photos') THEN
    CREATE POLICY "Users access own private progress photos" ON storage.objects
      FOR ALL TO authenticated
      USING (bucket_id = 'progress-photos' AND auth.uid()::text = (storage.foldername(name))[1])
      WITH CHECK (bucket_id = 'progress-photos' AND auth.uid()::text = (storage.foldername(name))[1]);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='Users upload own avatar') THEN
    CREATE POLICY "Users upload own avatar" ON storage.objects
      FOR ALL TO authenticated
      USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1])
      WITH CHECK (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='Public read avatars') THEN
    CREATE POLICY "Public read avatars" ON storage.objects
      FOR SELECT TO public
      USING (bucket_id = 'avatars');
  END IF;
END $$;

-- 8. Nutrition Preferences (persistent expansion after onboarding)
CREATE TABLE IF NOT EXISTS public.member_nutrition_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  diet_type TEXT NOT NULL DEFAULT 'flexible',
  allergens TEXT[] NOT NULL DEFAULT '{}'::text[],
  intolerances TEXT[] NOT NULL DEFAULT '{}'::text[],
  disliked_foods TEXT[] NOT NULL DEFAULT '{}'::text[],
  liked_foods TEXT[] NOT NULL DEFAULT '{}'::text[],
  preferred_ingredients TEXT[] NOT NULL DEFAULT '{}'::text[],
  excluded_ingredients TEXT[] NOT NULL DEFAULT '{}'::text[],
  cuisine_preferences TEXT[] NOT NULL DEFAULT '{}'::text[],
  meals_per_day INT NOT NULL DEFAULT 3 CHECK (meals_per_day IN (2, 3, 4, 5)),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.member_nutrition_preferences ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='member_nutrition_preferences' AND policyname='Users manage own nutrition preferences') THEN
    CREATE POLICY "Users manage own nutrition preferences" ON public.member_nutrition_preferences
      FOR ALL USING (auth.uid() = user_id OR is_admin()) WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

-- 9. Referrals & Rewards
CREATE TABLE IF NOT EXISTS public.referral_reward_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_key TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  reward_type TEXT NOT NULL CHECK (reward_type IN ('membership_extension', 'renewal_discount', 'bonus_access', 'achievement')),
  reward_value TEXT NOT NULL,
  is_test_mode BOOLEAN NOT NULL DEFAULT true,
  is_active BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.referral_reward_rules (rule_key, title, reward_type, reward_value, is_test_mode, is_active)
VALUES ('verified_friend_signup', 'TEST Reward: +14 Days Extension per Verified Referral', 'membership_extension', '14 days', true, true)
ON CONFLICT (rule_key) DO NOTHING;

ALTER TABLE public.referral_reward_rules ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='referral_reward_rules' AND policyname='Public view active reward rules') THEN
    CREATE POLICY "Public view active reward rules" ON public.referral_reward_rules
      FOR SELECT USING (is_active = true OR is_admin());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='referral_reward_rules' AND policyname='Admins manage reward rules') THEN
    CREATE POLICY "Admins manage reward rules" ON public.referral_reward_rules
      FOR ALL USING (is_admin()) WITH CHECK (is_admin());
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.referral_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  invitee_email TEXT NOT NULL,
  referral_code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'invitation_sent' CHECK (status IN ('invitation_sent', 'registered', 'verified', 'qualified', 'reward_pending', 'reward_granted', 'rejected')),
  invitee_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  rejection_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (referrer_id, invitee_email)
);

ALTER TABLE public.referral_invitations ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='referral_invitations' AND policyname='Referrers view own invitations') THEN
    CREATE POLICY "Referrers view own invitations" ON public.referral_invitations
      FOR SELECT USING (auth.uid() = referrer_id OR is_admin());
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.referral_rewards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  invitation_id UUID UNIQUE REFERENCES public.referral_invitations(id) ON DELETE SET NULL,
  reward_type TEXT NOT NULL,
  reward_label TEXT NOT NULL,
  is_test_reward BOOLEAN NOT NULL DEFAULT true,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'granted', 'redeemed', 'revoked')),
  granted_at TIMESTAMPTZ,
  redeemed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.referral_rewards ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='referral_rewards' AND policyname='Users view own referral rewards') THEN
    CREATE POLICY "Users view own referral rewards" ON public.referral_rewards
      FOR SELECT USING (auth.uid() = user_id OR is_admin());
  END IF;
END $$;

-- 10. Notifications
CREATE TABLE IF NOT EXISTS public.member_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  action_url TEXT,
  is_read BOOLEAN NOT NULL DEFAULT false,
  dedupe_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, dedupe_key)
);

ALTER TABLE public.member_notifications ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='member_notifications' AND policyname='Users manage own notifications') THEN
    CREATE POLICY "Users manage own notifications" ON public.member_notifications
      FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

-- 11. Plan Review Queue & Audit Events
CREATE TABLE IF NOT EXISTS public.plan_review_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  plan_id TEXT REFERENCES public.member_workout_plans(id) ON DELETE SET NULL,
  trigger_reason TEXT NOT NULL,
  safety_flags TEXT[] NOT NULL DEFAULT '{}'::text[],
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'modified')),
  coach_notes TEXT,
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ
);

ALTER TABLE public.plan_review_requests ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='plan_review_requests' AND policyname='Users view own plan reviews and admins manage') THEN
    CREATE POLICY "Users view own plan reviews and admins manage" ON public.plan_review_requests
      FOR SELECT USING (auth.uid() = user_id OR is_admin());
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='plan_review_requests' AND policyname='Users create own plan review requests') THEN
    CREATE POLICY "Users create own plan review requests" ON public.plan_review_requests
      FOR INSERT WITH CHECK (auth.uid() = user_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='plan_review_requests' AND policyname='Admins update plan review requests') THEN
    CREATE POLICY "Admins update plan review requests" ON public.plan_review_requests
      FOR UPDATE USING (is_admin()) WITH CHECK (is_admin());
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL,
  entity_type TEXT,
  entity_id TEXT,
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.audit_events ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='audit_events' AND policyname='Admins read audit events and users read own') THEN
    CREATE POLICY "Admins read audit events and users read own" ON public.audit_events
      FOR SELECT USING (auth.uid() = user_id OR is_admin());
  END IF;
END $$;
