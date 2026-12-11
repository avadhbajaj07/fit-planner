import type { AllergenType, DietType, NutritionProfile, TrainingTimeWindow } from "./types";
import { resolveIngredientAlias } from "./ingredientAliases";

export type ExchangeCategory = "protein" | "carbs" | "fat" | "fruit";
export type WeightBasis = "cooked" | "dry" | "raw" | "as_served";
export type MealSlotRole =
  | "breakfast"
  | "pre_workout"
  | "post_workout"
  | "lunch"
  | "snack"
  | "dinner"
  | "supper";

export interface ExchangeFood {
  id: string;
  name: string;
  category: ExchangeCategory;
  weightBasis: WeightBasis;
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  minGrams: number;
  maxGrams: number;
  stepGrams: number;
  /** Preferential meal styles; omit or include all where generally usable */
  preferredContext?: ("breakfast_snack" | "main_meal" | "all")[];
  allergens: AllergenType[];
  dietaryTags: DietType[];
}

export const FOOD_EXCHANGE_DATABASE: ExchangeFood[] = [
  // PROTEIN (cooked weight unless noted)
  {
    id: "ex_chicken_breast",
    name: "Grilled Chicken Breast",
    category: "protein",
    weightBasis: "cooked",
    kcalPer100g: 165,
    proteinPer100g: 31.0,
    carbsPer100g: 0,
    fatPer100g: 3.6,
    minGrams: 70,
    maxGrams: 420,
    stepGrams: 5,
    preferredContext: ["main_meal"],
    allergens: [],
    dietaryTags: ["flexible", "non_vegetarian"]
  },
  {
    id: "ex_turkey_breast",
    name: "Grilled Turkey Breast",
    category: "protein",
    weightBasis: "cooked",
    kcalPer100g: 135,
    proteinPer100g: 29.0,
    carbsPer100g: 0,
    fatPer100g: 1.5,
    minGrams: 70,
    maxGrams: 420,
    stepGrams: 5,
    preferredContext: ["main_meal"],
    allergens: [],
    dietaryTags: ["flexible", "non_vegetarian"]
  },
  {
    id: "ex_hake_fish",
    name: "White Fish / Hake",
    category: "protein",
    weightBasis: "cooked",
    kcalPer100g: 96,
    proteinPer100g: 21.0,
    carbsPer100g: 0,
    fatPer100g: 1.2,
    minGrams: 80,
    maxGrams: 500,
    stepGrams: 5,
    preferredContext: ["main_meal"],
    allergens: ["fish"],
    dietaryTags: ["flexible", "non_vegetarian", "pescatarian"]
  },
  {
    id: "ex_tuna_canned",
    name: "Drained Tuna",
    category: "protein",
    weightBasis: "as_served",
    kcalPer100g: 116,
    proteinPer100g: 26.0,
    carbsPer100g: 0,
    fatPer100g: 1.0,
    minGrams: 60,
    maxGrams: 350,
    stepGrams: 5,
    preferredContext: ["all"],
    allergens: ["fish"],
    dietaryTags: ["flexible", "non_vegetarian", "pescatarian"]
  },
  {
    id: "ex_lean_beef",
    name: "Extra-Lean Beef",
    category: "protein",
    weightBasis: "cooked",
    kcalPer100g: 176,
    proteinPer100g: 27.0,
    carbsPer100g: 0,
    fatPer100g: 7.0,
    minGrams: 70,
    maxGrams: 380,
    stepGrams: 5,
    preferredContext: ["main_meal"],
    allergens: [],
    dietaryTags: ["flexible", "non_vegetarian"]
  },
  {
    id: "ex_salmon",
    name: "Atlantic Salmon",
    category: "protein",
    weightBasis: "cooked",
    kcalPer100g: 206,
    proteinPer100g: 22.0,
    carbsPer100g: 0,
    fatPer100g: 12.4,
    minGrams: 70,
    maxGrams: 320,
    stepGrams: 5,
    preferredContext: ["main_meal"],
    allergens: ["fish"],
    dietaryTags: ["flexible", "non_vegetarian", "pescatarian"]
  },
  {
    id: "ex_eggs",
    name: "Whole Eggs",
    category: "protein",
    weightBasis: "cooked",
    kcalPer100g: 155,
    proteinPer100g: 13.0,
    carbsPer100g: 1.1,
    fatPer100g: 11.0,
    minGrams: 60,
    maxGrams: 320,
    stepGrams: 10,
    preferredContext: ["breakfast_snack", "all"],
    allergens: ["eggs"],
    dietaryTags: ["flexible", "vegetarian", "pescatarian"]
  },
  {
    id: "ex_egg_whites",
    name: "Pasteurized Egg Whites",
    category: "protein",
    weightBasis: "cooked",
    kcalPer100g: 52,
    proteinPer100g: 11.0,
    carbsPer100g: 0.7,
    fatPer100g: 0.2,
    minGrams: 100,
    maxGrams: 600,
    stepGrams: 10,
    preferredContext: ["breakfast_snack", "all"],
    allergens: ["eggs"],
    dietaryTags: ["flexible", "vegetarian", "pescatarian"]
  },
  {
    id: "ex_skyr",
    name: "Plain Skyr / 0% Greek Yogurt",
    category: "protein",
    weightBasis: "as_served",
    kcalPer100g: 63,
    proteinPer100g: 11.0,
    carbsPer100g: 4.0,
    fatPer100g: 0.2,
    minGrams: 120,
    maxGrams: 500,
    stepGrams: 10,
    preferredContext: ["breakfast_snack"],
    allergens: ["dairy"],
    dietaryTags: ["flexible", "vegetarian", "pescatarian"]
  },
  {
    id: "ex_tofu",
    name: "Firm Tofu",
    category: "protein",
    weightBasis: "cooked",
    kcalPer100g: 144,
    proteinPer100g: 15.8,
    carbsPer100g: 2.8,
    fatPer100g: 8.7,
    minGrams: 90,
    maxGrams: 480,
    stepGrams: 5,
    preferredContext: ["all"],
    allergens: ["soy"],
    dietaryTags: ["flexible", "vegan", "vegetarian", "pescatarian"]
  },
  {
    id: "ex_seitan",
    name: "Seitan",
    category: "protein",
    weightBasis: "cooked",
    kcalPer100g: 120,
    proteinPer100g: 22.0,
    carbsPer100g: 4.0,
    fatPer100g: 1.5,
    minGrams: 70,
    maxGrams: 380,
    stepGrams: 5,
    preferredContext: ["main_meal", "all"],
    allergens: ["gluten"],
    dietaryTags: ["flexible", "vegan", "vegetarian", "pescatarian"]
  },

  // CARBOHYDRATES (explicitly labeled cooked vs dry)
  {
    id: "ex_rice_cooked",
    name: "White / Basmati Rice",
    category: "carbs",
    weightBasis: "cooked",
    kcalPer100g: 130,
    proteinPer100g: 2.7,
    carbsPer100g: 28.2,
    fatPer100g: 0.3,
    minGrams: 60,
    maxGrams: 600,
    stepGrams: 5,
    preferredContext: ["main_meal"],
    allergens: [],
    dietaryTags: ["flexible", "vegan", "vegetarian", "pescatarian", "non_vegetarian"]
  },
  {
    id: "ex_rice_dry",
    name: "White / Basmati Rice (Uncooked)",
    category: "carbs",
    weightBasis: "dry",
    kcalPer100g: 360,
    proteinPer100g: 7.1,
    carbsPer100g: 79.0,
    fatPer100g: 0.7,
    minGrams: 25,
    maxGrams: 220,
    stepGrams: 5,
    preferredContext: ["main_meal"],
    allergens: [],
    dietaryTags: ["flexible", "vegan", "vegetarian", "pescatarian", "non_vegetarian"]
  },
  {
    id: "ex_pasta_cooked",
    name: "Pasta",
    category: "carbs",
    weightBasis: "cooked",
    kcalPer100g: 131,
    proteinPer100g: 5.0,
    carbsPer100g: 25.0,
    fatPer100g: 1.1,
    minGrams: 60,
    maxGrams: 600,
    stepGrams: 5,
    preferredContext: ["main_meal"],
    allergens: ["gluten"],
    dietaryTags: ["flexible", "vegan", "vegetarian", "pescatarian", "non_vegetarian"]
  },
  {
    id: "ex_pasta_dry",
    name: "Pasta (Uncooked)",
    category: "carbs",
    weightBasis: "dry",
    kcalPer100g: 355,
    proteinPer100g: 12.5,
    carbsPer100g: 71.0,
    fatPer100g: 1.5,
    minGrams: 25,
    maxGrams: 220,
    stepGrams: 5,
    preferredContext: ["main_meal"],
    allergens: ["gluten"],
    dietaryTags: ["flexible", "vegan", "vegetarian", "pescatarian", "non_vegetarian"]
  },
  {
    id: "ex_potato_boiled",
    name: "Boiled White Potato",
    category: "carbs",
    weightBasis: "cooked",
    kcalPer100g: 87,
    proteinPer100g: 1.9,
    carbsPer100g: 20.1,
    fatPer100g: 0.1,
    minGrams: 80,
    maxGrams: 800,
    stepGrams: 5,
    preferredContext: ["main_meal"],
    allergens: [],
    dietaryTags: ["flexible", "vegan", "vegetarian", "pescatarian", "non_vegetarian"]
  },
  {
    id: "ex_sweet_potato",
    name: "Cooked Sweet Potato",
    category: "carbs",
    weightBasis: "cooked",
    kcalPer100g: 90,
    proteinPer100g: 2.0,
    carbsPer100g: 20.7,
    fatPer100g: 0.1,
    minGrams: 80,
    maxGrams: 750,
    stepGrams: 5,
    preferredContext: ["main_meal"],
    allergens: [],
    dietaryTags: ["flexible", "vegan", "vegetarian", "pescatarian", "non_vegetarian"]
  },
  {
    id: "ex_oats_dry",
    name: "Rolled Oats",
    category: "carbs",
    weightBasis: "dry",
    kcalPer100g: 379,
    proteinPer100g: 13.2,
    carbsPer100g: 67.7,
    fatPer100g: 6.5,
    minGrams: 25,
    maxGrams: 200,
    stepGrams: 5,
    preferredContext: ["breakfast_snack"],
    allergens: [],
    dietaryTags: ["flexible", "vegan", "vegetarian", "pescatarian", "non_vegetarian"]
  },
  {
    id: "ex_bread",
    name: "Wholegrain / Sourdough Bread",
    category: "carbs",
    weightBasis: "as_served",
    kcalPer100g: 250,
    proteinPer100g: 9.0,
    carbsPer100g: 47.0,
    fatPer100g: 3.2,
    minGrams: 35,
    maxGrams: 260,
    stepGrams: 5,
    preferredContext: ["breakfast_snack", "all"],
    allergens: ["gluten"],
    dietaryTags: ["flexible", "vegan", "vegetarian", "pescatarian", "non_vegetarian"]
  },
  {
    id: "ex_quinoa_cooked",
    name: "Cooked Quinoa",
    category: "carbs",
    weightBasis: "cooked",
    kcalPer100g: 120,
    proteinPer100g: 4.4,
    carbsPer100g: 21.3,
    fatPer100g: 1.9,
    minGrams: 60,
    maxGrams: 600,
    stepGrams: 5,
    preferredContext: ["main_meal"],
    allergens: [],
    dietaryTags: ["flexible", "vegan", "vegetarian", "pescatarian", "non_vegetarian"]
  },

  // FATS (indicated weight)
  {
    id: "ex_olive_oil",
    name: "Extra-Virgin Olive Oil",
    category: "fat",
    weightBasis: "as_served",
    kcalPer100g: 884,
    proteinPer100g: 0,
    carbsPer100g: 0,
    fatPer100g: 100.0,
    minGrams: 3,
    maxGrams: 55,
    stepGrams: 1,
    preferredContext: ["main_meal", "all"],
    allergens: [],
    dietaryTags: ["flexible", "vegan", "vegetarian", "pescatarian", "non_vegetarian"]
  },
  {
    id: "ex_avocado",
    name: "Avocado",
    category: "fat",
    weightBasis: "raw",
    kcalPer100g: 160,
    proteinPer100g: 2.0,
    carbsPer100g: 8.5,
    fatPer100g: 14.7,
    minGrams: 25,
    maxGrams: 280,
    stepGrams: 5,
    preferredContext: ["all"],
    allergens: [],
    dietaryTags: ["flexible", "vegan", "vegetarian", "pescatarian", "non_vegetarian"]
  },
  {
    id: "ex_mixed_nuts",
    name: "Mixed Nuts / Almonds",
    category: "fat",
    weightBasis: "as_served",
    kcalPer100g: 607,
    proteinPer100g: 20.0,
    carbsPer100g: 20.0,
    fatPer100g: 54.0,
    minGrams: 8,
    maxGrams: 90,
    stepGrams: 1,
    preferredContext: ["breakfast_snack", "all"],
    allergens: ["nuts"],
    dietaryTags: ["flexible", "vegan", "vegetarian", "pescatarian", "non_vegetarian"]
  },
  {
    id: "ex_peanut_butter",
    name: "100% Peanut Butter",
    category: "fat",
    weightBasis: "as_served",
    kcalPer100g: 588,
    proteinPer100g: 25.0,
    carbsPer100g: 20.0,
    fatPer100g: 50.0,
    minGrams: 8,
    maxGrams: 90,
    stepGrams: 1,
    preferredContext: ["breakfast_snack", "all"],
    allergens: ["nuts"],
    dietaryTags: ["flexible", "vegan", "vegetarian", "pescatarian", "non_vegetarian"]
  },

  // FRUIT (nutritional equivalence)
  {
    id: "ex_banana",
    name: "Banana",
    category: "fruit",
    weightBasis: "raw",
    kcalPer100g: 89,
    proteinPer100g: 1.1,
    carbsPer100g: 22.8,
    fatPer100g: 0.3,
    minGrams: 60,
    maxGrams: 240,
    stepGrams: 5,
    preferredContext: ["breakfast_snack", "all"],
    allergens: [],
    dietaryTags: ["flexible", "vegan", "vegetarian", "pescatarian", "non_vegetarian"]
  },
  {
    id: "ex_apple",
    name: "Apple",
    category: "fruit",
    weightBasis: "raw",
    kcalPer100g: 52,
    proteinPer100g: 0.3,
    carbsPer100g: 13.8,
    fatPer100g: 0.2,
    minGrams: 80,
    maxGrams: 340,
    stepGrams: 5,
    preferredContext: ["breakfast_snack", "all"],
    allergens: [],
    dietaryTags: ["flexible", "vegan", "vegetarian", "pescatarian", "non_vegetarian"]
  },
  {
    id: "ex_berries",
    name: "Mixed Berries",
    category: "fruit",
    weightBasis: "raw",
    kcalPer100g: 48,
    proteinPer100g: 0.9,
    carbsPer100g: 11.5,
    fatPer100g: 0.3,
    minGrams: 80,
    maxGrams: 360,
    stepGrams: 5,
    preferredContext: ["breakfast_snack", "all"],
    allergens: [],
    dietaryTags: ["flexible", "vegan", "vegetarian", "pescatarian", "non_vegetarian"]
  },
  {
    id: "ex_kiwi",
    name: "Kiwi",
    category: "fruit",
    weightBasis: "raw",
    kcalPer100g: 61,
    proteinPer100g: 1.1,
    carbsPer100g: 14.7,
    fatPer100g: 0.5,
    minGrams: 70,
    maxGrams: 300,
    stepGrams: 5,
    preferredContext: ["breakfast_snack", "all"],
    allergens: [],
    dietaryTags: ["flexible", "vegan", "vegetarian", "pescatarian", "non_vegetarian"]
  }
];

