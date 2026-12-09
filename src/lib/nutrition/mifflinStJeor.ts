import type { DailyActivity, Gender, Goal } from "@/lib/engine/types";

export type ActivityFactorValue = 1.2 | 1.375 | 1.55 | 1.725 | 1.9;

export interface ActivityLevelOption {
  id: DailyActivity;
  factor: ActivityFactorValue;
  label: string;
  description: string;
}

export const ACTIVITY_LEVEL_OPTIONS: ActivityLevelOption[] = [
  {
    id: "mostly_sitting",
    factor: 1.2,
    label: "Sedentary (1.2)",
    description: "Desk job with little or no structured daily movement"
  },
  {
    id: "lightly_active",
    factor: 1.375,
    label: "Lightly Active (1.375)",
    description: "Light exercise or sports 1–3 days per week"
  },
  {
    id: "moderately_active",
    factor: 1.55,
    label: "Moderately Active (1.55)",
    description: "Moderate gym training or activity 3–5 days per week"
  },
  {
    id: "very_active",
    factor: 1.725,
    label: "Very Active (1.725)",
    description: "Hard resistance & conditioning sessions 6–7 days per week"
  },
  {
    id: "extremely_active",
    factor: 1.9,
    label: "Extremely Active (1.9)",
    description: "Very physically demanding job, athletic camp, or 2x daily training"
  }
];

export function activityFactorFromLevel(
  level?: DailyActivity | number | null
): ActivityFactorValue {
  if (typeof level === "number") {
    const valid: ActivityFactorValue[] = [1.2, 1.375, 1.55, 1.725, 1.9];
    const match = valid.find((v) => Math.abs(v - level) < 0.001);
    if (match) return match;
  }
  const found = ACTIVITY_LEVEL_OPTIONS.find((o) => o.id === level);
  return found ? found.factor : 1.55;
}

export function normalizeMethodologyGoal(goal?: string | null): "lose_weight" | "maintain" | "build_muscle" {
  if (goal === "lose_weight") return "lose_weight";
  if (goal === "build_muscle" || goal === "gain_weight") return "build_muscle";
  return "maintain";
}

export interface MifflinStJeorInput {
  gender?: Gender;
  age: number;
  heightCm: number;
  weightKg: number;
  activityLevel?: DailyActivity | ActivityFactorValue;
  goal?: Goal | "lose_weight" | "maintain" | "build_muscle";
  /** Optional target weight used when BMI >= 30 to avoid oversized protein calculation */
  targetWeightKg?: number;
  /** Optional ±150–300 kcal progressive coaching offset stacked onto target */
  manualCalorieOffsetKcal?: number;
}

export interface MifflinStJeorResult {
  bmr: number;
  activityFactor: ActivityFactorValue;
  tdee: number;
  bmi: number;
  macroReferenceWeightKg: number;
  isObesityMacroAdjusted: boolean;
  goal: "lose_weight" | "maintain" | "build_muscle";
  goalCalorieDelta: -300 | 0 | 300;
  targetCalories: number;
  proteinG: number;
  proteinKcal: number;
  fatG: number;
  fatKcal: number;
  carbsG: number;
  carbsKcal: number;
  safetyFlags: string[];
  requiresProfessionalReview: boolean;
}

/**
 * Computes exact Mifflin-St Jeor BMR, TDEE, and Team Garradas macronutrient targets:
 * - BMR (Men) = 10*W + 6.25*H - 5*A + 5
 * - BMR (Women) = 10*W + 6.25*H - 5*A - 161
 * - TDEE = BMR * activityFactor (1.2 | 1.375 | 1.55 | 1.725 | 1.9)
 * - Weight loss = TDEE - 300 | Maintenance = TDEE | Muscle gain = TDEE + 300
 * - Protein = 2.0 g/kg (4 kcal/g)
 * - Fat = 0.8 g/kg (9 kcal/g)
 * - Carbs = remaining calories / 4 (4 kcal/g)
 */
