import { describe, it, expect } from "vitest";
import {
  FOOD_EXCHANGE_DATABASE,
  buildMealDistributionSchedule,
  calculateMacroEquivalentSwap,
  generateStructuredDailyDiet
} from "../foodExchange";
import { generateDailyMealPlan } from "../filterEngine";
import { calculateMifflinStJeorNutrition } from "../mifflinStJeor";
import type { NutritionProfile } from "../types";

describe("Nutrition Engine Audit: Mifflin-St Jeor, Meal Counts, Tolerances, Swaps & Weight Labels", () => {
  it("preserves Mifflin-St Jeor BMR, TDEE, +/-300 kcal goal delta, 2g/kg protein, 0.8g/kg fat, and remaining carbs", () => {
    const baseInput = {
      gender: "male" as const,
      age: 30,
      heightCm: 178,
      weightKg: 78,
      activityLevel: "moderately_active" as const
    };
    const expectedBmr = Math.round(10 * 78 + 6.25 * 178 - 5 * 30 + 5);
    const expectedTdee = Math.round((10 * 78 + 6.25 * 178 - 5 * 30 + 5) * 1.55);

    const cut = calculateMifflinStJeorNutrition({ ...baseInput, goal: "lose_weight" });
    const maintain = calculateMifflinStJeorNutrition({ ...baseInput, goal: "maintain" });
    const bulk = calculateMifflinStJeorNutrition({ ...baseInput, goal: "build_muscle" });

    expect(cut.bmr).toBe(expectedBmr);
    expect(cut.tdee).toBe(expectedTdee);
    expect(cut.targetCalories).toBe(expectedTdee - 300);
    expect(maintain.targetCalories).toBe(expectedTdee);
    expect(bulk.targetCalories).toBe(expectedTdee + 300);

    for (const plan of [cut, maintain, bulk]) {
      expect(plan.proteinG).toBe(Math.round(78 * 2.0));
      expect(plan.fatG).toBe(Math.round(78 * 0.8));
      expect(plan.carbsG).toBe(Math.round((plan.targetCalories - plan.proteinG * 4 - plan.fatG * 9) / 4));
    }
  });

  it("matches exact generated meal count for 2, 3, 4, 5, and 6 meals on training & rest days", () => {
    const profileBase: NutritionProfile = {
      dietType: "flexible",
      allergens: ["none"],
      dislikedFoods: [],
      mealsPerDay: 3,
      trainingTime: "evening",
      reviewerStatus: "general_guidance"
    };

    for (const mealsPerDay of [2, 3, 4, 5, 6] as const) {
      for (const dayType of ["training", "rest"] as const) {
        const schedule = buildMealDistributionSchedule({ mealsPerDay, trainingTime: "afternoon", dayType });
        expect(schedule).toHaveLength(mealsPerDay);
        expect(schedule.reduce((s, x) => s + x.proteinPct, 0)).toBe(100);
        expect(schedule.reduce((s, x) => s + x.carbsPct, 0)).toBe(100);
        expect(schedule.reduce((s, x) => s + x.fatPct, 0)).toBe(100);

        const diet = generateStructuredDailyDiet({
          profile: { ...profileBase, mealsPerDay },
          targetCalories: 2300,
          proteinG: 150,
          carbsG: 260,
          fatG: 70,
          dayType
        });
        expect(diet.mealsPerDay).toBe(mealsPerDay);
        expect(diet.meals).toHaveLength(mealsPerDay);
      }
    }
  });

  it("meets daily calorie and macro targets within tolerance across diverse profiles and goals", () => {
    const scenarios = [
      {
        label: "Female fat loss (3 meals)",
        mifflin: { gender: "female" as const, age: 29, heightCm: 164, weightKg: 62, activityLevel: 1.375 as const, goal: "lose_weight" as const },
        profile: { dietType: "flexible" as const, allergens: ["none" as const], dislikedFoods: [], mealsPerDay: 3 as const, trainingTime: "morning" as const, reviewerStatus: "general_guidance" as const }
      },
      {
        label: "Male maintenance (4 meals)",
        mifflin: { gender: "male" as const, age: 34, heightCm: 180, weightKg: 80, activityLevel: 1.55 as const, goal: "maintain" as const },
        profile: { dietType: "flexible" as const, allergens: ["none" as const], dislikedFoods: [], mealsPerDay: 4 as const, trainingTime: "evening" as const, reviewerStatus: "general_guidance" as const }
      },
      {
        label: "Male muscle gain high calorie (5 meals)",
        mifflin: { gender: "male" as const, age: 25, heightCm: 185, weightKg: 88, activityLevel: 1.725 as const, goal: "build_muscle" as const },
        profile: { dietType: "non_vegetarian" as const, allergens: ["none" as const], dislikedFoods: [], mealsPerDay: 5 as const, trainingTime: "afternoon" as const, reviewerStatus: "general_guidance" as const }
      },
      {
        label: "Vegan dairy-free 4 meals",
        mifflin: { gender: "female" as const, age: 31, heightCm: 168, weightKg: 65, activityLevel: 1.55 as const, goal: "maintain" as const },
        profile: { dietType: "vegan" as const, allergens: ["dairy" as const], dislikedFoods: [], mealsPerDay: 4 as const, trainingTime: "evening" as const, reviewerStatus: "general_guidance" as const }
      }
    ];

    for (const s of scenarios) {
      const targets = calculateMifflinStJeorNutrition(s.mifflin);
      const diet = generateStructuredDailyDiet({
        profile: s.profile,
        targetCalories: targets.targetCalories,
        proteinG: targets.proteinG,
        carbsG: targets.carbsG,
        fatG: targets.fatG,
        dayType: "training"
      });

      const calDiffPct = Math.abs(diet.totalCalories - targets.targetCalories) / targets.targetCalories;
      expect(calDiffPct, `${s.label} calories ${diet.totalCalories} vs ${targets.targetCalories}`).toBeLessThanOrEqual(0.06);
      expect(Math.abs(diet.totalProteinG - targets.proteinG)).toBeLessThanOrEqual(15);
      expect(Math.abs(diet.totalFatG - targets.fatG)).toBeLessThanOrEqual(12);
    }
  });

  it("calculates food substitutions by nutritional equivalence, converts dry vs cooked weights, and updates meal & daily totals", () => {
    // 200g cooked rice -> dry rice (~71g dry, NOT 200g)
    const dryRice = calculateMacroEquivalentSwap("ex_rice_cooked", 200, "ex_rice_dry");
    expect(dryRice).not.toBeNull();
    expect(dryRice!.food.weightBasis).toBe("dry");
    expect(dryRice!.grams).toBeGreaterThanOrEqual(65);
    expect(dryRice!.grams).toBeLessThanOrEqual(80);

    // 200g chicken breast -> egg whites (~564g, not truncated at 350g)
    const whites = calculateMacroEquivalentSwap("ex_chicken_breast", 200, "ex_egg_whites");
    expect(whites).not.toBeNull();
    expect(whites!.grams).toBeGreaterThan(500);
    expect(whites!.proteinG).toBeGreaterThanOrEqual(58);

    // Verify raw, dry, cooked, and as_served labels exist accurately
    const bases = new Set(FOOD_EXCHANGE_DATABASE.map((f) => f.weightBasis));
    expect(bases.has("cooked")).toBe(true);
    expect(bases.has("dry")).toBe(true);
    expect(bases.has("raw")).toBe(true);
    expect(bases.has("as_served")).toBe(true);

    const profile: NutritionProfile = {
      dietType: "flexible",
      allergens: ["none"],
      dislikedFoods: [],
      mealsPerDay: 4,
      trainingTime: "evening",
      reviewerStatus: "general_guidance"
    };

    const baseDiet = generateStructuredDailyDiet({
      profile,
      targetCalories: 2400,
      proteinG: 160,
      carbsG: 280,
      fatG: 70,
      dayType: "training"
    });

    const meal0 = baseDiet.meals[0];
    const swappedDiet = generateStructuredDailyDiet({
      profile,
      targetCalories: 2400,
      proteinG: 160,
      carbsG: 280,
      fatG: 70,
      dayType: "training",
      swaps: {
        [`${meal0.slotKey}:protein`]: "ex_salmon",
        [`${meal0.slotKey}:carbs`]: "ex_potato_boiled"
      }
    });

    expect(swappedDiet.meals[0].swapCountUsed).toBe(2);
    expect(swappedDiet.meals[0].actualCalories).toBe(
      swappedDiet.meals[0].items.reduce((s, i) => s + i.calories, 0)
    );
    expect(swappedDiet.totalCalories).toBe(
      swappedDiet.meals.reduce((s, m) => s + m.actualCalories, 0)
    );
    // Daily totals remain aligned to target after swaps
    expect(Math.abs(swappedDiet.totalCalories - 2400) / 2400).toBeLessThanOrEqual(0.06);

    // Reverting one swap decrements swapCountUsed cleanly
    const revertedDiet = generateStructuredDailyDiet({
      profile,
      targetCalories: 2400,
      proteinG: 160,
      carbsG: 280,
      fatG: 70,
      dayType: "training",
      swaps: {
        [`${meal0.slotKey}:carbs`]: "ex_potato_boiled"
      }
    });
    expect(revertedDiet.meals[0].swapCountUsed).toBe(1);
  });

  it("scales catalog daily meal plan closer to user calorie targets", () => {
    const profile: NutritionProfile = {
      dietType: "flexible",
      allergens: ["none"],
      dislikedFoods: [],
      mealsPerDay: 4,
      reviewerStatus: "general_guidance"
    };
    const targets = { calories: 2700, proteinG: 170 };
    const scaledPlan = generateDailyMealPlan(profile, "2026-12-11", targets);
    expect(scaledPlan.meals).toHaveLength(4);
    expect(Math.abs(scaledPlan.totalCalories - targets.calories) / targets.calories).toBeLessThanOrEqual(0.2);
  });
});