function roundToStep(value: number, step: number): number {
  if (step <= 1) return Math.round(value);
  return Math.round(value / step) * step;
}

export function computeFoodPortionMacros(food: ExchangeFood, grams: number) {
  const ratio = Math.max(0, grams) / 100;
  return {
    grams: Math.round(grams),
    calories: Math.round(food.kcalPer100g * ratio),
    proteinG: Number((food.proteinPer100g * ratio).toFixed(1)),
    carbsG: Number((food.carbsPer100g * ratio).toFixed(1)),
    fatG: Number((food.fatPer100g * ratio).toFixed(1))
  };
}

/**
 * Recalculates portion grams by calorie & macro equivalence when substituting foods
 * within the same category (e.g. 200 g cooked rice -> ~280 g boiled potato, NOT 200 g).
 */
export function calculateMacroEquivalentSwap(
  originalFoodId: string,
  originalGrams: number,
  targetFoodId: string
) {
  const origin = FOOD_EXCHANGE_DATABASE.find((f) => f.id === originalFoodId);
  const target = FOOD_EXCHANGE_DATABASE.find((f) => f.id === targetFoodId);
  if (!origin || !target) return null;

  const origMacros = computeFoodPortionMacros(origin, originalGrams);
  let rawTargetGrams: number;

  if (target.category === "protein" && target.proteinPer100g > 0 && origin.proteinPer100g > 0) {
    rawTargetGrams = (origMacros.proteinG / target.proteinPer100g) * 100;
  } else if (
    (target.category === "carbs" || target.category === "fruit") &&
    target.carbsPer100g > 0 &&
    origin.carbsPer100g > 0
  ) {
    rawTargetGrams = (origMacros.carbsG / target.carbsPer100g) * 100;
  } else if (target.category === "fat" && target.fatPer100g > 0 && origin.fatPer100g > 0) {
    // Blend fat-macro equivalence (70%) and calorie equivalence (30%) so dense oils vs whole-food fats (nuts/avocado) stay calorie-safe
    const fatMatchGrams = (origMacros.fatG / target.fatPer100g) * 100;
    const kcalMatchGrams = (origMacros.calories / Math.max(1, target.kcalPer100g)) * 100;
    rawTargetGrams = fatMatchGrams * 0.7 + kcalMatchGrams * 0.3;
  } else {
    rawTargetGrams = (origMacros.calories / Math.max(1, target.kcalPer100g)) * 100;
  }

  const clamped = Math.max(
    target.minGrams,
    Math.min(target.maxGrams, roundToStep(rawTargetGrams, target.stepGrams))
  );
  const targetMacros = computeFoodPortionMacros(target, clamped);

  return {
    food: target,
    ...targetMacros
  };
}