export function calculateMifflinStJeorNutrition(input: MifflinStJeorInput): MifflinStJeorResult {
  const age = Math.max(18, Math.min(100, Number(input.age) || 28));
  const heightCm = Math.max(100, Math.min(250, Number(input.heightCm) || 175));
  const weightKg = Math.max(30, Math.min(300, Number(input.weightKg) || 75));
  const activityFactor = activityFactorFromLevel(input.activityLevel);
  const goal = normalizeMethodologyGoal(input.goal);

  const genderOffset =
    input.gender === "female" ? -161 : input.gender === "prefer_not_to_say" ? -78 : 5;

  const rawBmr = 10 * weightKg + 6.25 * heightCm - 5 * age + genderOffset;
  const bmr = Math.round(rawBmr);
  const tdee = Math.round(rawBmr * activityFactor);

  const goalCalorieDelta: -300 | 0 | 300 =
    goal === "lose_weight" ? -300 : goal === "build_muscle" ? 300 : 0;

  const extraOffset = Number.isFinite(input.manualCalorieOffsetKcal)
    ? Math.trunc(input.manualCalorieOffsetKcal!)
    : 0;

  const targetCalories = Math.max(900, tdee + goalCalorieDelta + extraOffset);

  const heightM = heightCm / 100;
  const bmi = Number((weightKg / (heightM * heightM)).toFixed(1));
  const isObesityMacroAdjusted = bmi >= 30;
  const idealUpperWeightKg = 24.9 * heightM * heightM;
  const adjustedObesityRefKg =
    input.targetWeightKg && input.targetWeightKg >= 40 && input.targetWeightKg < weightKg
      ? Math.max(idealUpperWeightKg, input.targetWeightKg)
      : idealUpperWeightKg + 0.25 * (weightKg - idealUpperWeightKg);

  const macroReferenceWeightKg = isObesityMacroAdjusted
    ? Number(adjustedObesityRefKg.toFixed(1))
    : weightKg;

  const proteinG = Math.round(macroReferenceWeightKg * 2.0);
  const fatFloorG = Math.max(40, Math.round(macroReferenceWeightKg * 0.6));
  const fatG = Math.max(fatFloorG, Math.round(macroReferenceWeightKg * 0.8));
  const proteinKcal = proteinG * 4;
  const fatKcal = fatG * 9;
  const remainingCarbKcal = targetCalories - proteinKcal - fatKcal;
  const carbsG = Math.max(0, Math.round(remainingCarbKcal / 4));
  const carbsKcal = carbsG * 4;

  const safetyFlags: string[] = [];
  const calorieFloor = input.gender === "female" ? 1200 : 1400;
  if (targetCalories < calorieFloor) {
    safetyFlags.push("below_minimum_calorie_floor");
  }
  if (remainingCarbKcal < 0) {
    safetyFlags.push("carbs_compressed_below_zero");
  }
  if (isObesityMacroAdjusted) {
    safetyFlags.push("obesity_adjusted_macro_reference");
  }
  if (input.gender === "prefer_not_to_say") {
    safetyFlags.push("midpoint_bmr_gender_offset_used");
  }

  return {
    bmr,
    activityFactor,
    tdee,
    bmi,
    macroReferenceWeightKg,
    isObesityMacroAdjusted,
    goal,
    goalCalorieDelta,
    targetCalories,
    proteinG,
    proteinKcal,
    fatG,
    fatKcal,
    carbsG,
    carbsKcal,
    safetyFlags,
    requiresProfessionalReview:
      safetyFlags.includes("below_minimum_calorie_floor") ||
      safetyFlags.includes("carbs_compressed_below_zero")
  };
}

export interface WeightLogEntry {
  date: string;
  weightKg: number;
}

export interface DietAdjustmentEvaluationInput {
  goal: Goal | "lose_weight" | "maintain" | "build_muscle";
  weightHistory: WeightLogEntry[];
  dietAdherencePct: number;
  workoutAdherencePct: number;
  currentTargetCalories: number;
  currentCarbsG: number;
  lastAdjustmentDate?: string | null;
  gender?: Gender;
  /** True when user reports marked strength drop, poor recovery, or excessive fatigue */
  fatigueOrStrengthDrop?: boolean;
}

export interface DietAdjustmentRecommendation {
  status: "on_track" | "hold" | "adjust_recommended" | "review_required";
  recommendedDeltaKcal: -300 | 0 | 300;
  recommendedCarbDeltaG: number;
  proposedCalories: number;
  proposedCarbsG: number;
  autoApplyAllowed: false;
  reasons: string[];
  summary: string;
}

/**
 * Evaluates whether a structured ±300 kcal carbohydrate-focused diet adjustment is justified.
 * Never auto-applies changes after every weight update: enforces 14-day windows, adherence checks,
 * and flags uncertain or rapid fluctuations for professional review.
 */
