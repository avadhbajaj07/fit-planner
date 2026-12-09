"use client";

import React, { useMemo, useState } from "react";
import { Pill, ShieldAlert, Sparkles, CheckCircle2, Info, ChevronDown, ChevronUp } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import {
  generateSupplementPlan,
  type DeficiencyFlag,
  type SupplementProfileInput,
  type SupplementRecommendation
} from "@/lib/nutrition/supplements";
import type { DietType, TrainingTimeWindow } from "@/lib/nutrition/types";

interface SupplementsAdvisorCardProps {
  goal: "lose_weight" | "maintain" | "build_muscle";
  dietType: DietType;
  lactoseIntolerant: boolean;
  proteinTargetG: number;
  strengthTrainingDaysPerWeek: number;
  trainingTime: TrainingTimeWindow;
  savedProfile: SupplementProfileInput | null;
  onSaveProfile: (next: SupplementProfileInput) => void;
}

export function SupplementsAdvisorCard({
  goal,
  dietType,
  lactoseIntolerant,
  proteinTargetG,
  strengthTrainingDaysPerWeek,
  trainingTime,
  savedProfile,
  onSaveProfile
}: SupplementsAdvisorCardProps) {
  const { t } = useLanguage();
  const [expanded, setExpanded] = useState(false);

  const [formState, setFormState] = useState<Omit<SupplementProfileInput, "goal" | "dietType" | "dietaryProteinTargetG" | "trainingTime">>(() => ({
    strengthTrainingDaysPerWeek: savedProfile?.strengthTrainingDaysPerWeek ?? strengthTrainingDaysPerWeek,
    lactoseIntolerant: savedProfile?.lactoseIntolerant ?? lactoseIntolerant,
    dietaryProteinFromFoodG: savedProfile?.dietaryProteinFromFoodG ?? Math.max(0, proteinTargetG - 25),
    fattyFishMealsPerWeek: savedProfile?.fattyFishMealsPerWeek ?? 1,
    strugglesWithCalories: savedProfile?.strugglesWithCalories ?? false,
    strugglesWithHungerOrFiber: savedProfile?.strugglesWithHungerOrFiber ?? (goal === "lose_weight"),
    hoursBeforeSleep: savedProfile?.hoursBeforeSleep ?? (trainingTime === "evening" ? 4 : trainingTime === "afternoon" ? 7 : 12),
    coffeesPerDay: savedProfile?.coffeesPerDay ?? 1,
    energyDrinksPerDay: savedProfile?.energyDrinksPerDay ?? 0,
    existingPreWorkoutMg: savedProfile?.existingPreWorkoutMg ?? 0,
    hypertension: savedProfile?.hypertension ?? false,
    arrhythmiaOrHeartCondition: savedProfile?.arrhythmiaOrHeartCondition ?? false,
    severeAnxietyOrInsomnia: savedProfile?.severeAnxietyOrInsomnia ?? false,
    kidneyOrLiverCondition: savedProfile?.kidneyOrLiverCondition ?? false,
    pregnantOrBreastfeeding: savedProfile?.pregnantOrBreastfeeding ?? false,
    takesMedication: savedProfile?.takesMedication ?? false,
    caffeineSensitive: savedProfile?.caffeineSensitive ?? false,
    confirmedDeficiencies: savedProfile?.confirmedDeficiencies ?? []
  }));

  const currentInput: SupplementProfileInput = useMemo(
    () => ({
      ...formState,
      goal,
      dietType,
      lactoseIntolerant: formState.lactoseIntolerant || lactoseIntolerant,
      dietaryProteinTargetG: proteinTargetG,
      trainingTime
    }),
    [formState, goal, dietType, lactoseIntolerant, proteinTargetG, trainingTime]
  );

  const plan = useMemo(() => generateSupplementPlan(currentInput), [currentInput]);

  const updateField = <K extends keyof typeof formState>(key: K, value: (typeof formState)[K]) => {
    const nextState = { ...formState, [key]: value };
    setFormState(nextState);
    onSaveProfile({
      ...nextState,
      goal,
      dietType,
      lactoseIntolerant: nextState.lactoseIntolerant || lactoseIntolerant,
      dietaryProteinTargetG: proteinTargetG,
      trainingTime
    });
  };

  const toggleDeficiency = (def: DeficiencyFlag) => {
    const exists = formState.confirmedDeficiencies.includes(def);
    const next = exists
      ? formState.confirmedDeficiencies.filter((d) => d !== def)
      : [...formState.confirmedDeficiencies, def];
    updateField("confirmedDeficiencies", next);
  };

  const renderTierList = (title: string, badge: string, items: SupplementRecommendation[], accentClass: string) => {
    if (items.length === 0) return null;
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className={`text-xs font-bold uppercase tracking-wider font-mono ${accentClass}`}>
            {t(title)}
          </h4>
          <span className="text-[10px] font-mono text-sr-muted">{t(badge)}</span>
        </div>
        <div className="space-y-2">
          {items.map((item) => (
            <div
              key={item.id}
              className="p-3.5 rounded-2xl bg-sr-panel border border-sr-line space-y-1.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-sr-ink">{t(item.name)}</span>
                <div className="flex items-center gap-1.5">
                  {item.brandPartnerTag && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-sr-canvas border border-sr-line text-sr-muted">
                      {item.brandPartnerTag}
                    </span>
                  )}
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-sr-brand/15 text-sr-accent font-bold">
                    {t(item.dosage)}
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-sr-muted leading-relaxed">{t(item.rationale)}</p>
              <div className="text-[10px] font-mono text-sr-muted">
                {t("Timing:")} {t(item.timing)}
              </div>
              {item.macroContribution?.countedInDailyDiet && (
                <div className="text-[10px] font-mono text-[#28DA8B] bg-[#28DA8B]/10 border border-[#28DA8B]/30 px-2.5 py-1 rounded-lg inline-block">
                  {t("Included in daily macros:")} +{item.macroContribution.addedCalories} kcal · P{" "}
                  {item.macroContribution.addedProteinG}g · C {item.macroContribution.addedCarbsG}g · F{" "}
                  {item.macroContribution.addedFatG}g
                </div>
              )}
              {item.cautionNote && (
                <div className="text-[10px] text-amber-200 flex items-start gap-1 pt-0.5">
                  <ShieldAlert size={12} className="text-amber-300 shrink-0 mt-0.5" />
                  <span>{t(item.cautionNote)}</span>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <section className="ios-glass-card rounded-3xl p-5 md:p-6 border border-sr-line space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-widest text-sr-accent flex items-center gap-1.5">
            <Pill size={12} />
            {t("Optional Support After Diet Plan")}
          </span>
          <h3 className="text-base font-bold text-sr-ink mt-0.5">
            {t("Personalized Supplement Guidance")}
          </h3>
          <p className="text-xs text-sr-muted mt-0.5">
            {t("Optional evidence-based support matched to your diet gap, training schedule, caffeine intake, and health screening.")}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="px-3.5 py-2 rounded-xl bg-sr-panel border border-sr-line text-xs font-bold text-sr-accent inline-flex items-center gap-1.5 hover:border-sr-accent/50"
        >
          <span>{expanded ? t("Hide Supplement Questions") : t("Customize Health & Intake Inputs")}</span>
          {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>

      {/* Expandable Screening Questionnaire */}
      {expanded && (
        <div className="p-4 rounded-2xl bg-sr-panel border border-sr-line space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-sr-muted block">
                {t("Estimated Protein From Food (g/day)")}
              </span>
              <input
                type="number"
                min={0}
                max={350}
                value={formState.dietaryProteinFromFoodG}
                onChange={(e) => updateField("dietaryProteinFromFoodG", Math.max(0, Number(e.target.value)))}
                className="w-full h-10 px-3 rounded-xl bg-sr-canvas border border-sr-line text-sr-ink font-mono"
              />
              <span className="text-[10px] text-sr-muted">
                {t("Daily target:")} {proteinTargetG}g
              </span>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-sr-muted block">
                {t("Fatty Fish Meals / Week")}
              </span>
              <select
                value={formState.fattyFishMealsPerWeek}
                onChange={(e) => updateField("fattyFishMealsPerWeek", Number(e.target.value))}
                className="w-full h-10 px-3 rounded-xl bg-sr-canvas border border-sr-line text-sr-ink"
              >
                <option value={0}>0 ({t("None")})</option>
                <option value={1}>1 {t("meal / week")}</option>
                <option value={2}>2+ {t("meals / week")}</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-sr-muted block">
                {t("Hours Between Workout & Sleep")}
              </span>
              <input
                type="number"
                min={1}
                max={16}
                value={formState.hoursBeforeSleep}
                onChange={(e) => updateField("hoursBeforeSleep", Math.max(1, Math.min(16, Number(e.target.value))))}
                className="w-full h-10 px-3 rounded-xl bg-sr-canvas border border-sr-line text-sr-ink font-mono"
              />
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-sr-muted block">
                {t("Coffees / Espressos Per Day (~85mg)")}
              </span>
              <input
                type="number"
                min={0}
                max={10}
                value={formState.coffeesPerDay}
                onChange={(e) => updateField("coffeesPerDay", Math.max(0, Number(e.target.value)))}
                className="w-full h-10 px-3 rounded-xl bg-sr-canvas border border-sr-line text-sr-ink font-mono"
              />
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-sr-muted block">
                {t("Energy Drinks Per Day (~160mg)")}
              </span>
              <input
                type="number"
                min={0}
                max={6}
                value={formState.energyDrinksPerDay}
                onChange={(e) => updateField("energyDrinksPerDay", Math.max(0, Number(e.target.value)))}
                className="w-full h-10 px-3 rounded-xl bg-sr-canvas border border-sr-line text-sr-ink font-mono"
              />
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-sr-muted block">
                {t("Existing Pre-Workout / Capsules (mg)")}
              </span>
              <input
                type="number"
                min={0}
                max={400}
                step={25}
                value={formState.existingPreWorkoutMg}
                onChange={(e) => updateField("existingPreWorkoutMg", Math.max(0, Number(e.target.value)))}
                className="w-full h-10 px-3 rounded-xl bg-sr-canvas border border-sr-line text-sr-ink font-mono"
              />
            </label>
          </div>

          {/* Goal-Specific & Medical Contraindication Flags */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-sr-line/40">
            {[
              { key: "lactoseIntolerant" as const, label: "Lactose intolerance" },
              ...(goal === "lose_weight"
                ? [{ key: "strugglesWithHungerOrFiber" as const, label: "Hungry in calorie deficit / low dietary fiber" }]
                : []),
              ...(goal === "build_muscle"
                ? [{ key: "strugglesWithCalories" as const, label: "Struggles to eat full calorie surplus from food" }]
                : []),
              { key: "hypertension" as const, label: "Hypertension (high blood pressure)" },
              { key: "arrhythmiaOrHeartCondition" as const, label: "Arrhythmia or heart condition" },
              { key: "severeAnxietyOrInsomnia" as const, label: "Severe anxiety or insomnia" },
              { key: "kidneyOrLiverCondition" as const, label: "Kidney or liver condition" },
              { key: "pregnantOrBreastfeeding" as const, label: "Pregnant or breastfeeding" },
              { key: "takesMedication" as const, label: "Takes regular prescription medication" },
              { key: "caffeineSensitive" as const, label: "Sensitive to caffeine" }
            ].map((item) => (
              <label key={item.key} className="flex items-center gap-2 p-2.5 rounded-xl bg-sr-canvas border border-sr-line">
                <input
                  type="checkbox"
                  checked={Boolean(formState[item.key])}
                  onChange={(e) => updateField(item.key, e.target.checked)}
                  className="accent-sr-brand"
                />
                <span className="text-[11px] text-sr-ink">{t(item.label)}</span>
              </label>
            ))}
          </div>

          {/* Recent Bloodwork / Deficiencies */}
          <div className="pt-2 border-t border-sr-line/40 space-y-2">
            <span className="text-[11px] font-semibold text-sr-muted block">
              {t("Confirmed Bloodwork Deficiencies or Clinician Evaluation Requests:")}
            </span>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: "vitamin_d", label: "Vitamin D" },
                  { id: "iron", label: "Iron / Ferritin" },
                  { id: "b12", label: "Vitamin B12" },
                  { id: "magnesium", label: "Magnesium" }
                ] as const
              ).map((def) => {
                const active = formState.confirmedDeficiencies.includes(def.id);
                return (
                  <button
                    key={def.id}
                    type="button"
                    onClick={() => toggleDeficiency(def.id)}
                    className={`px-3 py-1.5 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1 ${
                      active
                        ? "border-sr-accent bg-sr-brand/20 text-sr-accent"
                        : "border-sr-line bg-sr-canvas text-sr-muted"
                    }`}
                  >
                    {active && <CheckCircle2 size={12} />}
                    {t(def.label)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Caffeine Safety Meter */}
      <div className="p-3.5 rounded-2xl bg-sr-canvas border border-sr-line flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <Sparkles size={14} className="text-sr-accent" />
          <span className="font-semibold text-sr-ink">{t("Daily Caffeine Control:")}</span>
          <span className="font-mono text-sr-muted">
            {t("Baseline")} {plan.caffeineReport.baselineDailyCaffeineMg}mg +{" "}
            {t("Pre-Workout")} {plan.caffeineReport.recommendedPreWorkoutMg}mg ={" "}
            <strong className="text-sr-accent">
              {plan.caffeineReport.projectedTotalCaffeineMg} / {plan.caffeineReport.efsaMaxDailyMg} mg
            </strong>
          </span>
        </div>
        {plan.caffeineReport.preWorkoutBlocked && (
          <span className="text-[11px] font-mono text-amber-300">
            {t("Stimulant Pre-Workout Blocked")}
          </span>
        )}
      </div>

      {/* 3 Recommendation Tiers */}
      <div className="space-y-4">
        {renderTierList("1. Essentials", "Only what actively fills a real need", plan.essentials, "text-sr-accent")}
        {renderTierList("2. Optional Support", "Useful tools—never mandatory", plan.optionals, "text-[#28DA8B]")}
        {renderTierList("3. Medical / Lab Evaluation Only", "Requires clinician/bloodwork review", plan.medicalEvaluation, "text-amber-300")}
      </div>

      {plan.totalAddedFromSupplements.calories > 0 && (
        <div className="p-3 rounded-2xl bg-sr-panel border border-sr-line text-[11px] text-sr-muted flex items-start gap-2">
          <Info size={14} className="text-sr-accent shrink-0 mt-0.5" />
          <span>
            {t(
              "Macro Accounting: Whey, plant protein, and carb powders (+{0} kcal · {1}g P · {2}g C) replace equivalent calories inside your daily plan—never added uncounted on top.",
              plan.totalAddedFromSupplements.calories,
              plan.totalAddedFromSupplements.proteinG,
              plan.totalAddedFromSupplements.carbsG
            )}
          </span>
        </div>
      )}
    </section>
  );
}