export function isFoodEligibleForProfile(food: ExchangeFood, profile: NutritionProfile): boolean {
  const activeAllergens = (profile.allergens || []).filter((a) => a !== "none");
  if (activeAllergens.some((a) => food.allergens.includes(a))) return false;

  if (profile.dietType === "vegan" && !food.dietaryTags.includes("vegan")) return false;
  if (
    profile.dietType === "vegetarian" &&
    !food.dietaryTags.includes("vegetarian") &&
    !food.dietaryTags.includes("vegan")
  ) {
    return false;
  }
  if (
    profile.dietType === "pescatarian" &&
    !food.dietaryTags.includes("pescatarian") &&
    !food.dietaryTags.includes("vegetarian") &&
    !food.dietaryTags.includes("vegan")
  ) {
    return false;
  }

  const disliked = [...(profile.dislikedFoods || []), ...(profile.excludedIngredients || [])]
    .map(resolveIngredientAlias)
    .filter(Boolean);
  const foodAlias = resolveIngredientAlias(food.name);
  if (disliked.some((d) => d.length >= 3 && foodAlias.includes(d))) return false;

  return true;
}

export interface MealMacroDistributionSlot {
  slotIndex: number;
  slotKey: string;
  role: MealSlotRole;
  title: string;
  proteinPct: number;
  carbsPct: number;
  fatPct: number;
}

