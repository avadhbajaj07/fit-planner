import { describe, it, expect } from "vitest";
import {
  buildMealDistributionSchedule,
  calculateMacroEquivalentSwap,
  generateStructuredDailyDiet
} from "../foodExchange";
import { calculateMifflinStJeorNutrition, evaluateDietAdjustment } from "../mifflinStJeor";
import { evaluateCaffeineSafety, generateSupplementPlan } from "../supplements";
import type { NutritionProfile } from "../types";

const baseProfile: NutritionProfile = {
  dietType: "flexible",
  allergens: ["none"],
  dislikedFoods: [],
  mealsPerDay: 4,
  trainingTime: "evening",
  reviewerStatus: "general_guidance"
};

describe("Structured Diet Exchange, Meal Splits & Obesity Guardrails", () => {
  it("recalculates food swaps by macro/calorie equivalence instead of 1:1 gram weight", () => {
    const potatoEq = calculateMacroEquivalentSwap("ex_rice_cooked", 200, "ex_potato_boiled");
    expect(potatoEq).not.toBeNull();
    // 200g cooked rice (~56.4g carbs) -> boiled potato (~20.1g carbs/100g) => ~280g, NOT 200g
    expect(potatoEq!.grams).toBeGreaterThan(250);
    expect(potatoEq!.grams).toBeLessThan(310);

    const turkeyEq = calculateMacroEquivalentSwap("ex_chicken_breast", 200, "ex_turkey_breast");
    expect(turkeyEq).not.toBeNull();
    expect(turkeyEq!.proteinG).toBeGreaterThan(55);
  });

  it("ensures every 3, 4, 5, and 6 meal schedule sums macro percentages cleanly to 100%", () => {
    for (const mealsPerDay of [3, 4, 5, 6] as const) {
      for (const trainingTime of ["morning", "afternoon", "evening"] as const) {
        for (const dayType of ["training", "rest"] as const) {
          const schedule = buildMealDistributionSchedule({ mealsPerDay, trainingTime, dayType });
          expect(schedule.length).toBe(mealsPerDay);
          expect(schedule.reduce((s, x) => s + x.proteinPct, 0)).toBe(100);
          expect(schedule.reduce((s, x) => s + x.carbsPct, 0)).toBe(100);
          expect(schedule.reduce((s, x) => s + x.fatPct, 0)).toBe(100);
        }
      }
    }
  });

  it("generates vegan/allergen-safe 6-meal diet plans and enforces max 2 swaps per meal", () => {
    const veganNutFree: NutritionProfile = {
      ...baseProfile,
      dietType: "vegan",
      allergens: ["nuts", "soy"],
      mealsPerDay: 6
    };
    const diet = generateStructuredDailyDiet({
      profile: veganNutFree,
      targetCalories: 2400,
      proteinG: 140,
      carbsG: 310,
      fatG: 65,
      dayType: "training"
    });
    expect(diet.meals.length).toBe(6);
    for (const meal of diet.meals) {
      for (const item of meal.items) {
        expect(item.food.dietaryTags).toContain("vegan");
        expect(item.food.allergens).not.toContain("nuts");
        expect(item.food.allergens).not.toContain("soy");
      }
    }

    // Swapping 3 items on one meal enforces cap at 2 swaps
    const slotKey = diet.meals[0].slotKey;
    const swappedDiet = generateStructuredDailyDiet({
      profile: baseProfile,
      targetCalories: 2500,
      proteinG: 160,
      carbsG: 300,
      fatG: 70,
      swaps: {
        [`${slotKey}:protein`]: "ex_eggs",
        [`${slotKey}:carbs`]: "ex_bread",
        [`${slotKey}:fat`]: "ex_avocado"
      }
    });
    expect(swappedDiet.meals[0].swapCountUsed).toBeLessThanOrEqual(2);
  });

  it("applies adjusted macro reference weight for BMI >= 30 without distorting lean BMI < 30", () => {
    const highBmi = calculateMifflinStJeorNutrition({
      gender: "male",
      age: 35,
      heightCm: 175,
      weightKg: 130,
      activityLevel: 1.375,
      goal: "lose_weight"
    });
    expect(highBmi.bmi).toBeGreaterThanOrEqual(30);
    expect(highBmi.isObesityMacroAdjusted).toBe(true);
    expect(highBmi.macroReferenceWeightKg).toBeLessThan(130);
    expect(highBmi.proteinG).toBeLessThan(260);

    const strengthDrop = evaluateDietAdjustment({
      goal: "lose_weight",
      weightHistory: [
        { date: "2026-11-01T00:00:00Z", weightKg: 82 },
        { date: "2026-11-20T00:00:00Z", weightKg: 81.2 }
      ],
      dietAdherencePct: 90,
      workoutAdherencePct: 90,
      currentTargetCalories: 2100,
      currentCarbsG: 200,
      fatigueOrStrengthDrop: true
    });
    expect(strengthDrop.status).toBe("adjust_recommended");
    expect(strengthDrop.recommendedDeltaKcal).toBe(300);
  });
});