export function evaluateDietAdjustment(
  input: DietAdjustmentEvaluationInput
): DietAdjustmentRecommendation {
  const goal = normalizeMethodologyGoal(input.goal);
  const sorted = [...(input.weightHistory || [])]
    .filter((w) => Number.isFinite(w.weightKg) && w.weightKg > 0 && w.date)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  const holdBase = (reason: string, status: "hold" | "on_track" = "hold"): DietAdjustmentRecommendation => ({
    status,
    recommendedDeltaKcal: 0,
    recommendedCarbDeltaG: 0,
    proposedCalories: input.currentTargetCalories,
    proposedCarbsG: input.currentCarbsG,
    autoApplyAllowed: false,
    reasons: [reason],
    summary: reason
  });

  if (sorted.length < 2) {
    return holdBase(
      "Log at least two bodyweight weigh-ins across 14 days before evaluating any calorie adjustment."
    );
  }

  const first = sorted[0];
  const latest = sorted[sorted.length - 1];
  const spanDays = Math.max(
    1,
    (new Date(latest.date).getTime() - new Date(first.date).getTime()) / (1000 * 60 * 60 * 24)
  );

  if (spanDays < 14) {
    return holdBase(
      `Only ${Math.round(spanDays)} day(s) recorded between weigh-ins. Wait at least 14 days before adjusting ±300 kcal.`
    );
  }

  if (input.lastAdjustmentDate) {
    const daysSinceAdj =
      (Date.now() - new Date(input.lastAdjustmentDate).getTime()) / (1000 * 60 * 60 * 24);
    if (daysSinceAdj < 14) {
      return holdBase(
        `Calorie target was updated ${Math.round(daysSinceAdj)} day(s) ago. Allow a full 14-day stabilization window before any further change.`
      );
    }
  }

  if (input.dietAdherencePct < 75 || input.workoutAdherencePct < 60) {
    return holdBase(
      `Adherence is currently ${input.dietAdherencePct}% diet / ${input.workoutAdherencePct}% training. Stabilize consistency (>=75% diet, >=60% workouts) rather than changing calories prematurely.`
    );
  }

  const totalDeltaKg = Number((latest.weightKg - first.weightKg).toFixed(2));
  const recentDeltaKg =
    sorted.length >= 3
      ? Number((latest.weightKg - sorted[sorted.length - 2].weightKg).toFixed(2))
      : totalDeltaKg;
  const weeklyRateKg = totalDeltaKg / (spanDays / 7);

  if (Math.abs(weeklyRateKg) > 1.2 || Math.abs(recentDeltaKg) > 2.5) {
    return {
      status: "review_required",
      recommendedDeltaKcal: 0,
      recommendedCarbDeltaG: 0,
      proposedCalories: input.currentTargetCalories,
      proposedCarbsG: input.currentCarbsG,
      autoApplyAllowed: false,
      reasons: [
        `Weight shift (${weeklyRateKg.toFixed(2)} kg/week) exceeds normal physiological bounds.`
      ],
      summary:
        "Unusual rapid weight swing detected. Automatic calorie changes are blocked — submit for coach/professional review."
    };
  }

  const calorieFloor = input.gender === "female" ? 1200 : 1400;

  if (goal === "lose_weight") {
    if (totalDeltaKg >= -0.15) {
      const nextCal = input.currentTargetCalories - 300;
      const nextCarbs = input.currentCarbsG - 75;
      if (nextCal < calorieFloor || nextCarbs < 40) {
        return {
          status: "review_required",
          recommendedDeltaKcal: 0,
          recommendedCarbDeltaG: 0,
          proposedCalories: input.currentTargetCalories,
          proposedCarbsG: input.currentCarbsG,
          autoApplyAllowed: false,
          reasons: [
            "Weight loss plateau detected, but reducing another 300 kcal would breach safe minimum calories or carbohydrates."
          ],
          summary:
            "Plateau reached near minimum safe energy floor. Flagged for professional coach review (consider diet break or NEAT check instead of cutting further)."
        };
      }
      return {
        status: "adjust_recommended",
        recommendedDeltaKcal: -300,
        recommendedCarbDeltaG: -75,
        proposedCalories: nextCal,
        proposedCarbsG: nextCarbs,
        autoApplyAllowed: false,
        reasons: [
          `Weight trend plateaued (${totalDeltaKg >= 0 ? "+" : ""}${totalDeltaKg} kg over ${Math.round(spanDays)} days) despite ${input.dietAdherencePct}% adherence.`
        ],
        summary:
          "Weight loss has plateaued with strong adherence. Recommended adjustment: -300 kcal primarily by reducing carbohydrates by 75 g/day."
      };
    }

    if (weeklyRateKg < -0.9 || input.fatigueOrStrengthDrop) {
      return {
        status: "adjust_recommended",
        recommendedDeltaKcal: 300,
        recommendedCarbDeltaG: 75,
        proposedCalories: input.currentTargetCalories + 300,
        proposedCarbsG: input.currentCarbsG + 75,
        autoApplyAllowed: false,
        reasons: [
          input.fatigueOrStrengthDrop
            ? "Marked strength drop or poor recovery reported during calorie deficit."
            : `Rate of loss (${weeklyRateKg.toFixed(2)} kg/wk) is faster than optimal for lean mass retention.`
        ],
        summary:
          "Recommended adjustment: +150 to +300 kcal (+75 g carbs/day) to protect strength, recovery, and lean muscle tissue."
      };
    }

    return holdBase(
      `Weight loss is progressing steadily (${totalDeltaKg} kg over ${Math.round(spanDays)} days). Maintain current calories and macros.`,
      "on_track"
    );
  }

  if (goal === "build_muscle") {
    if (totalDeltaKg <= 0.1) {
      return {
        status: "adjust_recommended",
        recommendedDeltaKcal: 300,
        recommendedCarbDeltaG: 75,
        proposedCalories: input.currentTargetCalories + 300,
        proposedCarbsG: input.currentCarbsG + 75,
        autoApplyAllowed: false,
        reasons: [
          `Scale weight stalled (${totalDeltaKg} kg over ${Math.round(spanDays)} days) at ${input.dietAdherencePct}% adherence.`
        ],
        summary:
          "Muscle gain surplus stalled with good compliance. Recommended adjustment: +300 kcal primarily by adding 75 g/day of carbohydrates."
      };
    }

    if (weeklyRateKg > 0.65) {
      return {
        status: "adjust_recommended",
        recommendedDeltaKcal: -300,
        recommendedCarbDeltaG: -75,
        proposedCalories: Math.max(calorieFloor, input.currentTargetCalories - 300),
        proposedCarbsG: Math.max(50, input.currentCarbsG - 75),
        autoApplyAllowed: false,
        reasons: [
          `Rate of gain (${weeklyRateKg.toFixed(2)} kg/wk) exceeds lean hypertrophy target range.`
        ],
        summary:
          "Surplus is moving faster than optimal. Recommended adjustment: -300 kcal (-75 g carbs/day) to limit unwanted fat gain."
      };
    }

    return holdBase(
      `Lean muscle gain trend is on pace (+${totalDeltaKg} kg over ${Math.round(spanDays)} days). Keep current intake steady.`,
      "on_track"
    );
  }

  // Weight Maintenance
  if (totalDeltaKg <= -1.0) {
    return {
      status: "adjust_recommended",
      recommendedDeltaKcal: 300,
      recommendedCarbDeltaG: 75,
      proposedCalories: input.currentTargetCalories + 300,
      proposedCarbsG: input.currentCarbsG + 75,
      autoApplyAllowed: false,
      reasons: [`Unintended weight drop (${totalDeltaKg} kg over ${Math.round(spanDays)} days).`],
      summary:
        "Maintenance trend drifting downward. Recommended adjustment: +300 kcal (+75 g carbs/day) to stabilize bodyweight."
    };
  }
  if (totalDeltaKg >= 1.0) {
    return {
      status: "adjust_recommended",
      recommendedDeltaKcal: -300,
      recommendedCarbDeltaG: -75,
      proposedCalories: Math.max(calorieFloor, input.currentTargetCalories - 300),
      proposedCarbsG: Math.max(50, input.currentCarbsG - 75),
      autoApplyAllowed: false,
      reasons: [`Maintenance weight drifted upward (+${totalDeltaKg} kg over ${Math.round(spanDays)} days).`],
      summary:
        "Maintenance trend drifting upward. Recommended adjustment: -300 kcal (-75 g carbs/day) to stabilize bodyweight."
    };
  }

  return holdBase(
    `Weight is holding within maintenance tolerance (${totalDeltaKg >= 0 ? "+" : ""}${totalDeltaKg} kg). No calorie adjustment needed.`,
    "on_track"
  );
}