/**
 * Deterministic per-meal macro percentages across 3, 4, 5, or 6 meals
 * based on morning / afternoon / evening workout schedule & training vs rest day.
 * Every schedule sums proteinPct = 100, carbsPct = 100, fatPct = 100.
 */
export function buildMealDistributionSchedule(params: {
  mealsPerDay: 2 | 3 | 4 | 5 | 6;
  trainingTime: TrainingTimeWindow;
  dayType: "training" | "rest";
}): MealMacroDistributionSlot[] {
  const count = Math.max(2, Math.min(6, params.mealsPerDay)) as 2 | 3 | 4 | 5 | 6;

  if (params.dayType === "rest") {
    if (count === 2) {
      return [
        { slotIndex: 0, slotKey: "rest_1", role: "lunch", title: "First Main Meal", proteinPct: 50, carbsPct: 55, fatPct: 50 },
        { slotIndex: 1, slotKey: "rest_2", role: "dinner", title: "Second Main Meal", proteinPct: 50, carbsPct: 45, fatPct: 50 }
      ];
    }
    if (count === 3) {
      return [
        { slotIndex: 0, slotKey: "rest_1", role: "breakfast", title: "Breakfast", proteinPct: 30, carbsPct: 35, fatPct: 35 },
        { slotIndex: 1, slotKey: "rest_2", role: "lunch", title: "Lunch", proteinPct: 35, carbsPct: 35, fatPct: 35 },
        { slotIndex: 2, slotKey: "rest_3", role: "dinner", title: "Dinner", proteinPct: 35, carbsPct: 30, fatPct: 30 }
      ];
    }
    if (count === 4) {
      return [
        { slotIndex: 0, slotKey: "rest_1", role: "breakfast", title: "Breakfast", proteinPct: 25, carbsPct: 25, fatPct: 25 },
        { slotIndex: 1, slotKey: "rest_2", role: "lunch", title: "Lunch", proteinPct: 25, carbsPct: 30, fatPct: 25 },
        { slotIndex: 2, slotKey: "rest_3", role: "snack", title: "Afternoon Snack", proteinPct: 25, carbsPct: 20, fatPct: 25 },
        { slotIndex: 3, slotKey: "rest_4", role: "dinner", title: "Dinner", proteinPct: 25, carbsPct: 25, fatPct: 25 }
      ];
    }
    if (count === 5) {
      return [
        { slotIndex: 0, slotKey: "rest_1", role: "breakfast", title: "Breakfast", proteinPct: 20, carbsPct: 25, fatPct: 20 },
        { slotIndex: 1, slotKey: "rest_2", role: "lunch", title: "Lunch", proteinPct: 25, carbsPct: 25, fatPct: 25 },
        { slotIndex: 2, slotKey: "rest_3", role: "snack", title: "Afternoon Snack", proteinPct: 15, carbsPct: 20, fatPct: 20 },
        { slotIndex: 3, slotKey: "rest_4", role: "dinner", title: "Dinner", proteinPct: 25, carbsPct: 20, fatPct: 20 },
        { slotIndex: 4, slotKey: "rest_5", role: "supper", title: "Supper (Ceia)", proteinPct: 15, carbsPct: 10, fatPct: 15 }
      ];
    }
    return [
      { slotIndex: 0, slotKey: "rest_1", role: "breakfast", title: "Breakfast", proteinPct: 15, carbsPct: 20, fatPct: 15 },
      { slotIndex: 1, slotKey: "rest_2", role: "snack", title: "Mid-Morning Snack", proteinPct: 15, carbsPct: 15, fatPct: 15 },
      { slotIndex: 2, slotKey: "rest_3", role: "lunch", title: "Lunch", proteinPct: 25, carbsPct: 25, fatPct: 25 },
      { slotIndex: 3, slotKey: "rest_4", role: "snack", title: "Afternoon Snack", proteinPct: 15, carbsPct: 15, fatPct: 15 },
      { slotIndex: 4, slotKey: "rest_5", role: "dinner", title: "Dinner", proteinPct: 20, carbsPct: 15, fatPct: 15 },
      { slotIndex: 5, slotKey: "rest_6", role: "supper", title: "Supper (Ceia)", proteinPct: 10, carbsPct: 10, fatPct: 15 }
    ];
  }

  // Training day schedules centered around pre_workout & post_workout carbs
  if (count === 2) {
    if (params.trainingTime === "morning") {
      return [
        { slotIndex: 0, slotKey: "m1", role: "post_workout", title: "Meal 1 · Post-Workout", proteinPct: 55, carbsPct: 60, fatPct: 45 },
        { slotIndex: 1, slotKey: "m2", role: "dinner", title: "Meal 2 · Dinner", proteinPct: 45, carbsPct: 40, fatPct: 55 }
      ];
    }
    if (params.trainingTime === "afternoon") {
      return [
        { slotIndex: 0, slotKey: "a1", role: "pre_workout", title: "Meal 1 · Pre-Workout", proteinPct: 50, carbsPct: 55, fatPct: 45 },
        { slotIndex: 1, slotKey: "a2", role: "post_workout", title: "Meal 2 · Post-Workout", proteinPct: 50, carbsPct: 45, fatPct: 55 }
      ];
    }
    return [
      { slotIndex: 0, slotKey: "e1", role: "pre_workout", title: "Meal 1 · Pre-Workout", proteinPct: 45, carbsPct: 45, fatPct: 55 },
      { slotIndex: 1, slotKey: "e2", role: "post_workout", title: "Meal 2 · Post-Workout", proteinPct: 55, carbsPct: 55, fatPct: 45 }
    ];
  }

  if (count === 3) {
    if (params.trainingTime === "morning") {
      return [
        { slotIndex: 0, slotKey: "m1", role: "pre_workout", title: "Breakfast · Pre-Workout", proteinPct: 30, carbsPct: 40, fatPct: 20 },
        { slotIndex: 1, slotKey: "m2", role: "post_workout", title: "Lunch · Post-Workout", proteinPct: 40, carbsPct: 40, fatPct: 30 },
        { slotIndex: 2, slotKey: "m3", role: "dinner", title: "Dinner", proteinPct: 30, carbsPct: 20, fatPct: 50 }
      ];
    }
    if (params.trainingTime === "afternoon") {
      return [
        { slotIndex: 0, slotKey: "a1", role: "breakfast", title: "Breakfast", proteinPct: 30, carbsPct: 25, fatPct: 40 },
        { slotIndex: 1, slotKey: "a2", role: "pre_workout", title: "Lunch · Pre-Workout", proteinPct: 35, carbsPct: 40, fatPct: 25 },
        { slotIndex: 2, slotKey: "a3", role: "post_workout", title: "Dinner · Post-Workout", proteinPct: 35, carbsPct: 35, fatPct: 35 }
      ];
    }
    return [
      { slotIndex: 0, slotKey: "e1", role: "breakfast", title: "Breakfast", proteinPct: 30, carbsPct: 25, fatPct: 40 },
      { slotIndex: 1, slotKey: "e2", role: "pre_workout", title: "Lunch · Pre-Workout", proteinPct: 35, carbsPct: 35, fatPct: 35 },
      { slotIndex: 2, slotKey: "e3", role: "post_workout", title: "Dinner · Post-Workout", proteinPct: 35, carbsPct: 40, fatPct: 25 }
    ];
  }

  if (count === 4) {
    if (params.trainingTime === "morning") {
      return [
        { slotIndex: 0, slotKey: "m1", role: "pre_workout", title: "Breakfast · Pre-Workout", proteinPct: 25, carbsPct: 30, fatPct: 15 },
        { slotIndex: 1, slotKey: "m2", role: "post_workout", title: "Mid-Day · Post-Workout", proteinPct: 30, carbsPct: 35, fatPct: 15 },
        { slotIndex: 2, slotKey: "m3", role: "snack", title: "Afternoon Snack", proteinPct: 20, carbsPct: 15, fatPct: 35 },
        { slotIndex: 3, slotKey: "m4", role: "dinner", title: "Dinner", proteinPct: 25, carbsPct: 20, fatPct: 35 }
      ];
    }
    if (params.trainingTime === "afternoon") {
      return [
        { slotIndex: 0, slotKey: "a1", role: "breakfast", title: "Breakfast", proteinPct: 25, carbsPct: 20, fatPct: 35 },
        { slotIndex: 1, slotKey: "a2", role: "pre_workout", title: "Lunch · Pre-Workout", proteinPct: 25, carbsPct: 35, fatPct: 15 },
        { slotIndex: 2, slotKey: "a3", role: "post_workout", title: "Afternoon · Post-Workout", proteinPct: 25, carbsPct: 30, fatPct: 15 },
        { slotIndex: 3, slotKey: "a4", role: "dinner", title: "Dinner", proteinPct: 25, carbsPct: 15, fatPct: 35 }
      ];
    }
    return [
      { slotIndex: 0, slotKey: "e1", role: "breakfast", title: "Breakfast", proteinPct: 25, carbsPct: 20, fatPct: 35 },
      { slotIndex: 1, slotKey: "e2", role: "lunch", title: "Lunch", proteinPct: 25, carbsPct: 20, fatPct: 35 },
      { slotIndex: 2, slotKey: "e3", role: "pre_workout", title: "Afternoon · Pre-Workout", proteinPct: 25, carbsPct: 30, fatPct: 15 },
      { slotIndex: 3, slotKey: "e4", role: "post_workout", title: "Dinner · Post-Workout", proteinPct: 25, carbsPct: 30, fatPct: 15 }
    ];
  }

  if (count === 5) {
    if (params.trainingTime === "morning") {
      return [
        { slotIndex: 0, slotKey: "m1", role: "pre_workout", title: "Breakfast · Pre-Workout", proteinPct: 20, carbsPct: 25, fatPct: 15 },
        { slotIndex: 1, slotKey: "m2", role: "post_workout", title: "Post-Workout Meal", proteinPct: 25, carbsPct: 30, fatPct: 15 },
        { slotIndex: 2, slotKey: "m3", role: "lunch", title: "Lunch", proteinPct: 20, carbsPct: 20, fatPct: 25 },
        { slotIndex: 3, slotKey: "m4", role: "dinner", title: "Dinner", proteinPct: 20, carbsPct: 15, fatPct: 25 },
        { slotIndex: 4, slotKey: "m5", role: "supper", title: "Supper (Ceia)", proteinPct: 15, carbsPct: 10, fatPct: 20 }
      ];
    }
    if (params.trainingTime === "afternoon") {
      return [
        { slotIndex: 0, slotKey: "a1", role: "breakfast", title: "Breakfast", proteinPct: 20, carbsPct: 20, fatPct: 25 },
        { slotIndex: 1, slotKey: "a2", role: "pre_workout", title: "Lunch · Pre-Workout", proteinPct: 25, carbsPct: 30, fatPct: 15 },
        { slotIndex: 2, slotKey: "a3", role: "post_workout", title: "Snack · Post-Workout", proteinPct: 20, carbsPct: 25, fatPct: 15 },
        { slotIndex: 3, slotKey: "a4", role: "dinner", title: "Dinner", proteinPct: 20, carbsPct: 15, fatPct: 25 },
        { slotIndex: 4, slotKey: "a5", role: "supper", title: "Supper (Ceia)", proteinPct: 15, carbsPct: 10, fatPct: 20 }
      ];
    }
    return [
      { slotIndex: 0, slotKey: "e1", role: "breakfast", title: "Breakfast", proteinPct: 20, carbsPct: 15, fatPct: 25 },
      { slotIndex: 1, slotKey: "e2", role: "lunch", title: "Lunch", proteinPct: 25, carbsPct: 20, fatPct: 25 },
      { slotIndex: 2, slotKey: "e3", role: "pre_workout", title: "Afternoon · Pre-Workout", proteinPct: 20, carbsPct: 25, fatPct: 15 },
      { slotIndex: 3, slotKey: "e4", role: "post_workout", title: "Dinner · Post-Workout", proteinPct: 20, carbsPct: 30, fatPct: 15 },
      { slotIndex: 4, slotKey: "e5", role: "supper", title: "Supper (Ceia)", proteinPct: 15, carbsPct: 10, fatPct: 20 }
    ];
  }

  // 6 meals/day
  if (params.trainingTime === "morning") {
    return [
      { slotIndex: 0, slotKey: "m1", role: "pre_workout", title: "Breakfast · Pre-Workout", proteinPct: 15, carbsPct: 25, fatPct: 10 },
      { slotIndex: 1, slotKey: "m2", role: "post_workout", title: "Mid-Morning · Post-Workout", proteinPct: 20, carbsPct: 25, fatPct: 15 },
      { slotIndex: 2, slotKey: "m3", role: "lunch", title: "Lunch", proteinPct: 20, carbsPct: 20, fatPct: 20 },
      { slotIndex: 3, slotKey: "m4", role: "snack", title: "Afternoon Snack", proteinPct: 15, carbsPct: 10, fatPct: 20 },
      { slotIndex: 4, slotKey: "m5", role: "dinner", title: "Dinner", proteinPct: 20, carbsPct: 15, fatPct: 20 },
      { slotIndex: 5, slotKey: "m6", role: "supper", title: "Supper (Ceia)", proteinPct: 10, carbsPct: 5, fatPct: 15 }
    ];
  }
  if (params.trainingTime === "afternoon") {
    return [
      { slotIndex: 0, slotKey: "a1", role: "breakfast", title: "Breakfast", proteinPct: 15, carbsPct: 15, fatPct: 20 },
      { slotIndex: 1, slotKey: "a2", role: "snack", title: "Mid-Morning Snack", proteinPct: 15, carbsPct: 15, fatPct: 20 },
      { slotIndex: 2, slotKey: "a3", role: "pre_workout", title: "Lunch · Pre-Workout", proteinPct: 20, carbsPct: 25, fatPct: 10 },
      { slotIndex: 3, slotKey: "a4", role: "post_workout", title: "Afternoon · Post-Workout", proteinPct: 20, carbsPct: 25, fatPct: 15 },
      { slotIndex: 4, slotKey: "a5", role: "dinner", title: "Dinner", proteinPct: 20, carbsPct: 15, fatPct: 20 },
      { slotIndex: 5, slotKey: "a6", role: "supper", title: "Supper (Ceia)", proteinPct: 10, carbsPct: 5, fatPct: 15 }
    ];
  }
  return [
    { slotIndex: 0, slotKey: "e1", role: "breakfast", title: "Breakfast", proteinPct: 15, carbsPct: 15, fatPct: 20 },
    { slotIndex: 1, slotKey: "e2", role: "lunch", title: "Lunch", proteinPct: 20, carbsPct: 20, fatPct: 20 },
    { slotIndex: 2, slotKey: "e3", role: "snack", title: "Mid-Afternoon Snack", proteinPct: 15, carbsPct: 10, fatPct: 20 },
    { slotIndex: 3, slotKey: "e4", role: "pre_workout", title: "Pre-Workout Meal", proteinPct: 20, carbsPct: 25, fatPct: 10 },
    { slotIndex: 4, slotKey: "e5", role: "post_workout", title: "Dinner · Post-Workout", proteinPct: 20, carbsPct: 25, fatPct: 15 },
    { slotIndex: 5, slotKey: "e6", role: "supper", title: "Supper (Ceia)", proteinPct: 10, carbsPct: 5, fatPct: 15 }
  ];
}

