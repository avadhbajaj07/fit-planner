import {
  MealRecipe,
  NutritionProfile,
  PlannedDailyNutrition,
  AllergenType
} from "./types";
import { normalizeIngredientText, resolveIngredientAlias } from "./ingredientAliases";
import { MEAL_DATABASE } from "./database";

/**
 * Pure, deterministic hard filtering of meals.
 * Enforces zero-tolerance allergen exclusion and diet compatibility.
 */
export function filterEligibleMeals(
  allMeals: MealRecipe[] = MEAL_DATABASE,
  profile: NutritionProfile
): MealRecipe[] {
  const activeAllergens = (profile.allergens || []).filter(
    (a) => a !== "none"
  ) as AllergenType[];
  const customAllergens = activeAllergens.includes("other")
    ? (profile.otherAllergenText ?? "").split(/[,;]+/).map(resolveIngredientAlias).filter(Boolean)
    : [];

  const dislikedLower = [
    ...(profile.dislikedFoods || []),
    ...(profile.excludedIngredients || [])
  ].map(resolveIngredientAlias);

  return allMeals.filter((meal) => {
    const ingredients = normalizeIngredientText(meal.ingredients.map(({ name }) => name).join(" "));
    if (customAllergens.some((name) => ingredients.includes(name))) return false;
    // 1. HARD ALLERGEN EXCLUSION RULE
    const hasViolatedAllergen = activeAllergens.some((userAllergen) =>
      meal.allergens.includes(userAllergen)
    );
    if (hasViolatedAllergen) {
      return false;
    }

    // 2. DIET TYPE FILTERING
    if (profile.dietType === "vegan") {
      if (!meal.dietaryTags.includes("vegan")) return false;
    } else if (profile.dietType === "vegetarian") {
      if (!meal.dietaryTags.includes("vegetarian") && !meal.dietaryTags.includes("vegan")) {
        return false;
      }
    } else if (profile.dietType === "pescatarian") {
      if (
        !meal.dietaryTags.includes("pescatarian") &&
        !meal.dietaryTags.includes("vegetarian") &&
        !meal.dietaryTags.includes("vegan")
      ) {
        return false;
      }
    }

    // 3. DISLIKED FOODS FILTERING
    if (dislikedLower.length > 0) {
      const mealText = normalizeIngredientText(
        meal.name +
        " " +
        meal.description +
        " " +
        meal.ingredients.map((i) => i.name).join(" ")
      );

      const containsDisliked = dislikedLower.some(
        (disliked) => disliked.length > 2 && mealText.includes(disliked)
      );
      if (containsDisliked) {
        return false;
      }
    }

    return true;
  });
}

export interface DailyMealTargets {
  calories: number;
  proteinG: number;
  carbsG?: number;
  fatG?: number;
}

const schedules: Record<NutritionProfile["mealsPerDay"], MealRecipe["category"][]> = {
  2: ["lunch", "dinner"],
  3: ["breakfast", "lunch", "dinner"],
  4: ["breakfast", "lunch", "snack", "dinner"],
  5: ["breakfast", "snack", "lunch", "snack", "dinner"],
  6: ["breakfast", "snack", "lunch", "snack", "dinner", "snack"],
};

export function localMealDate(now = new Date()) {
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((value) => String(value).padStart(2, "0")).join("-");
}

function preferenceScore(meal: MealRecipe, profile: NutritionProfile, date: string) {
  const recipeText = normalizeIngredientText([meal.name, meal.description, ...meal.ingredients.map(({ name }) => name)].join(" "));
  const preferences = new Set(
    [...(profile.likedFoods ?? []), ...(profile.preferredIngredients ?? []), ...(profile.cuisinePreferences ?? [])]
      .map(resolveIngredientAlias).filter(Boolean)
  );
  const matches = [...preferences].filter((value) => recipeText.includes(value)).length;
  const isNonVegetarian = meal.dietaryTags.includes("non_vegetarian") || meal.dietaryTags.includes("pescatarian");
  const dietMatch = profile.dietType === "non_vegetarian" && isNonVegetarian ? 0.08 : 0;
  let seed = 2166136261;
  for (const char of `${date}:${meal.id}`) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
  return Math.min(matches, 3) * 0.035 + dietMatch + ((seed >>> 0) / 4294967296) * 0.06;
}

