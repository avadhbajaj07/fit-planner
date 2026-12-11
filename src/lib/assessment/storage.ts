import { AssessmentAnswers } from "../engine/types";
import { normalizeMethodologyGoal } from "../nutrition/mifflinStJeor";
import { dbClient } from "../db/browserClient";

const STORAGE_KEY = "fit_planner_assessment_state";

const DEFAULT_ANSWERS: AssessmentAnswers = {
  gender: "male",
  age: 28,
  ageBracket: "18_29",
  goal: "build_muscle",
  fitnessLevel: "beginner",
  heightCm: 178,
  weightKg: 78,
  targetWeightKg: 82,
  location: "gym",
  equipment: ["fully_equipped_gym"],
  daysPerWeek: 3,
  durationMinutes: 60,
  dailyActivity: "moderately_active",
  sleepHours: "7_to_8",
  restrictions: ["none"],
  dietType: "flexible",
  muscleFocus: [],
  foodIntolerances: ["none"],
  hasDislikedFoods: false,
  dislikedFoodsText: "",
  mealsPerDay: "3",
  healthConsentGiven: false
};

export function normalizeStoredAnswers(answers: AssessmentAnswers): AssessmentAnswers {
  return {
    ...DEFAULT_ANSWERS,
    ...answers,
    goal: normalizeMethodologyGoal(answers.goal),
    location: "gym",
    equipment: ["fully_equipped_gym"],
    muscleFocus: []
  };
}

export function loadSavedAssessmentProgress(): AssessmentAnswers | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? normalizeStoredAnswers(parsed as AssessmentAnswers)
      : null;
  } catch (e) {
    console.error("Failed to load assessment progress", e);
    return null;
  }
}

export function loadAssessmentProgress(): AssessmentAnswers {
  return { ...DEFAULT_ANSWERS, ...loadSavedAssessmentProgress() };
}

export function hasCompletedLocalAssessment(): boolean {
  return typeof window !== "undefined" && localStorage.getItem(STORAGE_KEY + "_completed") === "true";
}

export function completeAssessmentProgress(answers = loadAssessmentProgress()): void {
  saveAssessmentProgress(answers, true);
}

export function saveAssessmentProgress(answers: AssessmentAnswers, completed = true): void {
  if (typeof window === "undefined") return;
  try {
    const normalized = normalizeStoredAnswers(answers);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));

    localStorage.setItem(STORAGE_KEY + "_completed", String(completed));
    if (!completed) return;

    // Only completed answers are synchronized cleanly when authenticated.
    try {
      const rawUser = localStorage.getItem("fit_planner_active_user");
      const parsedUser = rawUser ? JSON.parse(rawUser) : null;
      if (parsedUser?.id) {
        void syncAssessmentToDb(normalized, String(parsedUser.id));
      }
    } catch {}
  } catch (e) {
    console.error("Failed to save assessment progress", e);
  }
}

export async function syncAssessmentToDb(answers: AssessmentAnswers, userId: string): Promise<void> {
  if (!userId) return;
  const normalized = normalizeStoredAnswers(answers);
  try {
    const { error } = await dbClient.from("member_assessments").upsert(
      {
        user_id: userId,
        version: "3.0-team-garradas",
        is_completed: true,
        gender: normalized.gender || "male",
        age: normalized.age || 28,
        age_bracket: normalized.ageBracket || "18_29",
        goal: normalized.goal,
        fitness_level: normalized.fitnessLevel || "beginner",
        height_cm: normalized.heightCm,
        weight_kg: normalized.weightKg,
        target_weight_kg: normalized.targetWeightKg,
        location: "gym",
        equipment: ["fully_equipped_gym"],
        days_per_week: Math.min(5, Math.max(2, normalized.daysPerWeek || 3)),
        duration_minutes: normalized.durationMinutes || 60,
        restrictions: normalized.restrictions || ["none"],
        diet_type: normalized.dietType || "flexible",
        muscle_focus: [],
        raw_answers_json: normalized,
        updated_at: new Date().toISOString()
      },
      { onConflict: "user_id" }
    );
    if (error) throw error;
  } catch (err) {
    console.warn("Assessment sync failed", err);
    throw err;
  }
}

export function clearAssessmentProgress(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(STORAGE_KEY + "_completed");
  } catch (e) {
    console.error("Failed to clear assessment progress", e);
  }
}