export interface StructuredMealFoodItem {
  itemKey: string;
  category: ExchangeCategory;
  food: ExchangeFood;
  grams: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  isSwapped: boolean;
  alternatives: ExchangeFood[];
}

export interface StructuredMealSlot {
  slotIndex: number;
  slotKey: string;
  role: MealSlotRole;
  title: string;
  proteinPct: number;
  carbsPct: number;
  fatPct: number;
  targetCalories: number;
  targetProteinG: number;
  targetCarbsG: number;
  targetFatG: number;
  actualCalories: number;
  actualProteinG: number;
  actualCarbsG: number;
  actualFatG: number;
  swapCountUsed: number;
  maxSwapsAllowed: number;
  items: StructuredMealFoodItem[];
}

export interface StructuredDailyDiet {
  dayType: "training" | "rest";
  trainingTime: TrainingTimeWindow;
  mealsPerDay: number;
  totalCalories: number;
  totalProteinG: number;
  totalCarbsG: number;
  totalFatG: number;
  meals: StructuredMealSlot[];
}

function pickDefaultFood(
  category: ExchangeCategory,
  role: MealSlotRole,
  eligible: ExchangeFood[]
): ExchangeFood | null {
  const inCategory = eligible.filter((f) => f.category === category);
  if (inCategory.length === 0) return null;

  const isLightSlot = role === "breakfast" || role === "snack" || role === "supper";
  const preferenceOrder: Record<ExchangeCategory, string[]> = {
    protein: isLightSlot
      ? ["ex_skyr", "ex_eggs", "ex_egg_whites", "ex_tofu", "ex_chicken_breast", "ex_tuna_canned"]
      : ["ex_chicken_breast", "ex_turkey_breast", "ex_hake_fish", "ex_lean_beef", "ex_tofu", "ex_seitan"],
    carbs: isLightSlot
      ? ["ex_oats_dry", "ex_bread", "ex_rice_cooked", "ex_potato_boiled"]
      : ["ex_rice_cooked", "ex_potato_boiled", "ex_pasta_cooked", "ex_sweet_potato", "ex_quinoa_cooked", "ex_bread"],
    fat: isLightSlot
      ? ["ex_mixed_nuts", "ex_peanut_butter", "ex_avocado", "ex_olive_oil"]
      : ["ex_olive_oil", "ex_avocado", "ex_mixed_nuts", "ex_peanut_butter"],
    fruit: role === "pre_workout" || role === "breakfast"
      ? ["ex_banana", "ex_berries", "ex_apple", "ex_kiwi"]
      : ["ex_berries", "ex_apple", "ex_kiwi", "ex_banana"]
  };

  for (const preferredId of preferenceOrder[category]) {
    const match = inCategory.find((f) => f.id === preferredId);
    if (match) return match;
  }
  return inCategory[0];
}