export function mealTargetDistance(calories: number, proteinG: number, targets: DailyMealTargets | null) {
  if (!targets) return 0;
  const calorieDistance = Math.abs(calories - targets.calories) / Math.max(1, targets.calories);
  const proteinShortfall = Math.max(0, targets.proteinG - proteinG) / Math.max(1, targets.proteinG);
  return calorieDistance + proteinShortfall;
}

/** Selects a whole day from the eligible, first-party catalog using one serving per meal. */
export function generateDailyMealPlan(
  profile: NutritionProfile,
  dateStr = localMealDate(),
  targets: DailyMealTargets | null = null
): PlannedDailyNutrition {
  const eligible = filterEligibleMeals(MEAL_DATABASE, profile);
  const slots = (schedules[profile.mealsPerDay] ?? schedules[3])
    .map((category) => eligible.filter((meal) => meal.category === category))
    .filter((options) => options.length > 0);
  const scores = new Map(eligible.map((meal) => [meal.id, preferenceScore(meal, profile, dateStr)]));
  let selectedMeals: MealRecipe[] = [];
  let bestScore = Infinity;
  const current: MealRecipe[] = [];

  function choose(slot: number, calories: number, proteinG: number, preference: number) {
    if (slot === slots.length) {
      const score = mealTargetDistance(calories, proteinG, targets) - preference;
      if (score < bestScore) {
        bestScore = score;
        selectedMeals = [...current];
      }
      return;
    }

    const available = slots[slot].filter((meal) => !current.includes(meal));
    // A five-meal schedule repeats the snack only if just one is eligible.
    for (const meal of available.length ? available : slots[slot]) {
      current.push(meal);
      choose(slot + 1, calories + meal.calories, proteinG + meal.proteinG, preference + (scores.get(meal.id) ?? 0));
      current.pop();
    }
  }

  choose(0, 0, 0, 0);

  // When calorie/macro targets are provided, scale each meal's serving multiplier cleanly (0.5x–2.5x in 0.25x steps)
  if (targets && targets.calories > 0 && selectedMeals.length > 0) {
    const rawTotalKcal = selectedMeals.reduce((acc, m) => acc + m.calories, 0);
    if (rawTotalKcal > 0) {
      const idealScale = targets.calories / rawTotalKcal;
      const clampedScale = Math.max(0.5, Math.min(2.5, Math.round(idealScale * 4) / 4));
      if (Math.abs(clampedScale - 1) >= 0.25) {
        selectedMeals = selectedMeals.map((meal) => ({
          ...meal,
          calories: Math.round(meal.calories * clampedScale),
          proteinG: Math.round(meal.proteinG * clampedScale),
          carbsG: Math.round(meal.carbsG * clampedScale),
          fatG: Math.round(meal.fatG * clampedScale),
          ingredients: meal.ingredients.map((ing) => ({
            ...ing,
            quantity: `${ing.quantity} (×${clampedScale})`
          }))
        }));
      }
    }
  }

  // Aggregate totals
  const totalCalories = selectedMeals.reduce((acc, m) => acc + m.calories, 0);
  const totalProteinG = selectedMeals.reduce((acc, m) => acc + m.proteinG, 0);
  const totalCarbsG = selectedMeals.reduce((acc, m) => acc + m.carbsG, 0);
  const totalFatG = selectedMeals.reduce((acc, m) => acc + m.fatG, 0);

  const reviewerNotice =
    "General Athletic Guidance Notice: Nutrition targets and meal templates are calculated as general health guidance and do not constitute certified medical dietetics. Consult a licensed registered dietitian for clinical prescription.";

  return {
    date: dateStr,
    meals: selectedMeals,
    totalCalories,
    totalProteinG,
    totalCarbsG,
    totalFatG,
    reviewerNotice
  };
}
