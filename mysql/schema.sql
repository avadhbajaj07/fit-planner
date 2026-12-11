-- ShapeRadar MySQL / MariaDB Schema for Hostinger Cloud Startup
-- Compatible with MySQL 8.0+ and MariaDB 10.6+ (InnoDB, utf8mb4_unicode_ci)

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS `profiles` (
  `id` CHAR(36) NOT NULL,
  `email` VARCHAR(255) NOT NULL,
  `password_hash` VARCHAR(255) NULL,
  `email_verified` TINYINT(1) NOT NULL DEFAULT 1,
  `auth_providers` JSON NULL,
  `full_name` VARCHAR(255) NULL,
  `avatar_url` TEXT NULL,
  `role` VARCHAR(32) NOT NULL DEFAULT 'customer',
  `membership_status` VARCHAR(32) NOT NULL DEFAULT 'unconfigured',
  `membership_tier` VARCHAR(32) NULL DEFAULT 'yearly',
  `is_demo_account` TINYINT(1) NOT NULL DEFAULT 0,
  `referral_code` VARCHAR(64) NULL,
  `referred_by` CHAR(36) NULL,
  `onboarding_dismissed_at` DATETIME(3) NULL,
  `timezone` VARCHAR(64) NOT NULL DEFAULT 'Europe/Zurich',
  `notification_preferences` JSON NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `profiles_email_key` (`email`),
  UNIQUE KEY `profiles_referral_code_key` (`referral_code`),
  KEY `profiles_referred_by_idx` (`referred_by`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `auth_tokens` (
  `id` CHAR(36) NOT NULL,
  `user_id` CHAR(36) NOT NULL,
  `token_type` VARCHAR(32) NOT NULL,
  `token_hash` VARCHAR(128) NOT NULL,
  `expires_at` DATETIME(3) NOT NULL,
  `used_at` DATETIME(3) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `auth_tokens_hash_idx` (`token_hash`),
  KEY `auth_tokens_user_idx` (`user_id`, `token_type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `member_assessments` (
  `id` CHAR(36) NOT NULL,
  `user_id` CHAR(36) NOT NULL,
  `version` VARCHAR(32) NOT NULL DEFAULT '2.0',
  `is_completed` TINYINT(1) NOT NULL DEFAULT 1,
  `gender` VARCHAR(32) NULL,
  `age` INT NULL,
  `age_bracket` VARCHAR(32) NULL,
  `goal` VARCHAR(64) NOT NULL,
  `fitness_level` VARCHAR(64) NOT NULL,
  `height_cm` DECIMAL(10,2) NULL,
  `weight_kg` DECIMAL(10,2) NULL,
  `target_weight_kg` DECIMAL(10,2) NULL,
  `body_shape` VARCHAR(64) NULL,
  `location` VARCHAR(32) NULL DEFAULT 'gym',
  `equipment` JSON NULL,
  `days_per_week` INT NOT NULL DEFAULT 3,
  `duration_minutes` INT NOT NULL DEFAULT 40,
  `restrictions` JSON NULL,
  `diet_type` VARCHAR(64) NULL,
  `muscle_focus` JSON NULL,
  `activity_factor` DECIMAL(6,3) NULL,
  `raw_answers_json` JSON NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `member_assessments_user_id_idx` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `member_assessment_versions` (
  `id` CHAR(36) NOT NULL,
  `user_id` CHAR(36) NOT NULL,
  `version_number` INT NOT NULL DEFAULT 1,
  `answers_json` JSON NOT NULL,
  `change_summary` TEXT NULL,
  `affects_eligibility` TINYINT(1) NOT NULL DEFAULT 0,
  `requires_professional_review` TINYINT(1) NOT NULL DEFAULT 0,
  `review_status` VARCHAR(32) NOT NULL DEFAULT 'approved',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_assessment_versions_user` (`user_id`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `exercises` (
  `id` VARCHAR(128) NOT NULL,
  `name` VARCHAR(255) NOT NULL,
  `description` TEXT NULL,
  `category` VARCHAR(64) NULL,
  `difficulty` VARCHAR(32) NOT NULL,
  `body_part` VARCHAR(64) NULL,
  `force_type` VARCHAR(64) NULL,
  `mechanic` VARCHAR(64) NULL,
  `primary_muscles` JSON NULL,
  `secondary_muscles` JSON NULL,
  `equipment_needed` JSON NULL,
  `raw_equipment` VARCHAR(255) NULL,
  `is_bodyweight` TINYINT(1) NULL DEFAULT 0,
  `is_unilateral` TINYINT(1) NULL DEFAULT 0,
  `start_image` TEXT NULL,
  `peak_image` TEXT NULL,
  `main_image` TEXT NULL,
  `instructions` JSON NULL,
  `tips` JSON NULL,
  `safety_notes` TEXT NULL,
  `contraindications` JSON NULL,
  `is_low_impact` TINYINT(1) NULL DEFAULT 0,
  `default_sets` INT NULL DEFAULT 3,
  `default_reps` VARCHAR(32) NULL DEFAULT '10-12',
  `default_rest_seconds` INT NULL DEFAULT 60,
  `review_status` VARCHAR(32) NOT NULL DEFAULT 'pending_review',
  `source_provider` VARCHAR(64) NULL DEFAULT 'RepDB',
  `source_version` VARCHAR(32) NULL DEFAULT '1.0',
  `attribution` TEXT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_exercises_difficulty` (`difficulty`),
  KEY `idx_exercises_review_status` (`review_status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `workout_templates` (
  `id` VARCHAR(128) NOT NULL,
  `title` VARCHAR(255) NOT NULL,
  `description` TEXT NULL,
  `goals` JSON NOT NULL,
  `fitness_levels` JSON NOT NULL,
  `required_equipment` JSON NOT NULL,
  `location` VARCHAR(32) NOT NULL,
  `days_per_week` JSON NOT NULL,
  `split` VARCHAR(64) NOT NULL,
  `duration_minutes` INT NOT NULL,
  `safe_for_restrictions` JSON NULL,
  `warmup_routine` JSON NULL,
  `recovery_rules` JSON NULL,
  `review_status` VARCHAR(32) NOT NULL DEFAULT 'approved',
  `reviewer` VARCHAR(255) NULL,
  `approved_at` DATETIME(3) NULL,
  `sessions_json` JSON NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `member_workout_plans` (
  `id` VARCHAR(128) NOT NULL,
  `user_id` CHAR(36) NULL,
  `template_id` VARCHAR(128) NULL,
  `assessment_id` CHAR(36) NULL,
  `goal` VARCHAR(64) NOT NULL,
  `fitness_level` VARCHAR(64) NOT NULL,
  `split` VARCHAR(64) NOT NULL,
  `days_per_week` INT NOT NULL,
  `duration_minutes` INT NOT NULL,
  `is_restricted_mode` TINYINT(1) NOT NULL DEFAULT 0,
  `safety_notice` TEXT NULL,
  `rationale` JSON NULL,
  `weekly_sessions_json` JSON NOT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `total_weeks` INT NOT NULL DEFAULT 12,
  `current_week` INT NOT NULL DEFAULT 1,
  `status` VARCHAR(32) NOT NULL DEFAULT 'active',
  `completed_at` DATETIME(3) NULL,
  `program_code` VARCHAR(64) NULL,
  `methodology_version` VARCHAR(64) NULL DEFAULT 'gym_v1',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_member_plans_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `workout_program_weeks` (
  `id` CHAR(36) NOT NULL,
  `user_id` CHAR(36) NOT NULL,
  `plan_id` VARCHAR(128) NOT NULL,
  `week_number` INT NOT NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'locked',
  `sessions_json` JSON NOT NULL,
  `monthly_review_json` JSON NULL,
  `unlocked_at` DATETIME(3) NULL,
  `completed_at` DATETIME(3) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `workout_program_weeks_user_plan_week_key` (`user_id`, `plan_id`, `week_number`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `workout_session_states` (
  `id` CHAR(36) NOT NULL,
  `user_id` CHAR(36) NOT NULL,
  `plan_id` VARCHAR(128) NOT NULL,
  `week_number` INT NOT NULL,
  `session_id` VARCHAR(128) NOT NULL,
  `scheduled_day_index` INT NOT NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'not_started',
  `skip_reason` TEXT NULL,
  `completed_exercises` INT NOT NULL DEFAULT 0,
  `total_exercises` INT NOT NULL DEFAULT 0,
  `started_at` DATETIME(3) NULL,
  `completed_at` DATETIME(3) NULL,
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `workout_session_states_unique_key` (`user_id`, `plan_id`, `week_number`, `session_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `workout_logs` (
  `id` CHAR(36) NOT NULL,
  `user_id` CHAR(36) NULL,
  `plan_id` VARCHAR(128) NULL,
  `session_id` VARCHAR(128) NOT NULL,
  `session_title` VARCHAR(255) NOT NULL,
  `duration_minutes` INT NOT NULL,
  `exercise_logs_json` JSON NOT NULL,
  `rpe_rating` INT NULL,
  `notes` TEXT NULL,
  `completed_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `week_number` INT NOT NULL DEFAULT 1,
  `status` VARCHAR(32) NOT NULL DEFAULT 'completed',
  `total_volume_kg` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `total_sets` INT NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `idx_workout_logs_user_date` (`user_id`, `completed_at`),
  KEY `idx_workout_logs_completed_at` (`completed_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `plan_review_requests` (
  `id` CHAR(36) NOT NULL,
  `user_id` CHAR(36) NOT NULL,
  `plan_id` VARCHAR(128) NULL,
  `trigger_reason` TEXT NOT NULL,
  `safety_flags` JSON NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'pending',
  `coach_notes` TEXT NULL,
  `reviewed_by` CHAR(36) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `reviewed_at` DATETIME(3) NULL,
  PRIMARY KEY (`id`),
  KEY `idx_plan_review_user` (`user_id`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `member_nutrition_plans` (
  `id` CHAR(36) NOT NULL,
  `user_id` CHAR(36) NULL,
  `assessment_id` CHAR(36) NULL,
  `daily_calories` INT NOT NULL,
  `protein_grams` INT NOT NULL,
  `carbs_grams` INT NOT NULL,
  `fats_grams` INT NOT NULL,
  `water_liters` DECIMAL(6,2) NOT NULL DEFAULT 3.00,
  `diet_type` VARCHAR(64) NOT NULL DEFAULT 'flexible',
  `meals_per_day` INT NULL DEFAULT 3,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_nutrition_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `member_nutrition_preferences` (
  `id` CHAR(36) NOT NULL,
  `user_id` CHAR(36) NOT NULL,
  `diet_type` VARCHAR(64) NOT NULL DEFAULT 'flexible',
  `allergens` JSON NULL,
  `intolerances` JSON NULL,
  `disliked_foods` JSON NULL,
  `liked_foods` JSON NULL,
  `preferred_ingredients` JSON NULL,
  `excluded_ingredients` JSON NULL,
  `cuisine_preferences` JSON NULL,
  `meals_per_day` INT NOT NULL DEFAULT 3,
  `training_time` VARCHAR(32) NOT NULL DEFAULT 'evening',
  `training_day_split` TINYINT(1) NOT NULL DEFAULT 0,
  `food_swaps_json` JSON NULL,
  `supplement_profile_json` JSON NULL,
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `member_nutrition_preferences_user_id_key` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `calorie_plan_history` (
  `id` CHAR(36) NOT NULL,
  `user_id` CHAR(36) NOT NULL,
  `bmr` INT NOT NULL,
  `tdee` INT NOT NULL,
  `activity_factor` DECIMAL(6,3) NOT NULL,
  `target_calories` INT NOT NULL,
  `protein_g` INT NOT NULL,
  `fat_g` INT NOT NULL,
  `carbs_g` INT NOT NULL,
  `goal` VARCHAR(64) NOT NULL,
  `adjustment_delta_kcal` INT NOT NULL DEFAULT 0,
  `adjustment_reason` TEXT NULL,
  `meal_plan_json` JSON NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_calorie_plan_history_user_created` (`user_id`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `diet_adherence_logs` (
  `id` CHAR(36) NOT NULL,
  `user_id` CHAR(36) NOT NULL,
  `logged_date` VARCHAR(32) NOT NULL,
  `adherence_pct` INT NOT NULL,
  `target_calories` INT NULL,
  `notes` TEXT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `diet_adherence_logs_user_id_logged_date_key` (`user_id`, `logged_date`),
  KEY `idx_diet_adherence_user_date` (`user_id`, `logged_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `body_measurements` (
  `id` CHAR(36) NOT NULL,
  `user_id` CHAR(36) NOT NULL,
  `measurement_type` VARCHAR(32) NOT NULL,
  `value` DECIMAL(10,2) NOT NULL,
  `unit` VARCHAR(16) NOT NULL DEFAULT 'kg',
  `recorded_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `source` VARCHAR(32) NOT NULL DEFAULT 'self_reported',
  `notes` TEXT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_measurements_user_recorded` (`user_id`, `recorded_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `progress_photos` (
  `id` CHAR(36) NOT NULL,
  `user_id` CHAR(36) NOT NULL,
  `angle` VARCHAR(32) NOT NULL,
  `storage_path` VARCHAR(512) NOT NULL,
  `program_week` INT NULL,
  `milestone` VARCHAR(128) NULL,
  `note` TEXT NULL,
  `taken_at` VARCHAR(32) NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_progress_photos_user` (`user_id`, `taken_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `consent_records` (
  `id` CHAR(36) NOT NULL,
  `user_id` CHAR(36) NULL,
  `protocol_version` VARCHAR(32) NOT NULL DEFAULT '2.0',
  `medical_disclaimer_accepted` TINYINT(1) NOT NULL DEFAULT 0,
  `sensitive_health_data_accepted` TINYINT(1) NOT NULL DEFAULT 0,
  `ip_address` VARCHAR(64) NULL,
  `user_agent` TEXT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `revoked_at` DATETIME(3) NULL,
  PRIMARY KEY (`id`),
  KEY `idx_consent_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `member_notifications` (
  `id` CHAR(36) NOT NULL,
  `user_id` CHAR(36) NOT NULL,
  `type` VARCHAR(64) NOT NULL,
  `title` VARCHAR(255) NOT NULL,
  `body` TEXT NOT NULL,
  `action_url` VARCHAR(255) NULL,
  `is_read` TINYINT(1) NOT NULL DEFAULT 0,
  `dedupe_key` VARCHAR(191) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `member_notifications_user_id_dedupe_key_key` (`user_id`, `dedupe_key`),
  KEY `idx_member_notifications_user_unread` (`user_id`, `is_read`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `subscriptions` (
  `id` CHAR(36) NOT NULL,
  `user_id` CHAR(36) NOT NULL,
  `provider` VARCHAR(32) NOT NULL,
  `provider_subscription_id` VARCHAR(255) NULL,
  `status` VARCHAR(32) NOT NULL,
  `tier_months` INT NOT NULL,
  `current_period_start` DATETIME(3) NULL,
  `current_period_end` DATETIME(3) NULL,
  `is_sandbox` TINYINT(1) NOT NULL DEFAULT 0,
  `plan_id` VARCHAR(128) NULL,
  `billing_mode` VARCHAR(32) NOT NULL DEFAULT 'one_time',
  `periodicity` VARCHAR(32) NULL,
  `eupago_subscription_id` VARCHAR(255) NULL,
  `eupago_reference_subs` VARCHAR(255) NULL,
  `cancel_at_period_end` TINYINT(1) NOT NULL DEFAULT 0,
  `canceled_at` DATETIME(3) NULL,
  `next_billing_at` DATETIME(3) NULL,
  `last_payment_at` DATETIME(3) NULL,
  `last_payment_amount` DECIMAL(12,2) NULL,
  `last_payment_currency` VARCHAR(16) NULL DEFAULT 'EUR',
  `failed_payment_count` INT NOT NULL DEFAULT 0,
  `last_failure_reason` TEXT NULL,
  `last_renewal_notified_at` DATETIME(3) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `subscriptions_user_id_key` (`user_id`),
  KEY `idx_subscriptions_renewal_sweep` (`provider`, `status`, `billing_mode`, `next_billing_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `billing_coupons` (
  `id` CHAR(36) NOT NULL,
  `code` VARCHAR(64) NOT NULL,
  `discount_percent` INT NOT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 0,
  `is_test_only` TINYINT(1) NOT NULL DEFAULT 1,
  `max_total_uses` INT NULL,
  `current_uses` INT NOT NULL DEFAULT 0,
  `single_use_per_user` TINYINT(1) NOT NULL DEFAULT 1,
  `allowed_emails` JSON NULL,
  `recurring_first_payment_only` TINYINT(1) NOT NULL DEFAULT 1,
  `disable_after_verified_payment` TINYINT(1) NOT NULL DEFAULT 1,
  `expires_at` DATETIME(3) NULL,
  `created_by` CHAR(36) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `billing_coupons_code_key` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `eupago_purchases` (
  `id` CHAR(36) NOT NULL,
  `user_id` CHAR(36) NOT NULL,
  `plan_id` VARCHAR(128) NOT NULL,
  `tier_months` INT NOT NULL,
  `amount` DECIMAL(12,2) NOT NULL,
  `currency` VARCHAR(16) NOT NULL,
  `payment_method` VARCHAR(32) NOT NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'pending',
  `provider_reference` VARCHAR(255) NULL,
  `provider_transaction_id` VARCHAR(255) NULL,
  `entity` VARCHAR(64) NULL,
  `paid_trid` VARCHAR(191) NULL,
  `expires_at` DATETIME(3) NULL,
  `paid_at` DATETIME(3) NULL,
  `purchase_type` VARCHAR(32) NOT NULL DEFAULT 'one_time',
  `billing_mode` VARCHAR(32) NOT NULL DEFAULT 'one_time',
  `eupago_subscription_id` VARCHAR(255) NULL,
  `eupago_reference_subs` VARCHAR(255) NULL,
  `idempotency_key` VARCHAR(191) NULL,
  `payment_instructions_json` JSON NULL,
  `verified_via` VARCHAR(64) NULL,
  `failure_reason` TEXT NULL,
  `last_reconciled_at` DATETIME(3) NULL,
  `last_reconciliation_payload` JSON NULL,
  `coupon_id` CHAR(36) NULL,
  `coupon_code` VARCHAR(64) NULL,
  `original_amount` DECIMAL(12,2) NULL,
  `discount_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `original_cents` INT NULL,
  `discount_cents` INT NOT NULL DEFAULT 0,
  `final_cents` INT NULL,
  `is_test_transaction` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `eupago_purchases_idempotency_key_key` (`idempotency_key`),
  UNIQUE KEY `eupago_purchases_paid_trid_key` (`paid_trid`),
  KEY `eupago_purchases_user_idx` (`user_id`, `created_at`),
  KEY `eupago_purchases_status_idx` (`status`, `created_at`),
  KEY `eupago_purchases_reference_idx` (`provider_reference`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `coupon_redemptions` (
  `id` CHAR(36) NOT NULL,
  `coupon_id` CHAR(36) NOT NULL,
  `user_id` CHAR(36) NOT NULL,
  `purchase_id` CHAR(36) NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'reserved',
  `original_cents` INT NOT NULL,
  `discount_cents` INT NOT NULL,
  `final_cents` INT NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `redeemed_at` DATETIME(3) NULL,
  PRIMARY KEY (`id`),
  KEY `coupon_redemptions_purchase_idx` (`purchase_id`),
  KEY `coupon_redemptions_user_idx` (`coupon_id`, `user_id`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `subscription_history` (
  `id` CHAR(36) NOT NULL,
  `user_id` CHAR(36) NOT NULL,
  `subscription_id` CHAR(36) NULL,
  `purchase_id` CHAR(36) NULL,
  `provider` VARCHAR(32) NOT NULL DEFAULT 'eupago',
  `event_type` VARCHAR(32) NOT NULL,
  `plan_id` VARCHAR(128) NULL,
  `tier_months` INT NULL,
  `billing_mode` VARCHAR(32) NULL,
  `amount` DECIMAL(12,2) NULL,
  `currency` VARCHAR(16) NULL DEFAULT 'EUR',
  `notes` TEXT NULL,
  `metadata_json` JSON NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `subscription_history_user_idx` (`user_id`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `billing_events` (
  `id` CHAR(36) NOT NULL,
  `event_id` VARCHAR(191) NOT NULL,
  `provider` VARCHAR(32) NOT NULL,
  `event_type` VARCHAR(64) NOT NULL,
  `user_id` CHAR(36) NULL,
  `is_sandbox` TINYINT(1) NOT NULL DEFAULT 0,
  `processed_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `billing_events_event_id_key` (`event_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `sandbox_checkout_sessions` (
  `session_id` VARCHAR(128) NOT NULL,
  `user_id` CHAR(36) NOT NULL,
  `user_email` VARCHAR(255) NOT NULL,
  `plan_id` VARCHAR(128) NOT NULL,
  `tier_months` INT NOT NULL,
  `currency` VARCHAR(16) NOT NULL,
  `amount` DECIMAL(12,2) NOT NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'pending',
  `expires_at` DATETIME(3) NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `completed_at` DATETIME(3) NULL,
  PRIMARY KEY (`session_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `referral_invitations` (
  `id` CHAR(36) NOT NULL,
  `referrer_id` CHAR(36) NOT NULL,
  `invitee_email` VARCHAR(255) NOT NULL,
  `referral_code` VARCHAR(64) NOT NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'invitation_sent',
  `invitee_user_id` CHAR(36) NULL,
  `rejection_reason` TEXT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `referral_invitations_unique_key` (`referrer_id`, `invitee_email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `referral_reward_rules` (
  `id` CHAR(36) NOT NULL,
  `rule_key` VARCHAR(64) NOT NULL,
  `title` VARCHAR(255) NOT NULL,
  `reward_type` VARCHAR(64) NOT NULL,
  `reward_value` VARCHAR(255) NOT NULL,
  `is_test_mode` TINYINT(1) NOT NULL DEFAULT 1,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `referral_reward_rules_rule_key_key` (`rule_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `referral_rewards` (
  `id` CHAR(36) NOT NULL,
  `user_id` CHAR(36) NOT NULL,
  `invitation_id` CHAR(36) NULL,
  `reward_type` VARCHAR(64) NOT NULL,
  `reward_label` VARCHAR(255) NOT NULL,
  `is_test_reward` TINYINT(1) NOT NULL DEFAULT 1,
  `status` VARCHAR(32) NOT NULL DEFAULT 'pending',
  `granted_at` DATETIME(3) NULL,
  `redeemed_at` DATETIME(3) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `referral_rewards_invitation_id_key` (`invitation_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `audit_events` (
  `id` CHAR(36) NOT NULL,
  `user_id` CHAR(36) NULL,
  `actor_id` CHAR(36) NULL,
  `event_type` VARCHAR(128) NOT NULL,
  `entity_type` VARCHAR(64) NULL,
  `entity_id` VARCHAR(128) NULL,
  `metadata_json` JSON NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_audit_events_user` (`user_id`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `app_settings` (
  `setting_key` VARCHAR(128) NOT NULL,
  `value_json` JSON NOT NULL,
  `description` TEXT NULL,
  `updated_by` CHAR(36) NULL,
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`setting_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `admin_recipe_overrides` (
  `recipe_id` VARCHAR(128) NOT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `review_status` VARCHAR(32) NOT NULL DEFAULT 'approved',
  `admin_notes` TEXT NULL,
  `updated_by` CHAR(36) NULL,
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`recipe_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
