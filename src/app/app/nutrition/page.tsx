"use client";

import { useCatalogTranslation } from "@/lib/i18n/useCatalogTranslation";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import React, { useState, useEffect, useRef } from "react";
import {
  Apple,
  ShieldCheck,
  ShieldAlert,
  Clock,
  Sparkles,
  ChevronRight,
  CheckCircle2,
  SlidersHorizontal,
  X,
  Info,
  Layers,
  UtensilsCrossed,
  RotateCcw
} from "lucide-react";
import { FocusCredit } from "@/components/nutrition/FocusCredit";
import { MealPhoto } from "@/components/nutrition/MealPhoto";
import { IosNavBar } from "@/components/layout/IosNavBar";
import {
  DietType,
  AllergenType,
  NutritionProfile,
  MealRecipe,
  LibraryRecipe,
  PlannedDailyNutrition,
  TrainingTimeWindow
} from "@/lib/nutrition/types";
import { MEAL_DATABASE } from "@/lib/nutrition/database";
import { filterEligibleMeals, generateDailyMealPlan, mealTargetDistance, type DailyMealTargets } from "@/lib/nutrition/filterEngine";
import { calculateMifflinStJeorNutrition, type MifflinStJeorResult } from "@/lib/nutrition/mifflinStJeor";
import type { SupplementProfileInput } from "@/lib/nutrition/supplements";
import { loadSavedAssessmentProgress } from "@/lib/assessment/storage";
import { AssessmentAnswers } from "@/lib/engine/types";
import { useAuth } from "@/lib/auth/authContext";
import { dbClient as supabase } from "@/lib/db/browserClient";
import { FoodLibraryBrowser } from "@/components/nutrition/FoodLibraryBrowser";
import { StructuredMealPlanCard } from "@/components/nutrition/StructuredMealPlanCard";
import { SupplementsAdvisorCard } from "@/components/nutrition/SupplementsAdvisorCard";

const NUTRITION_STORAGE_KEY = "fit_planner_nutrition_profile";

function withMeals(plan: PlannedDailyNutrition, meals: MealRecipe[]): PlannedDailyNutrition {
  return {
    ...plan,
    meals,
    totalCalories: meals.reduce((sum, meal) => sum + meal.calories, 0),
    totalProteinG: meals.reduce((sum, meal) => sum + meal.proteinG, 0),
    totalCarbsG: meals.reduce((sum, meal) => sum + meal.carbsG, 0),
    totalFatG: meals.reduce((sum, meal) => sum + meal.fatG, 0),
  };
}

function assessmentMifflinResult(
  assessment: AssessmentAnswers | null,
  manualOffsetKcal = 0
): MifflinStJeorResult | null {
  const kg = assessment?.weightKg;
  if (!kg || !Number.isFinite(kg) || kg <= 0 || !assessment?.goal || (assessment.age !== undefined && assessment.age < 18)) {
    return null;
  }
  return calculateMifflinStJeorNutrition({
    gender: assessment.gender,
    age: assessment.age || 28,
    heightCm: assessment.heightCm || 175,
    weightKg: kg,
    targetWeightKg: assessment.targetWeightKg,
    activityLevel: assessment.dailyActivity,
    goal: assessment.goal,
    manualCalorieOffsetKcal: manualOffsetKcal
  });
}

function assessmentTargets(
  assessment: AssessmentAnswers | null,
  manualOffsetKcal = 0
): DailyMealTargets | null {
  const res = assessmentMifflinResult(assessment, manualOffsetKcal);
  if (!res) return null;
  return {
    calories: res.targetCalories,
    proteinG: res.proteinG,
    carbsG: res.carbsG,
    fatG: res.fatG
  };
}

function loadDailyPlan(profile: NutritionProfile, storageKey: string, targets: DailyMealTargets | null): PlannedDailyNutrition {
  const plan = generateDailyMealPlan(profile, undefined, targets);
  try {
    const saved = JSON.parse(localStorage.getItem(`${storageKey}_meals_${plan.date}`) ?? "null");
    if (!Array.isArray(saved)) return plan;
    const eligible = filterEligibleMeals(MEAL_DATABASE, profile);
    const meals = plan.meals.map((meal, slot) =>
      eligible.find((candidate) => candidate.id === saved[slot] && candidate.category === meal.category) ?? meal
    );
    return withMeals(plan, meals);
  } catch {
    return plan;
  }
}

