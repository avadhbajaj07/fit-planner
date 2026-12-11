"use client";

import React, { useMemo, useState } from "react";
import { RotateCcw, Utensils, Calendar, Clock, AlertCircle, Repeat } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import type { NutritionProfile, TrainingTimeWindow } from "@/lib/nutrition/types";
import type { MifflinStJeorResult } from "@/lib/nutrition/mifflinStJeor";
import { generateStructuredDailyDiet, type WeightBasis } from "@/lib/nutrition/foodExchange";

interface StructuredMealPlanCardProps {
  profile: NutritionProfile;
  nutritionTargets: MifflinStJeorResult | null;
  swaps: Record<string, string>;
  onChangeSwaps: (next: Record<string, string>) => void;
  onUpdateSchedule: (patch: { mealsPerDay?: 2 | 3 | 4 | 5 | 6; trainingTime?: TrainingTimeWindow }) => void;
}

function weightBasisLabel(basis: WeightBasis): string {
  if (basis === "cooked") return "Cooked weight";
  if (basis === "dry") return "Dry weight";
  if (basis === "raw") return "Raw weight";
  return "As served";
}

export function StructuredMealPlanCard({
  profile,
  nutritionTargets,
  swaps,
  onChangeSwaps,
  onUpdateSchedule
}: StructuredMealPlanCardProps) {
  const { t } = useLanguage();
  const [dayType, setDayType] = useState<"training" | "rest">("training");
  const trainingTime: TrainingTimeWindow = profile.trainingTime ?? "evening";

  const structuredPlan = useMemo(() => {
    if (!nutritionTargets) return null;
    return generateStructuredDailyDiet({
      profile,
      targetCalories: nutritionTargets.targetCalories,
      proteinG: nutritionTargets.proteinG,
      carbsG: nutritionTargets.carbsG,
      fatG: nutritionTargets.fatG,
      dayType,
      swaps
    });
  }, [profile, nutritionTargets, dayType, swaps]);

  if (!structuredPlan || !nutritionTargets) {
    return null;
  }

  const swapKeys = Object.keys(swaps);

  return (
    <section className="ios-glass-card rounded-3xl p-5 md:p-6 border border-sr-line space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-widest text-sr-accent flex items-center gap-1.5">
            <Utensils size={12} />
            {t("Macro-Scaled Meal Structure & Food Swaps")}
          </span>
          <h3 className="text-base font-bold text-sr-ink mt-0.5">
            {structuredPlan.mealsPerDay} {t("Meals")} ·{" "}
            {dayType === "training" ? t("Training Day") : t("Rest Day")}
          </h3>
          <p className="text-xs text-sr-muted mt-0.5">
            {t("Every substitution automatically recalculates exact food grams by calories & macros.")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl bg-sr-panel border border-sr-line p-0.5 text-[11px] font-bold">
            {(["training", "rest"] as const).map((dt) => (
              <button
                key={dt}
                type="button"
                onClick={() => setDayType(dt)}
                className={`px-3 py-1.5 rounded-lg transition-colors inline-flex items-center gap-1 ${
                  dayType === dt ? "bg-sr-brand text-white" : "text-sr-muted hover:text-sr-ink"
                }`}
              >
                <Calendar size={11} />
                {dt === "training" ? t("Training Day") : t("Rest Day")}
              </button>
            ))}
          </div>

          {swapKeys.length > 0 && (
            <button
              type="button"
              onClick={() => onChangeSwaps({})}
              className="px-3 py-1.5 rounded-xl border border-sr-line bg-sr-panel text-[11px] font-semibold text-sr-muted hover:text-sr-ink inline-flex items-center gap-1"
            >
              <RotateCcw size={11} />
              {t("Reset Swaps")}
            </button>
          )}
        </div>
      </div>

      {/* Quick Schedule Bar: 3/4/5/6 Meals + Morning/Afternoon/Evening Workout */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-sr-panel border border-sr-line">
        <div>
          <span className="text-[10px] font-mono uppercase text-sr-muted block mb-1.5">
            {t("Daily Meal Count (2–6 Meals)")}
          </span>
          <div className="grid grid-cols-5 gap-1.5">
            {([2, 3, 4, 5, 6] as const).map((cnt) => (
              <button
                key={cnt}
                type="button"
                onClick={() => onUpdateSchedule({ mealsPerDay: cnt })}
                className={`py-2 rounded-xl border text-xs font-bold num-mono transition-colors ${
                  structuredPlan.mealsPerDay === cnt
                    ? "border-sr-accent bg-sr-brand/20 text-sr-accent"
                    : "border-sr-line bg-sr-canvas text-sr-muted hover:text-sr-ink"
                }`}
              >
                {cnt}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="text-[10px] font-mono uppercase text-sr-muted block mb-1.5 flex items-center gap-1">
            <Clock size={11} />
            {t("Workout Window (Pre & Post-Workout Carbs)")}
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: "morning", label: "Morning" },
                { id: "afternoon", label: "Afternoon" },
                { id: "evening", label: "Evening" }
              ] as const
            ).map((win) => (
              <button
                key={win.id}
                type="button"
                onClick={() => onUpdateSchedule({ trainingTime: win.id })}
                className={`py-2 rounded-xl border text-[11px] font-bold transition-colors ${
                  trainingTime === win.id
                    ? "border-sr-accent bg-sr-brand/20 text-sr-accent"
                    : "border-sr-line bg-sr-canvas text-sr-muted hover:text-sr-ink"
                }`}
              >
                {t(win.label)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {nutritionTargets.isObesityMacroAdjusted && (
        <div className="p-3 rounded-2xl bg-amber-950/30 border border-amber-500/40 text-xs text-amber-200 flex items-start gap-2">
          <AlertCircle size={15} className="text-amber-300 shrink-0 mt-0.5" />
          <div>
            <strong className="text-amber-300">{t("Adjusted Macro Reference Applied:")} </strong>
            <span>
              {t(
                "For higher BMI profiles (BMI {0}), protein (2 g/kg) and fat (0.8 g/kg) are scaled using a safe reference weight ({1} kg) rather than full body mass.",
                nutritionTargets.bmi,
                nutritionTargets.macroReferenceWeightKg
              )}
            </span>
          </div>
        </div>
      )}

      {/* Structured Daily Totals */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-sr-canvas border border-sr-line text-xs">
        <div>
          <span className="font-semibold text-sr-muted block">{t("Portion-Scaled Daily Total:")}</span>
          <span className="text-[10px] font-mono text-sr-muted">
            {t("Target:")} {nutritionTargets.targetCalories} kcal · P {nutritionTargets.proteinG}g · C {nutritionTargets.carbsG}g · F {nutritionTargets.fatG}g
          </span>
        </div>
        <div className="font-mono font-bold text-sr-ink flex flex-wrap gap-3">
          <span className="text-sr-accent">{structuredPlan.totalCalories} kcal</span>
          <span>P: {structuredPlan.totalProteinG}g</span>
          <span>C: {structuredPlan.totalCarbsG}g</span>
          <span>F: {structuredPlan.totalFatG}g</span>
        </div>
      </div>

      {/* Meal Slots */}
      <div className="space-y-3">
        {structuredPlan.meals.map((slot) => (
          <div
            key={slot.slotKey}
            className="p-4 rounded-2xl bg-sr-panel border border-sr-line space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sr-line/50 pb-2.5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black text-sr-ink">{t(slot.title)}</span>
                  {(slot.role === "pre_workout" || slot.role === "post_workout") && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-sr-brand/15 text-sr-accent border border-sr-accent/30">
                      {slot.role === "pre_workout" ? t("Pre-Workout") : t("Post-Workout")}
                    </span>
                  )}
                </div>
                <div className="text-[10px] font-mono text-sr-muted mt-0.5">
                  {t("Share:")} P {slot.proteinPct}% · C {slot.carbsPct}% · F {slot.fatPct}% ·{" "}
                  {t("Swaps:")} {slot.swapCountUsed}/{slot.maxSwapsAllowed}
                </div>
              </div>
              <div className="text-right font-mono text-xs">
                <span className="font-bold text-sr-accent">{slot.actualCalories} kcal</span>
                <div className="text-[10px] text-sr-muted">
                  P {slot.actualProteinG}g · C {slot.actualCarbsG}g · F {slot.actualFatG}g
                </div>
              </div>
            </div>

            <div className="space-y-2">
              {slot.items.map((item) => {
                const swapLimitReached = !item.isSwapped && slot.swapCountUsed >= slot.maxSwapsAllowed;
                return (
                  <div
                    key={item.itemKey}
                    className="p-3 rounded-xl bg-sr-canvas border border-sr-line/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-sr-ink">{t(item.food.name)}</span>
                        <span className="px-2 py-0.5 rounded-md bg-sr-panel border border-sr-line text-[10px] font-mono text-sr-accent font-bold">
                          {item.grams}g
                        </span>
                        <span className="text-[10px] font-mono text-sr-muted">
                          ({t(weightBasisLabel(item.food.weightBasis))})
                        </span>
                        {item.isSwapped && (
                          <span className="text-[10px] font-mono text-[#28DA8B] inline-flex items-center gap-0.5">
                            <Repeat size={10} /> {t("Equivalent Swap")}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-sr-muted">
                        {item.calories} kcal · P {item.proteinG}g · C {item.carbsG}g · F {item.fatG}g
                      </div>
                    </div>

                    {item.alternatives.length > 0 && (
                      <div className="sm:w-52 shrink-0">
                        <select
                          aria-label={t("Swap {0}", t(item.food.name))}
                          disabled={swapLimitReached}
                          value=""
                          onChange={(e) => {
                            const val = e.target.value;
                            if (!val) return;
                            if (val === "__reset__") {
                              const next = { ...swaps };
                              delete next[item.itemKey];
                              onChangeSwaps(next);
                              return;
                            }
                            onChangeSwaps({ ...swaps, [item.itemKey]: val });
                          }}
                          className="w-full h-9 px-2.5 rounded-lg bg-sr-panel border border-sr-line text-[11px] text-sr-ink disabled:opacity-50"
                        >
                          <option value="">
                            {swapLimitReached
                              ? t("Max 2 swaps per meal")
                              : t("Swap equivalent food…")}
                          </option>
                          {item.isSwapped && (
                            <option value="__reset__">
                              ↩ {t("Restore original")}
                            </option>
                          )}
                          {item.alternatives.map((alt) => (
                            <option key={alt.id} value={alt.id}>
                              {t(alt.name)} ({t(weightBasisLabel(alt.weightBasis))})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
