export interface TableSchemaMeta {
  primaryKey: string;
  autoUuidPk?: boolean;
  defaultConflict?: string;
  jsonCols: ReadonlySet<string>;
  boolCols: ReadonlySet<string>;
  dateCols: ReadonlySet<string>;
}

const s = (...items: string[]) => new Set(items);

export const TABLE_META: Record<string, TableSchemaMeta> = {
  profiles: {
    primaryKey: "id",
    autoUuidPk: true,
    defaultConflict: "id",
    jsonCols: s("notification_preferences", "auth_providers"),
    boolCols: s("is_demo_account", "email_verified"),
    dateCols: s("onboarding_dismissed_at", "created_at", "updated_at")
  },
  auth_tokens: {
    primaryKey: "id",
    autoUuidPk: true,
    jsonCols: s(),
    boolCols: s(),
    dateCols: s("expires_at", "used_at", "created_at")
  },
  member_assessments: {
    primaryKey: "id",
    autoUuidPk: true,
    defaultConflict: "user_id",
    jsonCols: s("equipment", "restrictions", "muscle_focus", "raw_answers_json"),
    boolCols: s("is_completed"),
    dateCols: s("created_at", "updated_at")
  },
  member_assessment_versions: {
    primaryKey: "id",
    autoUuidPk: true,
    jsonCols: s("answers_json"),
    boolCols: s("affects_eligibility", "requires_professional_review"),
    dateCols: s("created_at")
  },
  exercises: {
    primaryKey: "id",
    jsonCols: s("primary_muscles", "secondary_muscles", "equipment_needed", "instructions", "tips", "contraindications"),
    boolCols: s("is_bodyweight", "is_unilateral", "is_low_impact"),
    dateCols: s("created_at", "updated_at")
  },
  workout_templates: {
    primaryKey: "id",
    jsonCols: s(
      "goals",
      "fitness_levels",
      "required_equipment",
      "days_per_week",
      "safe_for_restrictions",
      "warmup_routine",
      "recovery_rules",
      "sessions_json"
    ),
    boolCols: s(),
    dateCols: s("approved_at", "created_at", "updated_at")
  },
  member_workout_plans: {
    primaryKey: "id",
    jsonCols: s("rationale", "weekly_sessions_json"),
    boolCols: s("is_restricted_mode", "is_active"),
    dateCols: s("completed_at", "created_at", "updated_at")
  },
  workout_program_weeks: {
    primaryKey: "id",
    autoUuidPk: true,
    defaultConflict: "user_id,plan_id,week_number",
    jsonCols: s("sessions_json", "monthly_review_json"),
    boolCols: s(),
    dateCols: s("unlocked_at", "completed_at", "created_at", "updated_at")
  },
  workout_session_states: {
    primaryKey: "id",
    autoUuidPk: true,
    defaultConflict: "user_id,plan_id,week_number,session_id",
    jsonCols: s(),
    boolCols: s(),
    dateCols: s("started_at", "completed_at", "updated_at")
  },
  workout_logs: {
    primaryKey: "id",
    autoUuidPk: true,
    jsonCols: s("exercise_logs_json"),
    boolCols: s(),
    dateCols: s("completed_at")
  },
  plan_review_requests: {
    primaryKey: "id",
    autoUuidPk: true,
    jsonCols: s("safety_flags"),
    boolCols: s(),
    dateCols: s("created_at", "reviewed_at")
  },
  member_nutrition_plans: {
    primaryKey: "id",
    autoUuidPk: true,
    jsonCols: s(),
    boolCols: s(),
    dateCols: s("created_at", "updated_at")
  },
  member_nutrition_preferences: {
    primaryKey: "id",
    autoUuidPk: true,
    defaultConflict: "user_id",
    jsonCols: s(
      "allergens",
      "intolerances",
      "disliked_foods",
      "liked_foods",
      "preferred_ingredients",
      "excluded_ingredients",
      "cuisine_preferences",
      "food_swaps_json",
      "supplement_profile_json"
    ),
    boolCols: s("training_day_split"),
    dateCols: s("updated_at")
  },
  calorie_plan_history: {
    primaryKey: "id",
    autoUuidPk: true,
    jsonCols: s("meal_plan_json"),
    boolCols: s(),
    dateCols: s("created_at")
  },
  diet_adherence_logs: {
    primaryKey: "id",
    autoUuidPk: true,
    defaultConflict: "user_id,logged_date",
    jsonCols: s(),
    boolCols: s(),
    dateCols: s("created_at", "updated_at")
  },
  body_measurements: {
    primaryKey: "id",
    autoUuidPk: true,
    jsonCols: s(),
    boolCols: s(),
    dateCols: s("recorded_at", "created_at")
  },
  progress_photos: {
    primaryKey: "id",
    autoUuidPk: true,
    jsonCols: s(),
    boolCols: s(),
    dateCols: s("created_at")
  },
  consent_records: {
    primaryKey: "id",
    autoUuidPk: true,
    jsonCols: s(),
    boolCols: s("medical_disclaimer_accepted", "sensitive_health_data_accepted"),
    dateCols: s("created_at", "revoked_at")
  },
  member_notifications: {
    primaryKey: "id",
    autoUuidPk: true,
    defaultConflict: "user_id,dedupe_key",
    jsonCols: s(),
    boolCols: s("is_read"),
    dateCols: s("created_at")
  },
  subscriptions: {
    primaryKey: "id",
    autoUuidPk: true,
    defaultConflict: "user_id",
    jsonCols: s(),
    boolCols: s("is_sandbox", "cancel_at_period_end"),
    dateCols: s(
      "current_period_start",
      "current_period_end",
      "canceled_at",
      "next_billing_at",
      "last_payment_at",
      "last_renewal_notified_at",
      "created_at",
      "updated_at"
    )
  },
  billing_coupons: {
    primaryKey: "id",
    autoUuidPk: true,
    defaultConflict: "code",
    jsonCols: s("allowed_emails"),
    boolCols: s(
      "is_active",
      "is_test_only",
      "single_use_per_user",
      "recurring_first_payment_only",
      "disable_after_verified_payment"
    ),
    dateCols: s("expires_at", "created_at", "updated_at")
  },
  eupago_purchases: {
    primaryKey: "id",
    autoUuidPk: true,
    jsonCols: s("payment_instructions_json", "last_reconciliation_payload"),
    boolCols: s("is_test_transaction"),
    dateCols: s("expires_at", "paid_at", "last_reconciled_at", "created_at", "updated_at")
  },
  coupon_redemptions: {
    primaryKey: "id",
    autoUuidPk: true,
    jsonCols: s(),
    boolCols: s(),
    dateCols: s("created_at", "redeemed_at")
  },
  subscription_history: {
    primaryKey: "id",
    autoUuidPk: true,
    jsonCols: s("metadata_json"),
    boolCols: s(),
    dateCols: s("created_at")
  },
  billing_events: {
    primaryKey: "id",
    autoUuidPk: true,
    defaultConflict: "event_id",
    jsonCols: s(),
    boolCols: s("is_sandbox"),
    dateCols: s("processed_at")
  },
  sandbox_checkout_sessions: {
    primaryKey: "session_id",
    defaultConflict: "session_id",
    jsonCols: s(),
    boolCols: s(),
    dateCols: s("expires_at", "created_at", "completed_at")
  },
  referral_invitations: {
    primaryKey: "id",
    autoUuidPk: true,
    defaultConflict: "referrer_id,invitee_email",
    jsonCols: s(),
    boolCols: s(),
    dateCols: s("created_at", "updated_at")
  },
  referral_reward_rules: {
    primaryKey: "id",
    autoUuidPk: true,
    defaultConflict: "rule_key",
    jsonCols: s(),
    boolCols: s("is_test_mode", "is_active"),
    dateCols: s("updated_at")
  },
  referral_rewards: {
    primaryKey: "id",
    autoUuidPk: true,
    jsonCols: s(),
    boolCols: s("is_test_reward"),
    dateCols: s("granted_at", "redeemed_at", "created_at")
  },
  audit_events: {
    primaryKey: "id",
    autoUuidPk: true,
    jsonCols: s("metadata_json"),
    boolCols: s(),
    dateCols: s("created_at")
  },
  app_settings: {
    primaryKey: "setting_key",
    defaultConflict: "setting_key",
    jsonCols: s("value_json"),
    boolCols: s(),
    dateCols: s("updated_at")
  },
  admin_recipe_overrides: {
    primaryKey: "recipe_id",
    defaultConflict: "recipe_id",
    jsonCols: s(),
    boolCols: s("is_active"),
    dateCols: s("updated_at")
  }
};

export function assertValidIdentifier(name: string): string {
  if (!/^[a-z_][a-z0-9_]*$/i.test(name)) {
    throw new Error(`Invalid SQL identifier: ${name}`);
  }
  return name;
}

export function getTableMeta(table: string): TableSchemaMeta {
  assertValidIdentifier(table);
  const meta = TABLE_META[table];
  if (!meta) {
    throw new Error(`Unknown table: ${table}`);
  }
  return meta;
}
