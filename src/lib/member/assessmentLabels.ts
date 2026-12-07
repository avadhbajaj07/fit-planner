import { AssessmentAnswers } from "@/lib/engine/types";

export interface AssessmentCategoryField {
  key: keyof AssessmentAnswers;
  label: string;
  format: (val: any, all?: AssessmentAnswers) => string;
}

export interface AssessmentCategoryGroup {
  id: string;
  title: string;
  description: string;
  fields: AssessmentCategoryField[];
}

function formatEnum(val: any): string {
  if (val === undefined || val === null || val === "") return "Not answered";
  if (Array.isArray(val)) {
    return val.length > 0 ? val.map((v) => String(v).replace(/_/g, " ")).join(", ") : "Not answered";
  }
  return String(val).replace(/_/g, " ");
}

export const ASSESSMENT_CATEGORIES: AssessmentCategoryGroup[] = [
  {
    id: "personal",
    title: "Personal Details",
    description: "Core biometrics and baseline profile",
    fields: [
      { key: "gender", label: "Gender", format: (v) => formatEnum(v) },
      { key: "age", label: "Age", format: (v) => (v ? `${v} years` : "Not answered") },
      { key: "ageBracket", label: "Age Bracket", format: (v) => formatEnum(v) },
      { key: "heightCm", label: "Height", format: (v) => (v ? `${v} cm` : "Not answered") },
      { key: "weightKg", label: "Starting Weight", format: (v) => (v ? `${v} kg` : "Not answered") }
    ]
  },
  {
    id: "goals",
    title: "Fitness Goals",
    description: "Primary training objective and gym experience",
    fields: [
      { key: "goal", label: "Primary Goal", format: (v) => formatEnum(v) },
      { key: "targetWeightKg", label: "Target Weight", format: (v) => (v ? `${v} kg` : "Not answered") },
      { key: "fitnessLevel", label: "Training Experience", format: (v) => formatEnum(v) }
    ]
  },
  {
    id: "workout",
    title: "Gym Program Preferences",
    description: "Commercial gym schedule and Ruben Garradas split",
    fields: [
      { key: "daysPerWeek", label: "Training Days / Week", format: (v) => (v ? `${v} days / week` : "Not answered") },
      { key: "preferredProgramCode", label: "Preferred Split", format: (v) => (v ? String(v).replace(/_/g, " ") : "Auto-selected by Team Garradas rules") }
    ]
  },
  {
    id: "lifestyle",
    title: "Activity & Physical Limitations",
    description: "Mifflin-St Jeor daily activity multiplier and joint safety",
    fields: [
      { key: "dailyActivity", label: "Daily Activity Level", format: (v) => formatEnum(v) },
      { key: "restrictions", label: "Physical Limitations / Injuries", format: (v) => formatEnum(v) },
      { key: "restrictionNotes", label: "Injury Notes", format: (v) => (v ? String(v) : "None reported") }
    ]
  },
  {
    id: "food",
    title: "Food Preferences",
    description: "Dietary baseline and meal structure",
    fields: [
      { key: "dietType", label: "Diet Pattern", format: (v) => formatEnum(v) },
      { key: "foodIntolerances", label: "Allergies & Intolerances", format: (v) => formatEnum(v) },
      { key: "dislikedFoodsText", label: "Disliked Foods", format: (v) => (v ? String(v) : "None specified") },
      { key: "mealsPerDay", label: "Preferred Meals / Day", format: (v) => formatEnum(v) }
    ]
  }
];

export interface AssessmentChangeImpact {
  changedFields: string[];
  affectsWorkoutPlan: boolean;
  requiresProfessionalReview: boolean;
  safetyFlags: string[];
  summary: string;
}

export function analyzeAssessmentChangeImpact(
  prev: AssessmentAnswers,
  next: AssessmentAnswers
): AssessmentChangeImpact {
  const changedFields: string[] = [];
  const safetyFlags: string[] = [];

  const compareKeys: (keyof AssessmentAnswers)[] = [
    "gender",
    "age",
    "goal",
    "fitnessLevel",
    "heightCm",
    "weightKg",
    "targetWeightKg",
    "location",
    "equipment",
    "daysPerWeek",
    "durationMinutes",
    "dailyActivity",
    "sleepHours",
    "restrictions",
    "restrictionNotes",
    "dietType",
    "muscleFocus",
    "fitnessChallenge",
    "foodIntolerances",
    "dislikedFoodsText",
    "mealsPerDay"
  ];

  for (const k of compareKeys) {
    if (JSON.stringify(prev[k] ?? null) !== JSON.stringify(next[k] ?? null)) {
      changedFields.push(String(k));
    }
  }

  const prevRestrictions = (prev.restrictions || ["none"]).filter((r) => r !== "none");
  const nextRestrictions = (next.restrictions || ["none"]).filter((r) => r !== "none");
  const addedInjury = nextRestrictions.some((r) => !prevRestrictions.includes(r));
  const changedInjuryNotes = (prev.restrictionNotes || "") !== (next.restrictionNotes || "");

  if (addedInjury || (changedInjuryNotes && nextRestrictions.length > 0)) {
    safetyFlags.push(...nextRestrictions.map((r) => `injury_${r}`));
  }

  const workoutTriggerKeys = ["goal", "fitnessLevel", "location", "equipment", "daysPerWeek", "durationMinutes", "restrictions", "muscleFocus"];
  const affectsWorkoutPlan = changedFields.some((f) => workoutTriggerKeys.includes(f));
  const requiresProfessionalReview = safetyFlags.length > 0;

  const summary =
    changedFields.length === 0
      ? "No preferences changed."
      : requiresProfessionalReview
      ? `Updated ${changedFields.join(", ")}. New physical restriction reported — requires coach safety review before unlocking affected movements.`
      : affectsWorkoutPlan
      ? `Updated ${changedFields.join(", ")}. Eligible workout plan structure will regenerate cleanly while preserving completed workout logs.`
      : `Updated ${changedFields.join(", ")}.`;

  return {
    changedFields,
    affectsWorkoutPlan,
    requiresProfessionalReview,
    safetyFlags,
    summary
  };
}