export function generateStructuredDailyDiet(params: {
  profile: NutritionProfile;
  targetCalories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  dayType?: "training" | "rest";
  swaps?: Record<string, string>;
}): StructuredDailyDiet {
  const dayType = params.dayType ?? "training";
  const trainingTime = params.profile.trainingTime ?? "evening";
  const eligible = FOOD_EXCHANGE_DATABASE.filter((f) => isFoodEligibleForProfile(f, params.profile));
  const schedule = buildMealDistributionSchedule({
    mealsPerDay: params.profile.mealsPerDay,
    trainingTime,
    dayType
  });

  const swapsMap = params.swaps ?? {};
  const MAX_SWAPS_PER_MEAL = 2;

  const meals: StructuredMealSlot[] = schedule.map((slot) => {
    const slotProtein = Math.round((params.proteinG * slot.proteinPct) / 100);
    const slotCarbs = Math.round((params.carbsG * slot.carbsPct) / 100);
    const slotFat = Math.round((params.fatG * slot.fatPct) / 100);
    const slotKcal = Math.round(slotProtein * 4 + slotCarbs * 4 + slotFat * 9);

    const includeFruit = slot.role === "breakfast" || slot.role === "pre_workout" || slot.role === "snack";
    const fruitTargetCarbs = includeFruit ? Math.min(25, Math.round(slotCarbs * 0.3)) : 0;
    const starchTargetCarbs = Math.max(0, slotCarbs - fruitTargetCarbs);

    const slotSwaps: string[] = [];
    const buildItem = (
      category: ExchangeCategory,
      macroTarget: number
    ): StructuredMealFoodItem | null => {
      const baseFood = pickDefaultFood(category, slot.role, eligible);
      if (!baseFood || macroTarget <= 2) return null;

      const itemKey = `${slot.slotKey}:${category}`;
      const chosenSwapId = swapsMap[itemKey];
      const swappedFood =
        chosenSwapId && slotSwaps.length < MAX_SWAPS_PER_MEAL
          ? eligible.find((f) => f.id === chosenSwapId && f.category === category)
          : undefined;

      // Portion calculation from macro target of this meal
      const baseMacroDensity =
        category === "protein"
          ? baseFood.proteinPer100g
          : category === "carbs" || category === "fruit"
          ? baseFood.carbsPer100g
          : baseFood.fatPer100g;

      const baseGramsRaw = (macroTarget / Math.max(1, baseMacroDensity)) * 100;
      const baseGrams = Math.max(
        baseFood.minGrams,
        Math.min(baseFood.maxGrams, roundToStep(baseGramsRaw, baseFood.stepGrams))
      );

      let activeFood = baseFood;
      let activeMacros = computeFoodPortionMacros(baseFood, baseGrams);
      let isSwapped = false;

      if (swappedFood && swappedFood.id !== baseFood.id) {
        const eq = calculateMacroEquivalentSwap(baseFood.id, baseGrams, swappedFood.id);
        if (eq) {
          activeFood = eq.food;
          activeMacros = {
            grams: eq.grams,
            calories: eq.calories,
            proteinG: eq.proteinG,
            carbsG: eq.carbsG,
            fatG: eq.fatG
          };
          isSwapped = true;
          slotSwaps.push(itemKey);
        }
      }

      const alternatives = eligible.filter(
        (f) => f.category === category && f.id !== activeFood.id
      );

      return {
        itemKey,
        category,
        food: activeFood,
        grams: activeMacros.grams,
        calories: activeMacros.calories,
        proteinG: activeMacros.proteinG,
        carbsG: activeMacros.carbsG,
        fatG: activeMacros.fatG,
        isSwapped,
        alternatives
      };
    };

    const items: StructuredMealFoodItem[] = [];
    const proteinItem = buildItem("protein", slotProtein);
    if (proteinItem) items.push(proteinItem);

    // Subtract incidental carbs/fat already supplied by protein (e.g. skyr/tofu/eggs/salmon)
    const remainingCarbsAfterProtein = Math.max(0, starchTargetCarbs - (proteinItem?.carbsG ?? 0));
    const remainingFatAfterProtein = Math.max(0, slotFat - (proteinItem?.fatG ?? 0));

    const carbItem = buildItem("carbs", remainingCarbsAfterProtein);
    if (carbItem) items.push(carbItem);

    const fruitItem = includeFruit ? buildItem("fruit", fruitTargetCarbs) : null;
    if (fruitItem) items.push(fruitItem);

    const remainingFatAfterAll = Math.max(
      0,
      remainingFatAfterProtein - (carbItem?.fatG ?? 0) - (fruitItem?.fatG ?? 0)
    );
    // Avoid inflating tiny fat remainders (< 3g) to a full minGrams portion
    const fatItem = remainingFatAfterAll >= 3 ? buildItem("fat", remainingFatAfterAll) : null;
    if (fatItem) items.push(fatItem);

    const actualCalories = items.reduce((s, i) => s + i.calories, 0);
    const actualProteinG = Math.round(items.reduce((s, i) => s + i.proteinG, 0));
    const actualCarbsG = Math.round(items.reduce((s, i) => s + i.carbsG, 0));
    const actualFatG = Math.round(items.reduce((s, i) => s + i.fatG, 0));

    return {
      ...slot,
      targetCalories: slotKcal,
      targetProteinG: slotProtein,
      targetCarbsG: slotCarbs,
      targetFatG: slotFat,
      actualCalories,
      actualProteinG,
      actualCarbsG,
      actualFatG,
      swapCountUsed: slotSwaps.length,
      maxSwapsAllowed: MAX_SWAPS_PER_MEAL,
      items
    };
  });

  // Deterministic daily calibration pass so rounding/clamping/swaps still meet daily targets cleanly
  const updateItemGrams = (item: StructuredMealFoodItem, nextGrams: number) => {
    const clamped = Math.max(
      item.food.minGrams,
      Math.min(item.food.maxGrams, roundToStep(nextGrams, item.food.stepGrams))
    );
    const macros = computeFoodPortionMacros(item.food, clamped);
    item.grams = macros.grams;
    item.calories = macros.calories;
    item.proteinG = macros.proteinG;
    item.carbsG = macros.carbsG;
    item.fatG = macros.fatG;
  };

  const recomputeMealTotals = (meal: StructuredMealSlot) => {
    meal.actualCalories = meal.items.reduce((s, i) => s + i.calories, 0);
    meal.actualProteinG = Math.round(meal.items.reduce((s, i) => s + i.proteinG, 0));
    meal.actualCarbsG = Math.round(meal.items.reduce((s, i) => s + i.carbsG, 0));
    meal.actualFatG = Math.round(meal.items.reduce((s, i) => s + i.fatG, 0));
  };

  const sumTotals = () => ({
    calories: meals.reduce((s, m) => s + m.items.reduce((ms, i) => ms + i.calories, 0), 0),
    proteinG: meals.reduce((s, m) => s + m.items.reduce((ms, i) => ms + i.proteinG, 0), 0),
    carbsG: meals.reduce((s, m) => s + m.items.reduce((ms, i) => ms + i.carbsG, 0), 0),
    fatG: meals.reduce((s, m) => s + m.items.reduce((ms, i) => ms + i.fatG, 0), 0)
  });

  const adjustCategory = (
    category: ExchangeCategory,
    deltaMacro: number,
    macroDensity: (f: ExchangeFood) => number
  ) => {
    if (Math.abs(deltaMacro) < 2) return;
    const candidates = meals
      .flatMap((m) => m.items)
      .filter((i) => i.category === category && macroDensity(i.food) > 0);
    if (candidates.length === 0) return;

    // Prefer unswapped items first, fall back to all items in category if all are swapped
    const preferred = candidates.filter((i) => !i.isSwapped);
    const pool = preferred.length > 0 ? preferred : candidates;
    const perItemMacro = deltaMacro / pool.length;
    for (const item of pool) {
      const density = macroDensity(item.food);
      const deltaGrams = (perItemMacro / density) * 100;
      updateItemGrams(item, item.grams + deltaGrams);
    }
  };

  // Pass 1: align protein
  const afterInit = sumTotals();
  adjustCategory("protein", params.proteinG - afterInit.proteinG, (f) => f.proteinPer100g);

  // Pass 2: align fat
  const afterProt = sumTotals();
  adjustCategory("fat", params.fatG - afterProt.fatG, (f) => f.fatPer100g);

  // Pass 3: align carbs & calories
  const afterFat = sumTotals();
  const carbCalorieGap = (params.targetCalories - afterFat.calories) / 4;
  const carbMacroGap = params.carbsG - afterFat.carbsG;
  // Use the calorie-balanced carb delta so totalCalories stays tight even when protein/fat had incidental calories
  const blendedCarbDelta = Math.abs(carbCalorieGap - carbMacroGap) <= 15 ? carbCalorieGap : (carbCalorieGap + carbMacroGap) / 2;
  adjustCategory("carbs", blendedCarbDelta, (f) => f.carbsPer100g);

  for (const meal of meals) {
    recomputeMealTotals(meal);
  }

  return {
    dayType,
    trainingTime,
    mealsPerDay: schedule.length,
    totalCalories: meals.reduce((s, m) => s + m.actualCalories, 0),
    totalProteinG: meals.reduce((s, m) => s + m.actualProteinG, 0),
    totalCarbsG: meals.reduce((s, m) => s + m.actualCarbsG, 0),
    totalFatG: meals.reduce((s, m) => s + m.actualFatG, 0),
    meals
  };
}