describe("Conditional 3-Tier Supplements & Caffeine Safety Engine", () => {
  it("sizes whey/plant protein strictly to dietary gap and blocks unsafe late-evening caffeine", () => {
    const eveningCut = generateSupplementPlan({
      goal: "lose_weight",
      strengthTrainingDaysPerWeek: 4,
      dietType: "flexible",
      lactoseIntolerant: true,
      dietaryProteinTargetG: 160,
      dietaryProteinFromFoodG: 130,
      fattyFishMealsPerWeek: 0,
      strugglesWithCalories: false,
      strugglesWithHungerOrFiber: true,
      trainingTime: "evening",
      hoursBeforeSleep: 4,
      coffeesPerDay: 2,
      energyDrinksPerDay: 0,
      existingPreWorkoutMg: 0,
      hypertension: false,
      arrhythmiaOrHeartCondition: false,
      severeAnxietyOrInsomnia: false,
      kidneyOrLiverCondition: false,
      pregnantOrBreastfeeding: false,
      takesMedication: false,
      caffeineSensitive: false,
      confirmedDeficiencies: ["vitamin_d"]
    });

    const whey = eveningCut.essentials.find((s) => s.id === "sup_protein_powder");
    expect(whey?.name).toContain("Isolate");
    expect(whey?.macroContribution?.countedInDailyDiet).toBe(true);
    expect(eveningCut.essentials.some((s) => s.id === "sup_creatine")).toBe(true);
    expect(eveningCut.optionals.some((s) => s.id === "sup_psyllium")).toBe(true);
    expect(eveningCut.optionals.some((s) => s.id === "sup_omega3")).toBe(true);
    expect(eveningCut.caffeineReport.preWorkoutBlocked).toBe(true);
    expect(eveningCut.caffeineReport.recommendedPreWorkoutMg).toBe(0);
    expect(eveningCut.medicalEvaluation.some((s) => s.id === "sup_vit_d")).toBe(true);
  });

  it("recommends conservative 100 mg pre-workout for morning lifter with low caffeine and no health risks", () => {
    const safeReport = evaluateCaffeineSafety({
      goal: "build_muscle",
      strengthTrainingDaysPerWeek: 4,
      dietType: "flexible",
      lactoseIntolerant: false,
      dietaryProteinTargetG: 170,
      dietaryProteinFromFoodG: 170,
      fattyFishMealsPerWeek: 2,
      strugglesWithCalories: true,
      strugglesWithHungerOrFiber: false,
      trainingTime: "morning",
      hoursBeforeSleep: 12,
      coffeesPerDay: 1,
      energyDrinksPerDay: 0,
      existingPreWorkoutMg: 0,
      hypertension: false,
      arrhythmiaOrHeartCondition: false,
      severeAnxietyOrInsomnia: false,
      kidneyOrLiverCondition: false,
      pregnantOrBreastfeeding: false,
      takesMedication: false,
      caffeineSensitive: false,
      confirmedDeficiencies: []
    });
    expect(safeReport.preWorkoutBlocked).toBe(false);
    expect(safeReport.recommendedPreWorkoutMg).toBe(100);
    expect(safeReport.projectedTotalCaffeineMg).toBe(185);
  });
});
