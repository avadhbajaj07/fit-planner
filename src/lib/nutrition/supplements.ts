import type { DietType, TrainingTimeWindow } from "./types";

export type SupplementTier = "essential" | "optional" | "medical_evaluation";

export type DeficiencyFlag = "vitamin_d" | "iron" | "b12" | "magnesium";

export interface SupplementProfileInput {
  goal: "lose_weight" | "maintain" | "build_muscle";
  strengthTrainingDaysPerWeek: number;
  dietType: DietType;
  lactoseIntolerant: boolean;
  dietaryProteinTargetG: number;
  dietaryProteinFromFoodG: number;
  fattyFishMealsPerWeek: number;
  strugglesWithCalories: boolean;
  strugglesWithHungerOrFiber: boolean;
  trainingTime: TrainingTimeWindow;
  hoursBeforeSleep: number;
  coffeesPerDay: number;
  energyDrinksPerDay: number;
  existingPreWorkoutMg: number;
  hypertension: boolean;
  arrhythmiaOrHeartCondition: boolean;
  severeAnxietyOrInsomnia: boolean;
  kidneyOrLiverCondition: boolean;
  pregnantOrBreastfeeding: boolean;
  takesMedication: boolean;
  caffeineSensitive: boolean;
  confirmedDeficiencies: DeficiencyFlag[];
}

export interface SupplementMacroContribution {
  countedInDailyDiet: boolean;
  addedCalories: number;
  addedProteinG: number;
  addedCarbsG: number;
  addedFatG: number;
}

export interface SupplementRecommendation {
  id: string;
  name: string;
  tier: SupplementTier;
  dosage: string;
  timing: string;
  rationale: string;
  brandPartnerTag?: "Nutrition4U" | "Dirty Squads";
  cautionNote?: string;
  macroContribution?: SupplementMacroContribution;
}

export interface CaffeineSafetyReport {
  baselineDailyCaffeineMg: number;
  recommendedPreWorkoutMg: number;
  projectedTotalCaffeineMg: number;
  efsaMaxDailyMg: number;
  preWorkoutBlocked: boolean;
  blockReasons: string[];
}

export interface SupplementPlanResult {
  essentials: SupplementRecommendation[];
  optionals: SupplementRecommendation[];
  medicalEvaluation: SupplementRecommendation[];
  caffeineReport: CaffeineSafetyReport;
  totalAddedFromSupplements: {
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
  };
}

export function evaluateCaffeineSafety(input: SupplementProfileInput): CaffeineSafetyReport {
  const coffeeMg = Math.max(0, input.coffeesPerDay || 0) * 85;
  const energyMg = Math.max(0, input.energyDrinksPerDay || 0) * 160;
  const existingPreMg = Math.max(0, input.existingPreWorkoutMg || 0);
  const baselineDailyCaffeineMg = Math.round(coffeeMg + energyMg + existingPreMg);
  const efsaMaxDailyMg = 400;

  const blockReasons: string[] = [];
  if (input.hypertension) blockReasons.push("Uncontrolled hypertension flagged");
  if (input.arrhythmiaOrHeartCondition) blockReasons.push("Heart or arrhythmia condition flagged");
  if (input.severeAnxietyOrInsomnia) blockReasons.push("Severe anxiety or insomnia flagged");
  if (input.pregnantOrBreastfeeding) blockReasons.push("Pregnancy or breastfeeding restriction");
  if (input.caffeineSensitive) blockReasons.push("Known caffeine sensitivity");
  if (input.hoursBeforeSleep < 6 || input.trainingTime === "evening") {
    if (input.hoursBeforeSleep < 6) {
      blockReasons.push("Training within 6 hours of sleep (sleep disruption risk)");
    }
  }
  if (baselineDailyCaffeineMg >= 300) {
    blockReasons.push(
      `Baseline caffeine (${baselineDailyCaffeineMg} mg/day) already approaches the conservative 400 mg/day limit`
    );
  }

  const preWorkoutBlocked = blockReasons.length > 0;
  const recommendedPreWorkoutMg = preWorkoutBlocked
    ? 0
    : baselineDailyCaffeineMg <= 200
    ? 100
    : Math.max(0, Math.min(100, efsaMaxDailyMg - baselineDailyCaffeineMg));

  return {
    baselineDailyCaffeineMg,
    recommendedPreWorkoutMg,
    projectedTotalCaffeineMg: baselineDailyCaffeineMg + recommendedPreWorkoutMg,
    efsaMaxDailyMg,
    preWorkoutBlocked,
    blockReasons
  };
}