export default function NutritionPage() {
  const { t, currentLanguage } = useLanguage();
  const translateRecipe = useCatalogTranslation("recipes");
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<"plan" | "library">("plan");
  const [profile, setProfile] = useState<NutritionProfile>({
    dietType: "flexible",
    allergens: ["none"],
    otherAllergenText: "",
    dislikedFoods: [],
    likedFoods: [],
    preferredIngredients: [],
    excludedIngredients: [],
    cuisinePreferences: [],
    mealsPerDay: 3,
    trainingTime: "evening",
    reviewerStatus: "general_guidance"
  });

  const [assessment, setAssessment] = useState<AssessmentAnswers | null>(null);
  const [manualOffsetKcal, setManualOffsetKcal] = useState(0);
  const [foodSwaps, setFoodSwaps] = useState<Record<string, string>>({});
  const [supplementProfile, setSupplementProfile] = useState<SupplementProfileInput | null>(null);
  const [snapshotStatus, setSnapshotStatus] = useState<string>("");
  const [saveError, setSaveError] = useState("");
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isConfiguring, setIsConfiguring] = useState(false);
  const [dislikedInput, setDislikedInput] = useState("");
  const [quickDislikeInput, setQuickDislikeInput] = useState("");
  const [likedInput, setLikedInput] = useState("");
  const [cuisineInput, setCuisineInput] = useState("");
  const [dailyPlan, setDailyPlan] = useState<PlannedDailyNutrition | null>(null);
  const [selectedMeal, setSelectedMeal] = useState<LibraryRecipe | null>(null);
  const recipeDialog = useRef<HTMLDialogElement>(null);
  const [showOriginalRecipe, setShowOriginalRecipe] = useState(false);
  const recipeText = showOriginalRecipe ? (source: string) => source : translateRecipe;

  useEffect(() => {
    const dialog = recipeDialog.current;
    if (selectedMeal && dialog && !dialog.open) dialog.showModal();
  }, [selectedMeal]);

  const [completedMeals, setCompletedMeals] = useState<Record<string, boolean>>({});

  const storageKey = user ? `${NUTRITION_STORAGE_KEY}_${user.id}` : NUTRITION_STORAGE_KEY;

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const savedAssessment = loadSavedAssessmentProgress();
        const assessmentAnswers = savedAssessment ?? {};
        let storedOffset = 0;
        try {
          const rawOffset = localStorage.getItem(`${storageKey}_calorie_offset`);
          if (rawOffset && Number.isFinite(Number(rawOffset))) {
            storedOffset = Number(rawOffset);
          }
        } catch {}
        if (supabase && user && !user.isDemoAccount) {
          const { data: latestPlanRow } = await supabase
            .from("calorie_plan_history")
            .select("adjustment_delta_kcal")
            .eq("user_id", user.id)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          if (latestPlanRow && typeof latestPlanRow.adjustment_delta_kcal === "number") {
            // Note: stored total offset can also be maintained in localStorage or computed cleanly
          }
        }
        if (active) {
          setAssessment(savedAssessment);
          setManualOffsetKcal(storedOffset);
        }

          try {
            const rawSwaps = localStorage.getItem(`${storageKey}_food_swaps`);
            if (rawSwaps) setFoodSwaps(JSON.parse(rawSwaps));
          } catch {}
          try {
            const rawSupp = localStorage.getItem(`${storageKey}_supplement_profile`);
            if (rawSupp) setSupplementProfile(JSON.parse(rawSupp));
          } catch {}

        // 1. Check Supabase member_nutrition_preferences first
        if (supabase && user && !user.isDemoAccount) {
          const { data: row } = await supabase
            .from("member_nutrition_preferences")
            .select("*")
            .eq("user_id", user.id)
            .maybeSingle();

          if (row && active) {
            const synced: NutritionProfile = {
              dietType: (row.diet_type as DietType) || "flexible",
              allergens: row.allergens?.length ? row.allergens : ["none"],
              otherAllergenText: localStorage.getItem(`${storageKey}_other_allergens`) ?? "",
              dislikedFoods: row.disliked_foods || [],
              likedFoods: row.liked_foods || [],
              preferredIngredients: row.preferred_ingredients || [],
              excludedIngredients: row.excluded_ingredients || [],
              cuisinePreferences: row.cuisine_preferences || [],
              mealsPerDay: (row.meals_per_day as 2 | 3 | 4 | 5 | 6) || 3,
              trainingTime: (row.training_time as TrainingTimeWindow) || assessmentAnswers.trainingTime || "evening",
              reviewerStatus: "general_guidance"
            };
            if (row.food_swaps_json) {
              const parsedSwaps =
                typeof row.food_swaps_json === "string"
                  ? JSON.parse(row.food_swaps_json)
                  : row.food_swaps_json;
              if (parsedSwaps && typeof parsedSwaps === "object" && !Array.isArray(parsedSwaps)) {
                setFoodSwaps(parsedSwaps as Record<string, string>);
              }
            }
            if (row.supplement_profile_json) {
              const parsedSupp =
                typeof row.supplement_profile_json === "string"
                  ? JSON.parse(row.supplement_profile_json)
                  : row.supplement_profile_json;
              if (parsedSupp && typeof parsedSupp === "object" && !Array.isArray(parsedSupp)) {
                setSupplementProfile(parsedSupp as SupplementProfileInput);
              }
            }
            setProfile(synced);
            setDailyPlan(loadDailyPlan(synced, storageKey, assessmentTargets(assessmentAnswers)));
            return;
          }
        }

        const stored = localStorage.getItem(storageKey);
        if (stored && active) {
          const parsed: NutritionProfile = JSON.parse(stored);
          setProfile({ ...parsed, trainingTime: parsed.trainingTime || assessmentAnswers.trainingTime || "evening" });
          setDailyPlan(loadDailyPlan(parsed, storageKey, assessmentTargets(assessmentAnswers)));
        } else if (active) {
          const mappedDiet: DietType = (assessmentAnswers.dietType as DietType) || "flexible";
          const mappedAllergens: AllergenType[] =
            assessmentAnswers.foodIntolerances?.flatMap((item): AllergenType[] =>
              item === "lactose" ? ["dairy"] : item === "not_sure" ? [] : [item]
            ) ?? ["none"];
          const mappedDisliked: string[] = assessmentAnswers.dislikedFoodsText
            ? assessmentAnswers.dislikedFoodsText.split(",").map((s) => s.trim()).filter(Boolean)
            : [];
          const rawMeals = assessmentAnswers.mealsPerDay === "5_plus" ? 5 : Number(assessmentAnswers.mealsPerDay);
          const mappedMealsCount: 2 | 3 | 4 | 5 | 6 =
            rawMeals === 2 || rawMeals === 3 || rawMeals === 4 || rawMeals === 5 || rawMeals === 6 ? rawMeals : 3;

          const syncedProfile: NutritionProfile = {
            dietType: mappedDiet,
            allergens: mappedAllergens,
            dislikedFoods: mappedDisliked,
            likedFoods: [],
            preferredIngredients: [],
            excludedIngredients: [],
            cuisinePreferences: [],
            mealsPerDay: mappedMealsCount,
            trainingTime: assessmentAnswers.trainingTime || "evening",
            reviewerStatus: "general_guidance"
          };
          setProfile(syncedProfile);
          setDailyPlan(loadDailyPlan(syncedProfile, storageKey, assessmentTargets(assessmentAnswers)));
        }
      } catch (e) {
        console.error("Failed to load nutrition profile", e);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [user, storageKey]);

  const persistNutritionPreferences = async (
    nextProfile: NutritionProfile,
    nextSwaps: Record<string, string> = foodSwaps,
    nextSupp: SupplementProfileInput | null = supplementProfile
  ) => {
    if (!supabase || !user || user.isDemoAccount) return;
    const { error } = await supabase.from("member_nutrition_preferences").upsert(
      {
        user_id: user.id,
        diet_type: nextProfile.dietType,
        allergens: nextProfile.allergens,
        disliked_foods: nextProfile.dislikedFoods,
        liked_foods: nextProfile.likedFoods || [],
        preferred_ingredients: nextProfile.preferredIngredients || [],
        excluded_ingredients: nextProfile.excludedIngredients || [],
        cuisine_preferences: nextProfile.cuisinePreferences || [],
        meals_per_day: nextProfile.mealsPerDay,
        training_time: nextProfile.trainingTime || "evening",
        food_swaps_json: nextSwaps,
        supplement_profile_json: nextSupp,
        updated_at: new Date().toISOString()
      },
      { onConflict: "user_id" }
    );
    if (error) throw error;
  };

  const saveProfile = async (
    updated: NutritionProfile,
    nextSwapsOverride?: Record<string, string>
  ) => {
    if (isSavingProfile) return false;
    setSaveError("");
    setIsSavingProfile(true);
    const activeSwaps = nextSwapsOverride ?? foodSwaps;
    try {
      await persistNutritionPreferences(updated, activeSwaps, supplementProfile);
      setProfile(updated);
      try {
        localStorage.setItem(storageKey, JSON.stringify(updated));
        localStorage.setItem(`${storageKey}_other_allergens`, updated.otherAllergenText ?? "");
      } catch {}
      setDailyPlan(loadDailyPlan(updated, storageKey, assessmentTargets(assessment)));
      setCompletedMeals({});
      setIsConfiguring(false);
      return true;
    } catch (error) {
      console.error("Nutrition preferences save failed", error);
      setSaveError("Could not save your nutrition preferences. Please try again.");
      return false;
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleAppendQuickDislike = async (e: React.FormEvent) => {
    e.preventDefault();
    const item = quickDislikeInput.trim();
    if (!item) return;
    if (profile.dislikedFoods.some((d) => d.toLowerCase() === item.toLowerCase())) {
      setQuickDislikeInput("");
      return;
    }
    const updated: NutritionProfile = {
      ...profile,
      dislikedFoods: [...profile.dislikedFoods, item]
    };
    if (await saveProfile(updated)) setQuickDislikeInput("");
  };

  const handleToggleAllergen = (a: AllergenType) => {
    if (a === "none") {
      setProfile({ ...profile, allergens: ["none"] });
      return;
    }
    const withoutNone = (profile.allergens || []).filter((x) => x !== "none");
    if (withoutNone.includes(a)) {
      const next = withoutNone.filter((x) => x !== a);
      setProfile({
        ...profile,
        allergens: next.length === 0 ? ["none"] : next
      });
    } else {
      setProfile({
        ...profile,
        allergens: [...withoutNone, a]
      });
    }
  };

  const handleAddDisliked = (e: React.KeyboardEvent | React.MouseEvent) => {
    if ("key" in e && e.key !== "Enter") return;
    e.preventDefault();
    const item = dislikedInput.trim();
    if (!item) return;
    if (!profile.dislikedFoods.includes(item)) {
      setProfile({
        ...profile,
        dislikedFoods: [...profile.dislikedFoods, item]
      });
    }
    setDislikedInput("");
  };

  const handleRemoveDisliked = (item: string) => {
    setProfile({
      ...profile,
      dislikedFoods: profile.dislikedFoods.filter((f) => f !== item)
    });
  };

  const eligibleMeals = filterEligibleMeals(MEAL_DATABASE, profile);
  const mifflinNutrition = assessmentMifflinResult(assessment, manualOffsetKcal);
  const targets = assessmentTargets(assessment, manualOffsetKcal);

  const handleSaveCalorieSnapshot = async () => {
    if (!mifflinNutrition || !dailyPlan) return;
    const entry = {
      id: `${dailyPlan.date}-${Date.now()}`,
      recordedAt: new Date().toISOString(),
      bmr: mifflinNutrition.bmr,
      tdee: mifflinNutrition.tdee,
      activityFactor: mifflinNutrition.activityFactor,
      targetCalories: mifflinNutrition.targetCalories,
      proteinG: mifflinNutrition.proteinG,
      fatG: mifflinNutrition.fatG,
      carbsG: mifflinNutrition.carbsG,
      goal: mifflinNutrition.goal,
      adjustmentDeltaKcal: manualOffsetKcal,
      mealIds: dailyPlan.meals.map((m) => m.id)
    };
    try {
      const historyKey = `${storageKey}_calorie_plan_history`;
      const prev = JSON.parse(localStorage.getItem(historyKey) || "[]");
      localStorage.setItem(historyKey, JSON.stringify([entry, ...(Array.isArray(prev) ? prev : [])].slice(0, 30)));
      if (supabase && user && !user.isDemoAccount) {
        await supabase.from("calorie_plan_history").insert({
          user_id: user.id,
          bmr: mifflinNutrition.bmr,
          tdee: mifflinNutrition.tdee,
          activity_factor: mifflinNutrition.activityFactor,
          target_calories: mifflinNutrition.targetCalories,
          protein_g: mifflinNutrition.proteinG,
          fat_g: mifflinNutrition.fatG,
          carbs_g: mifflinNutrition.carbsG,
          goal: mifflinNutrition.goal,
          adjustment_delta_kcal: manualOffsetKcal,
          adjustment_reason: "Nutrition plan snapshot",
          meal_plan_json: dailyPlan.meals.map((m) => ({ id: m.id, name: m.name, calories: m.calories }))
        });
      }
      setSnapshotStatus(t("Calorie & meal plan snapshot saved to history."));
      setTimeout(() => setSnapshotStatus(""), 3000);
    } catch {
      setSnapshotStatus(t("Saved locally to your browser history."));
    }
  };

  function alternativesFor(meal: MealRecipe) {
    const otherCalories = (dailyPlan?.totalCalories ?? 0) - meal.calories;
    const otherProtein = (dailyPlan?.totalProteinG ?? 0) - meal.proteinG;
    const distance = (candidate: MealRecipe) =>
      mealTargetDistance(otherCalories + candidate.calories, otherProtein + candidate.proteinG, targets);
    return eligibleMeals.filter((candidate) =>
      candidate.category === meal.category &&
      !dailyPlan?.meals.some((planned) => planned.id === candidate.id)
    ).sort((a, b) => distance(a) - distance(b));
  }

  function swapMeal(index: number, replacement: MealRecipe) {
    if (!dailyPlan || !alternativesFor(dailyPlan.meals[index]).some((meal) => meal.id === replacement.id)) return;
    const meals = dailyPlan.meals.map((meal, slot) => slot === index ? replacement : meal);
    setDailyPlan(withMeals(dailyPlan, meals));
    try {
      localStorage.setItem(`${storageKey}_meals_${dailyPlan.date}`, JSON.stringify(meals.map((meal) => meal.id)));
    } catch {
      // The changed menu is still usable if storage is unavailable.
    }
  }

  const toggleMealComplete = (mealId: string) => {
    setCompletedMeals((prev) => ({
      ...prev,
      [mealId]: !prev[mealId]
    }));
  };

  return (
    <div className="flex-1 max-w-4xl w-full mx-auto p-4 md:p-6 space-y-6">
      {/* iOS Header */}
      <IosNavBar
        title={t("Nutrition")}
        action={
          <button
            type="button"
            onClick={() => setIsConfiguring(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-sr-panel border border-sr-line text-xs font-semibold text-sr-accent hover:border-sr-accent/50 active:scale-95 transition-all"
          >
            <SlidersHorizontal size={13} />
            <span>{t("Preferences")}</span>
          </button>
        }
      />

      {/* 2-Tab Switch: Daily Meal Plan vs Food & Recipe Library */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-sr-panel border border-sr-line">
        <button
          type="button"
          onClick={() => setActiveTab("plan")}
          className={`min-h-11 px-2 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === "plan" ? "bg-sr-brand text-white" : "text-sr-muted hover:text-white"
          }`}
        >
          {t("My Daily Meals")}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("library")}
          className={`min-h-11 px-2 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === "library" ? "bg-sr-brand text-white" : "text-sr-muted hover:text-white"
          }`}
        >
          {t("Food & Recipe Library")}
        </button>
      </div>

      {activeTab === "library" ? (
        <FoodLibraryBrowser translateRecipe={translateRecipe} onSelectRecipe={(m) => setSelectedMeal(m)} />
      ) : (
        <>

      <details className="rounded-2xl border border-sr-line bg-sr-panel px-4 py-2">
        <summary className="cursor-pointer py-2 text-sm font-semibold">{t("How today’s meals were selected")}</summary>
        <p className="mt-2 text-xs text-sr-muted">{t("Until a qualified nutritionist reviewer is assigned in Platform Settings, meal recipes and caloric suggestions are presented as general lifestyle guidance. Allergen filtering is strictly enforced.")}</p>
        <p className="mt-2 text-xs leading-relaxed text-sr-muted">
          {targets
            ? <>{t("The planner filters by your dietary preferences and compares combinations against your estimated targets of") + " "} <strong className="text-sr-ink">{targets.calories} {" " + t("kcal")}</strong> {" " + t("and") + " "} <strong className="text-sr-accent">{targets.proteinG} {" " + t("g protein")}</strong> {" " + t("per day.")}</>
            : t("The planner uses your dietary preferences and rotates eligible recipes. Complete the assessment to include estimated calorie and protein targets.")}
        </p>
        {targets && dailyPlan && dailyPlan.meals.length > 0 && (
          <p className="mt-2 text-xs text-sr-muted">{t("Planned at one serving per meal:") + " "} {dailyPlan.totalCalories} {" " + t("kcal and") + " "} {dailyPlan.totalProteinG} {" " + t("g protein. Suggested totals may differ from your targets.")}</p>
        )}
      </details>

      {/* MIFFLIN-ST JEOR TARGETS CARD */}
      {mifflinNutrition && (
        <div className="ios-glass-card rounded-3xl p-5 border border-sr-accent/30 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-widest text-sr-accent">
                {t("Daily Energy & Macro Targets")}
              </span>
              <h3 className="text-sm font-bold text-sr-ink">
                BMR {mifflinNutrition.bmr} · ×{mifflinNutrition.activityFactor} · TDEE {mifflinNutrition.tdee} kcal
              </h3>
            </div>
            <button
              type="button"
              onClick={handleSaveCalorieSnapshot}
              className="px-3 py-1.5 rounded-xl bg-sr-panel border border-sr-accent/40 text-[11px] font-bold text-sr-accent hover:bg-sr-brand hover:text-white transition-colors"
            >
              {t("Save Plan Snapshot")}
            </button>
          </div>
          {snapshotStatus && (
            <p className="text-xs text-sr-accent font-medium">{snapshotStatus}</p>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
            <div className="p-2.5 rounded-xl bg-sr-panel border border-sr-line">
              <div className="text-[10px] text-sr-muted uppercase font-mono">{t("Target")}</div>
              <div className="text-base font-bold font-mono text-sr-accent">{mifflinNutrition.targetCalories} kcal</div>
              <div className="text-[10px] text-sr-muted">
                {mifflinNutrition.goalCalorieDelta === 0
                  ? t("Maintenance")
                  : `${mifflinNutrition.goalCalorieDelta > 0 ? "+" : ""}${mifflinNutrition.goalCalorieDelta} kcal`}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-sr-panel border border-sr-line">
              <div className="text-[10px] text-sr-muted uppercase font-mono">{t("Protein (2g/kg)")}</div>
              <div className="text-base font-bold font-mono text-sr-ink">{mifflinNutrition.proteinG}g</div>
            </div>
            <div className="p-2.5 rounded-xl bg-sr-panel border border-sr-line">
              <div className="text-[10px] text-sr-muted uppercase font-mono">{t("Fat (0.8g/kg)")}</div>
              <div className="text-base font-bold font-mono text-sr-ink">{mifflinNutrition.fatG}g</div>
            </div>
            <div className="p-2.5 rounded-xl bg-sr-panel border border-sr-line">
              <div className="text-[10px] text-sr-muted uppercase font-mono">{t("Carbs")}</div>
              <div className="text-base font-bold font-mono text-sr-ink">{mifflinNutrition.carbsG}g</div>
            </div>
          </div>
          <p className="text-[11px] text-sr-muted">
            {t("Post-workout recovery: stretch target muscles after training and consume protein + carbohydrate from today's meal plan.")}
          </p>
        </div>
      )}

      {/* MACRO-SCALED STRUCTURED MEALS & EQUIVALENT FOOD SWAPS */}
      <StructuredMealPlanCard
        profile={profile}
        nutritionTargets={mifflinNutrition}
        swaps={foodSwaps}
        onChangeSwaps={async (nextSwaps) => {
          setFoodSwaps(nextSwaps);
          try {
            localStorage.setItem(`${storageKey}_food_swaps`, JSON.stringify(nextSwaps));
          } catch {}
          try {
            await persistNutritionPreferences(profile, nextSwaps, supplementProfile);
          } catch (error) {
            console.error("Failed to persist food swaps", error);
            setSaveError(t("Could not save your food substitution. Please try again."));
          }
        }}
        onUpdateSchedule={(patch) => {
          const nextProfile: NutritionProfile = {
            ...profile,
            ...(patch.mealsPerDay ? { mealsPerDay: patch.mealsPerDay } : {}),
            ...(patch.trainingTime ? { trainingTime: patch.trainingTime } : {})
          };
          void saveProfile(nextProfile);
        }}
      />

      {/* MACRO BREAKDOWN SUMMARY TILE */}
      {dailyPlan && (
        <div className="ios-glass-card rounded-3xl p-5 md:p-6 border border-sr-line">
          <div className="flex items-center justify-between mb-4">
            <div>
              <span className="text-[11px] uppercase font-mono tracking-wider text-sr-muted">
                {t("Daily Macro Blueprint")}
              </span>
              <h3 className="text-base font-bold text-sr-ink">
                {t("Estimated Daily Intake (")}{profile.mealsPerDay} {" " + t("Meals)") + " "}
              </h3>
            </div>
            <div className="text-right">
              <span className="text-[10px] text-sr-muted uppercase font-mono">{t("Total Energy")}</span>
              <div className="text-xl font-bold num-mono text-sr-accent">
                {dailyPlan.totalCalories} <span className="text-xs text-sr-muted">{t("kcal")}</span>
              </div>
            </div>
          </div>

          <div className="flex h-2 gap-1 overflow-hidden rounded-full bg-sr-raised" aria-hidden="true">
            <div className="bg-sr-brand" style={{ flexGrow: dailyPlan.totalProteinG * 4, flexBasis: 0 }} />
            <div className="bg-sr-accent/55" style={{ flexGrow: dailyPlan.totalCarbsG * 4, flexBasis: 0 }} />
            <div className="bg-sr-muted" style={{ flexGrow: dailyPlan.totalFatG * 9, flexBasis: 0 }} />
          </div>
          <dl className="mt-4 grid grid-cols-3 gap-2">
            {[
              { label: "Protein", grams: dailyPlan.totalProteinG, color: "bg-sr-brand" },
              { label: "Carbs", grams: dailyPlan.totalCarbsG, color: "bg-sr-accent/55" },
              { label: "Healthy Fats", grams: dailyPlan.totalFatG, color: "bg-sr-muted" },
            ].map(({ label, grams, color }) => (
              <div key={label} className="min-w-0 rounded-xl border border-sr-line bg-sr-panel p-2.5 sm:p-3">
                <dt className="flex items-center gap-1.5 text-xs text-sr-muted">
                  <span className={`size-2 shrink-0 rounded-full ${color}`} aria-hidden="true" />
                  {t(label)}
                </dt>
                <dd className="mt-1 text-lg font-bold tabular-nums text-sr-ink">{grams} g</dd>
              </div>
            ))}
          </dl>

          {/* Active Profile Filter Pills */}
          <div className="mt-4 pt-3 border-t border-sr-line/40 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-sr-muted">{t("Filters Active:")}</span>
            <span className="px-2.5 py-0.5 rounded-lg bg-sr-panel text-sr-accent font-mono capitalize border border-sr-line">
              {profile.dietType.replace(/_/g, " ")}
            </span>
            {profile.allergens.filter((a) => a !== "none").length > 0 ? (
              profile.allergens
                .filter((a) => a !== "none")
                .map((a) => (
                  <span
                    key={a}
                    className="px-2 py-0.5 rounded-lg bg-[#FF5C5C]/15 text-[#FF5C5C] font-mono border border-[#FF5C5C]/30 text-[11px]"
                  >
                    {t("No") + " "} {a}
                  </span>
                ))
            ) : (
              <span className="text-sr-muted font-mono text-[11px]">{t("No allergen exclusions")}</span>
            )}
            {profile.dislikedFoods.length > 0 && (
              <span className="px-2 py-0.5 rounded-lg bg-[#FFB020]/15 text-[#FFB020] font-mono border border-[#FFB020]/30 text-[11px]">
                {profile.dislikedFoods.length} {" " + t("Disliked Excluded") + " "}
              </span>
            )}
          </div>
        </div>
      )}

      {/* QUICK APPEND DISLIKED / EXCLUDED FOOD WITHOUT REDOING ASSESSMENT */}
      {!isConfiguring && saveError && <p role="alert" className="text-sm text-sr-accent">{t(saveError)}</p>}
      <form
        onSubmit={handleAppendQuickDislike}
        className="p-4 rounded-3xl bg-sr-panel border border-sr-line/70 flex flex-col sm:flex-row sm:items-center gap-2.5"
      >
        <div className="flex-1">
          <div className="text-xs font-bold text-sr-ink">{t("Add Food or Ingredient Exclusion")}</div>
          <div className="text-[11px] text-sr-muted">
            {t("Appends cleanly to existing exclusions (")}{profile.dislikedFoods.join(", ") || t("none yet")}).
          </div>
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={quickDislikeInput}
            onChange={(e) => setQuickDislikeInput(e.target.value)}
            placeholder={t("e.g. broccoli, olives...")}
            className="h-9 px-3 rounded-xl bg-sr-canvas border border-sr-line text-xs text-sr-ink outline-none"
          />
          <button
            type="submit"
            disabled={isSavingProfile}
            className="h-9 px-4 rounded-xl bg-sr-brand text-white text-xs font-bold shrink-0"
          >
            {t("Exclude")}
          </button>
        </div>
      </form>

      {/* TODAY'S MEAL SCHEDULE */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="text-xs text-sr-muted font-mono uppercase tracking-wider">
            {t("Today's Nutrition Schedule (")}{dailyPlan?.meals.length || 0} {" " + t("Meals)") + " "}
          </div>
          <span className="text-xs text-sr-accent font-mono">
            {dailyPlan?.meals.filter((meal, idx) => completedMeals[`${idx}:${meal.id}`]).length ?? 0} / {dailyPlan?.meals.length || 0} {" " + t("Logged") + " "}
          </span>
        </div>

        {dailyPlan && dailyPlan.meals.length < profile.mealsPerDay && (
          <p className="rounded-xl border border-sr-line bg-sr-panel p-3 text-xs text-sr-muted">
            {t("Some meal slots are empty because the catalog has no matching recipe for those slots. Review your preferences or browse the recipe library.")}
          </p>
        )}
        {dailyPlan?.meals.map((meal, idx) => {
          const slotId = `${idx}:${meal.id}`;
          const isDone = completedMeals[slotId];
          const alternatives = alternativesFor(meal);
          return (
            <div
              key={slotId}
              className={`ios-glass-card rounded-2xl p-4 md:p-5 border transition-all ${
                isDone
                  ? "bg-sr-panel/50 border-sr-line/40 opacity-75"
                  : "border-sr-line hover:border-sr-accent/50"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => toggleMealComplete(slotId)}
                    aria-label={t("{0} {1} as eaten", t(isDone ? "Unmark" : "Mark"), translateRecipe(meal.name))}
                    aria-pressed={Boolean(isDone)}
                    className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                      isDone
                        ? "bg-sr-brand border-sr-accent text-white"
                        : "border-sr-line bg-sr-canvas text-transparent hover:border-sr-accent"
                    }`}
                  >
                    <CheckCircle2 size={16} className={isDone ? "stroke-[2.5]" : ""} />
                  </button>

                  <MealPhoto recipeId={meal.id} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-mono uppercase text-sr-accent font-bold">
                        {t(meal.category)}
                      </span>
                      <span className="text-[10px] text-sr-muted flex items-center gap-1">
                        <Clock size={11} /> {meal.prepTimeMinutes} {" " + t("min") + " "}
                      </span>
                    </div>

                    <h4
                      className={`text-base font-bold mt-0.5 ${
                        isDone ? "line-through text-sr-muted" : "text-sr-ink"
                      }`}
                    >
                      {translateRecipe(meal.name)}
                    </h4>

                    <p className="text-xs text-sr-muted mt-1 leading-snug line-clamp-1">
                      {translateRecipe(meal.description)}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-sm font-bold num-mono text-sr-ink">
                    {meal.calories} <span className="text-[10px] text-sr-muted">{t("kcal")}</span>
                  </div>
                  <div className="text-xs font-mono text-sr-accent font-semibold">
                    {meal.proteinG}g P
                  </div>
                </div>
              </div>

              {/* Quick Actions & Macro Tag Bar */}
              <div className="mt-3.5 pt-3 border-t border-sr-line/40 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 font-mono text-[11px] text-sr-muted">
                  <span>P: {meal.proteinG}g</span>
                  <span>·</span>
                  <span>C: {meal.carbsG}g</span>
                  <span>·</span>
                  <span>F: {meal.fatG}g</span>
                </div>

              </div>
              <button
                type="button"
                onClick={() => setSelectedMeal(meal)}
                className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-sr-brand/60 bg-sr-brand/10 px-3 text-sm font-bold text-sr-accent hover:bg-sr-brand hover:text-white"
              >
                {t("Ingredients & cooking steps") + " "} <ChevronRight size={16} aria-hidden="true" />
              </button>
              {!isDone && alternatives.length > 0 && (
                <label className="mt-3 flex flex-wrap items-center gap-2 text-xs font-semibold text-sr-muted">
                  {t("Swap meal")}
                  <select
                    aria-label={t("Swap {0}", translateRecipe(meal.name))}
                    value=""
                    onChange={(event) => {
                      const replacement = alternatives.find((candidate) => candidate.id === event.target.value);
                      if (replacement) swapMeal(idx, replacement);
                    }}
                    className="min-h-11 w-full min-w-0 rounded-xl border border-sr-line bg-sr-canvas px-3 text-sr-ink"
                  >
                    <option value="">{t("Choose a meal that fits your preferences")}</option>
                    {alternatives.map((candidate) => (
                      <option key={candidate.id} value={candidate.id}>{translateRecipe(candidate.name)} ({candidate.calories} {" " + t("kcal)")}</option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          );
        })}
      </div>

      {/* CONDITIONAL 3-TIER SUPPLEMENTS ADVISOR (Shown after diet plan) */}
      <SupplementsAdvisorCard
        goal={mifflinNutrition?.goal ?? "maintain"}
        dietType={profile.dietType}
        lactoseIntolerant={profile.allergens.includes("dairy")}
        proteinTargetG={mifflinNutrition?.proteinG ?? 140}
        strengthTrainingDaysPerWeek={assessment?.daysPerWeek ?? 4}
        trainingTime={profile.trainingTime ?? "evening"}
        savedProfile={supplementProfile}
        onSaveProfile={async (nextSupp) => {
          setSupplementProfile(nextSupp);
          try {
            localStorage.setItem(`${storageKey}_supplement_profile`, JSON.stringify(nextSupp));
          } catch {}
          try {
            await persistNutritionPreferences(profile, foodSwaps, nextSupp);
          } catch (error) {
            console.error("Failed to persist supplement preferences", error);
          }
        }}
      />
        </>
      )}

      {/* MEAL DETAILS BOTTOM SHEET */}
      {selectedMeal && (
        <dialog
          ref={recipeDialog}
          aria-labelledby="recipe-title"
          onClose={() => {
            setSelectedMeal(null);
            setShowOriginalRecipe(false);
          }}
          className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[100dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-3xl border border-sr-line bg-sr-panel p-0 text-sr-ink backdrop:bg-black/75 sm:inset-0 sm:m-auto sm:max-h-[90dvh] sm:max-w-lg sm:rounded-3xl"
        >
          <div className="sticky top-0 z-10 border-b border-sr-line bg-sr-panel px-4 pb-3 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[10px] uppercase font-mono text-sr-accent font-bold">
                  {t(selectedMeal.category)} {" " + t("Recipe") + " "}
                </span>
                <h2 id="recipe-title" className="mt-0.5 text-xl font-bold leading-snug text-sr-ink">
                  {recipeText(selectedMeal.name)}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => recipeDialog.current?.close()}
                aria-label={t("Close recipe")}
                className="grid size-11 shrink-0 place-items-center rounded-full bg-sr-canvas text-sr-muted hover:text-sr-ink"
              >
                <X size={18} />
              </button>
            </div>

            <nav aria-label={t("Recipe sections")} className="mt-3 flex flex-wrap gap-2">
              {[
                ["recipe-ingredients", "Ingredients"],
                ["recipe-steps", "How to cook"],
              ].map(([id, name]) => (
                <button
                  type="button"
                  key={id}
                  onClick={() => {
                    const section = recipeDialog.current?.querySelector<HTMLElement>(`#${id}`);
                    section?.focus({ preventScroll: true });
                    section?.scrollIntoView({ block: "start" });
                  }}
                  className="min-h-10 rounded-lg border border-sr-line bg-sr-canvas px-3 text-sm font-semibold text-sr-accent"
                >
                  {t(name)}
                </button>
              ))}
            </nav>
          </div>

          <div className="px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4 sm:px-6">
            {currentLanguage.code !== "en" && (
              <button
                type="button"
                onClick={() => setShowOriginalRecipe((show) => !show)}
                className="mb-3 inline-flex min-h-10 items-center text-sm font-semibold text-sr-accent underline underline-offset-4"
              >
                {t(showOriginalRecipe ? "Show translation" : "Show original recipe in English")}
              </button>
            )}
            {selectedMeal.focus && (
              <div className="space-y-2">
                <FocusCredit recipeUrl={selectedMeal.focus.recipeUrl} />
                <p className="text-xs text-[#FFB020]">{t("Allergens haven’t been reviewed. Check the original ingredient list and product labels before preparing this recipe.")}</p>
                <p className="text-xs text-sr-muted">{t("Estimated nutrition per serving")}</p>
              </div>
            )}

            {/* Macros Tile */}
            <div className="grid grid-cols-4 gap-2 bg-sr-canvas p-3 rounded-2xl border border-sr-line/60 text-center my-4">
              <div>
                <div className="text-[10px] text-sr-muted">{t("Calories")}</div>
                <div className="text-base font-bold num-mono text-sr-ink">{selectedMeal.calories}</div>
              </div>
              <div>
                <div className="text-[10px] text-sr-muted">{t("Protein")}</div>
                <div className="text-base font-bold num-mono text-sr-accent">{selectedMeal.proteinG}g</div>
              </div>
              <div>
                <div className="text-[10px] text-sr-muted">{t("Carbs")}</div>
                <div className="text-base font-bold num-mono text-sr-ink">{selectedMeal.carbsG}g</div>
              </div>
              <div>
                <div className="text-[10px] text-sr-muted">{t("Fat")}</div>
                <div className="text-base font-bold num-mono text-[#FFB020]">{selectedMeal.fatG}g</div>
              </div>
            </div>

            <p className="mb-2 text-xs text-sr-muted">
              {selectedMeal.focus
                ? t("Makes {0} {1} · {2} min prep · {3} min cook", selectedMeal.focus.servings, t(selectedMeal.focus.servings === 1 ? "serving" : "servings"), selectedMeal.prepTimeMinutes, selectedMeal.focus.cookMinutes)
                : t("One serving as listed · {0} min", selectedMeal.prepTimeMinutes)}
            </p>
            {/* Ingredients */}
            <section id="recipe-ingredients" tabIndex={-1} className="mt-4 scroll-mt-44">
              <h4 className="text-xs font-mono uppercase text-sr-muted tracking-wider mb-2">
                {t("Ingredients")}{selectedMeal.focus ? " " + t("for {0} {1}", selectedMeal.focus.servings, t(selectedMeal.focus.servings === 1 ? "serving" : "servings")) : ""}
              </h4>
              <div className="space-y-1.5">
                {selectedMeal.ingredients.map((ing, i) => (
                  <div
                    key={i}
                    className="p-2.5 rounded-xl bg-sr-raised border border-sr-line/50 flex items-center justify-between text-xs"
                  >
                    <span className="text-sr-ink font-medium">{recipeText(ing.name)}</span>
                    <span className="text-sr-accent font-mono">{ing.quantity}</span>
                  </div>
                ))}
              </div>
            </section>

            {/* Preparation Steps */}
            <section id="recipe-steps" tabIndex={-1} className="mt-5 scroll-mt-44">
              <h4 className="text-xs font-mono uppercase text-sr-muted tracking-wider mb-2">
                {t("How to cook")}
              </h4>
              <ol className="space-y-3">
                {selectedMeal.instructions.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm text-sr-ink">
                    <span className="w-5 h-5 rounded-full bg-sr-canvas text-sr-accent text-[10px] font-mono font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <p className="leading-relaxed">{recipeText(step)}</p>
                  </li>
                ))}
              </ol>
            </section>

            <div className="mt-5">
              <MealPhoto recipeId={selectedMeal.id} focusImage={selectedMeal.focus?.image} large />
            </div>

            {/* Substitutions */}
            {selectedMeal.substitutions.length > 0 && (
              <div className="mt-5 p-3.5 rounded-2xl bg-sr-canvas/60 border border-sr-line/60">
                <h4 className="text-xs font-mono uppercase text-sr-accent tracking-wider mb-1.5 flex items-center gap-1.5">
                  <UtensilsCrossed size={13} />
                  <span>{t("Approved Substitutions")}</span>
                </h4>
                {selectedMeal.substitutions.map((sub, i) => (
                  <div key={i} className="text-xs text-sr-muted leading-snug">
                    <span className="text-sr-ink font-medium">{recipeText(sub.originalIngredient)}</span> {" → "}
                    <span className="text-sr-accent">{recipeText(sub.substituteIngredient)}</span> ({recipeText(sub.reason)})
                  </div>
                ))}
              </div>
            )}
          </div>
        </dialog>
      )}

      {/* STAGE C PREFERENCES CONFIGURATION MODAL */}
      {isConfiguring && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fade-in">
          <div className="w-full max-w-lg bg-sr-panel border border-sr-line rounded-3xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-sr-ink">
                {t("Stage C: Nutrition Setup")}
              </h3>
              <button
                type="button"
                onClick={() => setIsConfiguring(false)}
                className="text-sr-muted hover:text-sr-ink"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-5">
              {/* Diet Type */}
              <div>
                <label className="text-xs font-mono uppercase text-sr-muted block mb-2">
                  {t("Dietary Baseline")}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { key: "flexible", label: "Flexible / Omnivore" },
                    { key: "vegetarian", label: "Vegetarian" },
                    { key: "vegan", label: "Strict Vegan" },
                    { key: "pescatarian", label: "Pescatarian" },
                    { key: "non_vegetarian", label: "High Protein Non-Veg" }
                  ].map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setProfile({ ...profile, dietType: item.key as DietType })}
                      className={`p-3 rounded-xl border text-xs font-semibold text-left transition-all ${
                        profile.dietType === item.key
                          ? "card-selected-glow bg-sr-raised text-sr-accent"
                          : "bg-sr-canvas border-sr-line text-sr-muted"
                      }`}
                    >
                      {t(item.label)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Allergens Hard Filtering */}
              <div>
                <label className="text-xs font-mono uppercase text-sr-muted block mb-2">
                  {t("Allergies (Hard Exclusions)")}
                </label>
                <div className="flex flex-wrap gap-2">
                  {[
                    { key: "none", label: "None Known" },
                    { key: "dairy", label: "Dairy / Milk" },
                    { key: "gluten", label: "Gluten / Wheat" },
                    { key: "nuts", label: "Nuts" },
                    { key: "eggs", label: "Eggs" },
                    { key: "soy", label: "Soy" },
                    { key: "fish", label: "Fish" },
                    { key: "other", label: "Other" }
                  ].map((item) => {
                    const isSelected = profile.allergens.includes(item.key as AllergenType);
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => handleToggleAllergen(item.key as AllergenType)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-all ${
                          isSelected
                            ? item.key === "none"
                              ? "bg-sr-brand text-white border-sr-accent font-bold"
                              : "bg-[#FF5C5C]/20 text-[#FF5C5C] border-[#FF5C5C]/40 font-bold"
                            : "bg-sr-canvas border-sr-line text-sr-muted"
                        }`}
                      >
                        {t(item.label)}
                      </button>
                    );
                  })}
                </div>

                {profile.allergens.includes("other") && (
                  <input
                    type="text"
                    placeholder={t("Specify other allergies...")}
                    value={profile.otherAllergenText || ""}
                    onChange={(e) => setProfile({ ...profile, otherAllergenText: e.target.value })}
                    className="mt-2.5 w-full bg-sr-canvas border border-sr-line p-2.5 rounded-xl text-xs text-sr-ink outline-none"
                    style={{ fontSize: "16px" }}
                  />
                )}
              </div>

              {/* Disliked Foods Searchable Input */}
              <div>
                <label className="text-xs font-mono uppercase text-sr-muted block mb-1">
                  {t("Disliked Ingredients (Excluded)")}
                </label>
                <div className="flex gap-2 mb-2">
                  <input
                    type="text"
                    placeholder={t("e.g. onions, mushrooms, cilantro...")}
                    value={dislikedInput}
                    onChange={(e) => setDislikedInput(e.target.value)}
                    onKeyDown={handleAddDisliked}
                    className="flex-1 bg-sr-canvas border border-sr-line p-2.5 rounded-xl text-xs text-sr-ink outline-none"
                    style={{ fontSize: "16px" }}
                  />
                  <button
                    type="button"
                    onClick={handleAddDisliked}
                    className="px-4 rounded-xl bg-sr-raised border border-sr-line text-xs font-bold text-sr-accent"
                  >
                    {t("Add")}
                  </button>
                </div>

                {profile.dislikedFoods.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {profile.dislikedFoods.map((d) => (
                      <span
                        key={d}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sr-raised border border-sr-line text-xs text-sr-ink"
                      >
                        <span>{d}</span>
                        <X
                          size={12}
                          className="cursor-pointer text-sr-muted hover:text-[#FF5C5C]"
                          onClick={() => handleRemoveDisliked(d)}
                        />
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Meals Per Day */}
              <div>
                <label className="text-xs font-mono uppercase text-sr-muted block mb-2">
                  {t("Meals Per Day")}
                </label>
                <div className="grid grid-cols-5 gap-2">
                  {[2, 3, 4, 5, 6].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() =>
                        setProfile({ ...profile, mealsPerDay: cnt as 2 | 3 | 4 | 5 | 6 })
                      }
                      className={`py-3 rounded-xl border text-xs font-bold num-mono ${
                        profile.mealsPerDay === cnt
                          ? "card-selected-glow bg-sr-raised text-sr-accent"
                          : "bg-sr-canvas border-sr-line text-sr-muted"
                      }`}
                    >
                      {cnt} {" " + t("Meals") + " "}
                    </button>
                  ))}
                </div>
              </div>

              {/* Foods Enjoyed & Cuisine Preferences */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-mono uppercase text-sr-muted block mb-1">
                    {t("Foods You Enjoy")}
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={likedInput}
                      onChange={(e) => setLikedInput(e.target.value)}
                      placeholder={t("e.g. skyr, salmon...")}
                      className="flex-1 bg-sr-canvas border border-sr-line px-2.5 py-2 rounded-xl text-xs text-sr-ink outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const v = likedInput.trim();
                        if (!v) return;
                        const cur = profile.likedFoods || [];
                        if (!cur.includes(v)) setProfile({ ...profile, likedFoods: [...cur, v] });
                        setLikedInput("");
                      }}
                      className="px-3 rounded-xl bg-sr-raised border border-sr-line text-xs text-sr-accent font-bold"
                    >
                      {t("Add")}
                    </button>
                  </div>
                  {(profile.likedFoods || []).length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {(profile.likedFoods || []).map((f) => (
                        <span key={f} className="px-2 py-0.5 rounded bg-[#28DA8B]/15 text-[#28DA8B] text-[11px]">
                          {f}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label className="text-xs font-mono uppercase text-sr-muted block mb-1">
                    {t("Cuisine Preferences")}
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={cuisineInput}
                      onChange={(e) => setCuisineInput(e.target.value)}
                      placeholder={t("e.g. Mediterranean, Nordic...")}
                      className="flex-1 bg-sr-canvas border border-sr-line px-2.5 py-2 rounded-xl text-xs text-sr-ink outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const v = cuisineInput.trim();
                        if (!v) return;
                        const cur = profile.cuisinePreferences || [];
                        if (!cur.includes(v)) setProfile({ ...profile, cuisinePreferences: [...cur, v] });
                        setCuisineInput("");
                      }}
                      className="px-3 rounded-xl bg-sr-raised border border-sr-line text-xs text-sr-accent font-bold"
                    >
                      {t("Add")}
                    </button>
                  </div>
                  {(profile.cuisinePreferences || []).length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {(profile.cuisinePreferences || []).map((c) => (
                        <span key={c} className="px-2 py-0.5 rounded bg-sr-accent/15 text-sr-accent text-[11px]">
                          {c}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {saveError && <p role="alert" className="text-sm text-sr-accent">{t(saveError)}</p>}
              <button
                type="button"
                disabled={isSavingProfile}
                onClick={() => saveProfile(profile)}
                className="w-full h-12 rounded-xl bg-sr-brand text-white text-xs font-bold shadow-[0_0_15px_rgba(255,48,56,0.3)] active:scale-95 transition-all hover:bg-sr-brand-hover"
              >
                {t("Save & Generate Meal Plan")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