export function generateSupplementPlan(input: SupplementProfileInput): SupplementPlanResult {
  const essentials: SupplementRecommendation[] = [];
  const optionals: SupplementRecommendation[] = [];
  const medicalEvaluation: SupplementRecommendation[] = [];

  // 1. Creatine Monohydrate (Essential if resistance training, medical gate for renal/pregnancy)
  if (input.strengthTrainingDaysPerWeek >= 1) {
    if (input.kidneyOrLiverCondition || input.pregnantOrBreastfeeding) {
      medicalEvaluation.push({
        id: "sup_creatine_eval",
        name: "Creatine Monohydrate (Medical Review Required)",
        tier: "medical_evaluation",
        dosage: "Hold until physician clearance",
        timing: "Requires approval",
        rationale:
          "Because renal/liver history or pregnancy/breastfeeding was flagged, confirm supplementation directly with your doctor."
      });
    } else {
      essentials.push({
        id: "sup_creatine",
        name: "Creatine Monohydrate",
        tier: "essential",
        dosage: "3–5 g daily (5 g standard; no loading phase needed)",
        timing: "Any consistent time daily (e.g., post-workout or with a meal)",
        rationale:
          "Supports strength, high-intensity output, and muscle recovery during resistance training. Note: mild intramuscular water increase (0.5–1.5 kg) is hydration, not fat gain.",
        brandPartnerTag: "Nutrition4U"
      });
    }
  }

  // 2. Protein Powder — ONLY when food protein < daily target, sized to exact gap & macro-counted
  const proteinGapG = Math.max(0, Math.round(input.dietaryProteinTargetG - input.dietaryProteinFromFoodG));
  if (proteinGapG >= 10) {
    const isVeganOrDairyFree = input.dietType === "vegan" || input.lactoseIntolerant;
    const proteinType =
      input.dietType === "vegan"
        ? "Plant Protein Blend (Pea / Rice)"
        : input.lactoseIntolerant
        ? "Whey Protein Isolate (Low-Lactose)"
        : "Whey Protein Concentrate / Isolate";

    // Roughly ~80% pure protein by dry powder weight; clamp to 20-40 g serving window
    const powderGrams = Math.max(20, Math.min(40, Math.round(proteinGapG / 0.8)));
    const yieldedProteinG = Math.round(powderGrams * 0.8);
    const addedCarbsG = Math.round(powderGrams * 0.05);
    const addedFatG = Math.round(powderGrams * 0.04);
    const addedCalories = Math.round(yieldedProteinG * 4 + addedCarbsG * 4 + addedFatG * 9);

    essentials.push({
      id: "sup_protein_powder",
      name: proteinType,
      tier: "essential",
      dosage: `${powderGrams} g powder (~${yieldedProteinG} g protein)`,
      timing: "Post-workout or between meals to bridge your remaining protein gap",
      rationale: isVeganOrDairyFree
        ? `Your food intake is ~${proteinGapG} g below your daily protein goal; a lactose-free/vegan option completes it cleanly.`
        : `Suggested strictly to fill your remaining ~${proteinGapG} g daily protein shortfall—replace with whole food anytime.`,
      brandPartnerTag: "Dirty Squads",
      cautionNote:
        "Counted inside your daily calorie & protein budget (never stacked uncounted on top of food macros).",
      macroContribution: {
        countedInDailyDiet: true,
        addedCalories,
        addedProteinG: yieldedProteinG,
        addedCarbsG,
        addedFatG
      }
    });
  }

  // 3. Fat-loss Satiety / Fiber (Psyllium)
  if (input.goal === "lose_weight" && input.strugglesWithHungerOrFiber) {
    optionals.push({
      id: "sup_psyllium",
      name: "Psyllium Husk Fiber",
      tier: "optional",
      dosage: "Start with 3–5 g/day",
      timing: "15–20 min before a main meal with >=300 ml water",
      rationale:
        "Increases dietary fiber and satiety during a fat-loss calorie deficit without adding meaningful calories.",
      cautionNote: "Keep spaced >=2 hours away from oral medications to avoid reduced absorption.",
      brandPartnerTag: "Nutrition4U"
    });
  }

  // 4. Muscle-Gain Liquid Calories (Carb Powder / Mass Gainer) — only if food volume is insufficient
  if (input.goal === "build_muscle" && input.strugglesWithCalories) {
    const carbGrams = 40;
    const addedCalories = carbGrams * 4;
    optionals.push({
      id: "sup_cluster_dextrin",
      name: "Carb Powder (Cluster Dextrin / Maltodextrin)",
      tier: "optional",
      dosage: "30–60 g (40 g standard peri-workout)",
      timing: "Intra-workout or post-workout shake",
      rationale:
        "Easy-to-digest carbohydrate option strictly for athletes who struggle to hit surplus calories with solid meals alone.",
      brandPartnerTag: "Dirty Squads",
      cautionNote: "Counted directly inside your daily carbohydrate and calorie targets.",
      macroContribution: {
        countedInDailyDiet: true,
        addedCalories,
        addedProteinG: 0,
        addedCarbsG: carbGrams,
        addedFatG: 0
      }
    });
  }

  // 5. Omega-3 (EPA + DHA) if low fatty fish intake
  if (input.fattyFishMealsPerWeek < 2) {
    optionals.push({
      id: "sup_omega3",
      name: "Omega-3 Fish Oil (or Algae EPA+DHA)",
      tier: "optional",
      dosage: "Label dose targeting ~500–1,000 mg combined EPA + DHA",
      timing: "With a fat-containing meal",
      rationale:
        input.fattyFishMealsPerWeek === 0
          ? "Recommended optionally because you consume 0 fatty fish meals per week."
          : "Helps cover EPA+DHA needs when consuming fewer than 2 fatty fish meals per week.",
      brandPartnerTag: "Nutrition4U",
      cautionNote: input.takesMedication
        ? "Confirm with physician if taking blood thinners or prescription medications."
        : undefined
    });
  }

  // 6. Caffeine / Pre-Workout with EFSA + Sleep Window Controls
  const caffeineReport = evaluateCaffeineSafety(input);
  if (caffeineReport.recommendedPreWorkoutMg > 0) {
    optionals.push({
      id: "sup_caffeine",
      name: "Caffeine / Pre-Workout (Conservative Dose)",
      tier: "optional",
      dosage: `${caffeineReport.recommendedPreWorkoutMg} mg caffeine (100–200 mg max window)`,
      timing: "20–30 min pre-workout (keep >=6–8 hours before sleep)",
      rationale: `Optional performance boost. Combined with your baseline intake (${caffeineReport.baselineDailyCaffeineMg} mg/day), total stays at ${caffeineReport.projectedTotalCaffeineMg} mg/day (below EFSA 400 mg/day).`,
      brandPartnerTag: "Dirty Squads"
    });
  } else if (input.goal === "lose_weight" || input.goal === "build_muscle") {
    optionals.push({
      id: "sup_caffeine_blocked",
      name: "Stimulant Pre-Workout / Caffeine (Auto-Blocked)",
      tier: "optional",
      dosage: "0 mg recommended (Non-stimulant or coffee skipped)",
      timing: "Blocked by safety rules",
      rationale: `Stimulant pre-workout is disabled for your profile: ${caffeineReport.blockReasons.join(" · ")}.`,
      cautionNote: "Avoid fat burners and stimulants within 6–8 hours of bedtime or with cardiovascular/sleep risk factors."
    });
  }

  // 7. Tier 3: Medical / Lab Evaluation Required
  if (input.confirmedDeficiencies.includes("vitamin_d")) {
    medicalEvaluation.push({
      id: "sup_vit_d",
      name: "Vitamin D3",
      tier: "medical_evaluation",
      dosage: "Lab-guided individualized dose",
      timing: "With a fat-containing meal",
      rationale: "Confirmed Vitamin D deficiency or low sun exposure should be dosed based on blood serum 25(OH)D levels."
    });
  }
  if (input.confirmedDeficiencies.includes("iron")) {
    medicalEvaluation.push({
      id: "sup_iron",
      name: "Iron",
      tier: "medical_evaluation",
      dosage: "Physician-guided only",
      timing: "As prescribed",
      rationale: "Never self-supplement Iron without verified ferritin/serum iron bloodwork."
    });
  }
  if (input.confirmedDeficiencies.includes("b12")) {
    medicalEvaluation.push({
      id: "sup_b12",
      name: "Vitamin B12",
      tier: "medical_evaluation",
      dosage: "Individualized based on B12 lab test",
      timing: "Morning meal",
      rationale: "Flagged for lab review (especially relevant for vegan diets or low blood levels)."
    });
  }
  if (input.confirmedDeficiencies.includes("magnesium")) {
    medicalEvaluation.push({
      id: "sup_magnesium",
      name: "Magnesium (Glycinate / Citrate)",
      tier: "medical_evaluation",
      dosage: "Clinician-reviewed range",
      timing: "Evening or post-training",
      rationale: "Personalized based on dietary shortfall, sleep recovery, and kidney function."
    });
  }
  if (input.takesMedication) {
    medicalEvaluation.push({
      id: "sup_med_review",
      name: "Medication Interaction Check",
      tier: "medical_evaluation",
      dosage: "Pharmacist / Physician review",
      timing: "Before starting new supplements",
      rationale:
        "Active medication reported. Verify potential interactions before combining herbs, electrolytes, fiber, or stimulants."
    });
  }

  const all = [...essentials, ...optionals];
  const totalAddedFromSupplements = all.reduce(
    (acc, item) => {
      if (item.macroContribution?.countedInDailyDiet) {
        acc.calories += item.macroContribution.addedCalories;
        acc.proteinG += item.macroContribution.addedProteinG;
        acc.carbsG += item.macroContribution.addedCarbsG;
        acc.fatG += item.macroContribution.addedFatG;
      }
      return acc;
    },
    { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 }
  );

  return {
    essentials,
    optionals,
    medicalEvaluation,
    caffeineReport,
    totalAddedFromSupplements
  };
}
