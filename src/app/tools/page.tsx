"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { LanguageDropdown } from "@/components/navigation/LanguageDropdown";
import { BrandMark } from "@/components/brand/BrandMark";
import {
  ACTIVITY_LEVEL_OPTIONS,
  calculateMifflinStJeorNutrition,
  type ActivityFactorValue
} from "@/lib/nutrition/mifflinStJeor";
import type { Gender } from "@/lib/engine/types";
import { Calculator, ArrowRight, Flame, Scale, Utensils, HelpCircle } from "lucide-react";

type CalculatorTab = "bmr" | "tdee" | "calories" | "weight_loss" | "muscle_gain" | "macros";

const TAB_CONFIG: { id: CalculatorTab; label: string; subtitle: string }[] = [
  {
    id: "bmr",
    label: "BMR Calculator",
    subtitle: "Basal Metabolic Rate at complete rest via Mifflin-St Jeor."
  },
  {
    id: "tdee",
    label: "TDEE Calculator",
    subtitle: "Total Daily Energy Expenditure using official 1.2–1.9 activity factors."
  },
  {
    id: "calories",
    label: "Calorie Calculator",
    subtitle: "Daily calorie targets across weight loss, maintenance, and muscle gain."
  },
  {
    id: "weight_loss",
    label: "Weight Loss",
    subtitle: "Sustainable TDEE − 300 kcal fat-loss target preserving strength."
  },
  {
    id: "muscle_gain",
    label: "Muscle Gain",
    subtitle: "Controlled TDEE + 300 kcal lean hypertrophy surplus."
  },
  {
    id: "macros",
    label: "Macro Calculator",
    subtitle: "Team Garradas split: 2.0 g/kg protein, 0.8 g/kg fat, remaining carbohydrates."
  }
];

export default function ToolsPage() {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<CalculatorTab>("tdee");
  const [gender, setGender] = useState<Gender>("male");
  const [age, setAge] = useState<number>(28);
  const [unitSystem, setUnitSystem] = useState<"metric" | "imperial">("metric");
  const [heightCm, setHeightCm] = useState<number>(178);
  const [weightKg, setWeightKg] = useState<number>(78);
  const [heightFt, setHeightFt] = useState<number>(5);
  const [heightIn, setHeightIn] = useState<number>(10);
  const [weightLbs, setWeightLbs] = useState<number>(172);
  const [activityFactor, setActivityFactor] = useState<ActivityFactorValue>(1.55);
  const [goal, setGoal] = useState<"lose_weight" | "maintain" | "build_muscle">("build_muscle");

  const effectiveHeightCm =
    unitSystem === "metric" ? heightCm : Math.round((heightFt * 12 + heightIn) * 2.54);
  const effectiveWeightKg =
    unitSystem === "metric" ? weightKg : Number((weightLbs * 0.45359237).toFixed(1));

  const effectiveGoal =
    activeTab === "weight_loss"
      ? "lose_weight"
      : activeTab === "muscle_gain"
      ? "build_muscle"
      : goal;

  const result = useMemo(
    () =>
      calculateMifflinStJeorNutrition({
        gender,
        age,
        heightCm: effectiveHeightCm,
        weightKg: effectiveWeightKg,
        activityLevel: activityFactor,
        goal: effectiveGoal
      }),
    [gender, age, effectiveHeightCm, effectiveWeightKg, activityFactor, effectiveGoal]
  );

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "ShapeRadar Mifflin-St Jeor Fitness & Nutrition Calculators",
    url: "https://www.shaperadar.com/tools",
    applicationCategory: "HealthApplication",
    operatingSystem: "Any",
    description:
      "Free Mifflin-St Jeor BMR, TDEE, Calorie, Weight Loss, Muscle Gain, and Macronutrient Calculators aligned with Team Garradas training."
  };

  return (
    <div className="min-h-screen bg-[#160e10] text-white flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <header className="sticky top-0 z-40 bg-[#160e10]/95 backdrop-blur-xl border-b border-white/10 px-4 py-3">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5">
            <BrandMark size={30} />
            <span className="font-extrabold tracking-tight text-sm sm:text-base">
              {t("ShapeRadar")}
            </span>
          </Link>

          <nav className="flex items-center gap-3 text-xs sm:text-sm">
            <Link href="/tools" className="font-bold text-[#ff858a]">
              {t("Tools & Calculators")}
            </Link>
            <LanguageDropdown />
            <Link
              href="/assessment"
              className="px-3.5 py-2 rounded-full bg-[#cf2234] hover:bg-[#e1273b] text-white font-bold text-xs flex items-center gap-1"
            >
              <span>{t("Start Assessment")}</span>
              <ArrowRight size={14} />
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-8 sm:py-12 space-y-8">
        <section className="text-center space-y-3 max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#cf2234]/15 border border-[#cf2234]/40 text-[#ff858a] text-xs font-mono uppercase">
            <Calculator size={13} />
            <span>{t("Free · No Account Required · Mifflin-St Jeor")}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
            {t("BMR, TDEE, Calorie & Macro Calculators")}
          </h1>
          <p className="text-sm text-white/70 leading-relaxed">
            {t(
              "Built on the validated Mifflin-St Jeor equation (mifflinstjeor.com) and Team Garradas macronutrient standards: 2.0 g/kg protein, 0.8 g/kg fat, and remaining carbohydrates."
            )}
          </p>
        </section>

        {/* Calculator Tabs */}
        <section aria-label={t("Calculator selector")} className="flex flex-wrap justify-center gap-2">
          {TAB_CONFIG.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-full text-xs font-bold border transition-all ${
                activeTab === tab.id
                  ? "bg-[#cf2234] border-[#ff858a] text-white shadow-[0_0_16px_rgba(207,34,52,0.4)]"
                  : "bg-[#221619] border-white/10 text-white/70 hover:text-white"
              }`}
            >
              {t(tab.label)}
            </button>
          ))}
        </section>

        {/* Calculator Card */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-[#221619] border border-white/10 rounded-3xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
              <div>
                <h2 className="text-lg font-extrabold text-white">
                  {t(TAB_CONFIG.find((x) => x.id === activeTab)?.label || "TDEE Calculator")}
                </h2>
                <p className="text-xs text-white/60">
                  {t(TAB_CONFIG.find((x) => x.id === activeTab)?.subtitle || "")}
                </p>
              </div>

              <div className="flex p-1 rounded-xl bg-[#160e10] border border-white/10 text-xs">
                <button
                  type="button"
                  onClick={() => setUnitSystem("metric")}
                  className={`px-3 py-1 rounded-lg font-bold ${
                    unitSystem === "metric" ? "bg-[#cf2234] text-white" : "text-white/60"
                  }`}
                >
                  {t("Metric (cm/kg)")}
                </button>
                <button
                  type="button"
                  onClick={() => setUnitSystem("imperial")}
                  className={`px-3 py-1 rounded-lg font-bold ${
                    unitSystem === "imperial" ? "bg-[#cf2234] text-white" : "text-white/60"
                  }`}
                >
                  {t("Imperial (ft/lb)")}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-white/70 block mb-1">{t("Biological Sex")}</label>
                <div className="grid grid-cols-2 gap-2">
                  {(["male", "female"] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGender(g)}
                      className={`h-10 rounded-xl border text-xs font-bold capitalize ${
                        gender === g
                          ? "bg-[#cf2234]/20 border-[#ff858a] text-white"
                          : "bg-[#160e10] border-white/10 text-white/60"
                      }`}
                    >
                      {t(g === "male" ? "Male (+5)" : "Female (-161)")}
                    </button>
                  ))}
                </div>
              </div>

              <label className="text-xs block">
                <span className="text-white/70 block mb-1">{t("Age (years)")}</span>
                <input
                  type="number"
                  min={18}
                  max={100}
                  value={age}
                  onChange={(e) => setAge(Math.max(18, Math.min(100, Number(e.target.value) || 18)))}
                  className="w-full h-10 px-3 rounded-xl bg-[#160e10] border border-white/10 text-white font-mono"
                />
              </label>
            </div>

            {unitSystem === "metric" ? (
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs block">
                  <span className="text-white/70 block mb-1">{t("Height (cm)")}</span>
                  <input
                    type="number"
                    min={120}
                    max={230}
                    value={heightCm}
                    onChange={(e) => setHeightCm(Number(e.target.value) || 175)}
                    className="w-full h-10 px-3 rounded-xl bg-[#160e10] border border-white/10 text-white font-mono"
                  />
                </label>
                <label className="text-xs block">
                  <span className="text-white/70 block mb-1">{t("Weight (kg)")}</span>
                  <input
                    type="number"
                    min={35}
                    max={250}
                    step="0.5"
                    value={weightKg}
                    onChange={(e) => setWeightKg(Number(e.target.value) || 75)}
                    className="w-full h-10 px-3 rounded-xl bg-[#160e10] border border-white/10 text-white font-mono"
                  />
                </label>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-3">
                <label className="text-xs block">
                  <span className="text-white/70 block mb-1">{t("Feet")}</span>
                  <input
                    type="number"
                    min={4}
                    max={7}
                    value={heightFt}
                    onChange={(e) => setHeightFt(Number(e.target.value) || 5)}
                    className="w-full h-10 px-3 rounded-xl bg-[#160e10] border border-white/10 text-white font-mono"
                  />
                </label>
                <label className="text-xs block">
                  <span className="text-white/70 block mb-1">{t("Inches")}</span>
                  <input
                    type="number"
                    min={0}
                    max={11}
                    value={heightIn}
                    onChange={(e) => setHeightIn(Number(e.target.value) || 9)}
                    className="w-full h-10 px-3 rounded-xl bg-[#160e10] border border-white/10 text-white font-mono"
                  />
                </label>
                <label className="text-xs block">
                  <span className="text-white/70 block mb-1">{t("Weight (lbs)")}</span>
                  <input
                    type="number"
                    min={80}
                    max={550}
                    value={weightLbs}
                    onChange={(e) => setWeightLbs(Number(e.target.value) || 170)}
                    className="w-full h-10 px-3 rounded-xl bg-[#160e10] border border-white/10 text-white font-mono"
                  />
                </label>
              </div>
            )}

            <div>
              <label className="text-xs text-white/70 block mb-1.5">
                {t("Activity Factor (Mifflin-St Jeor)")}
              </label>
              <select
                value={activityFactor}
                onChange={(e) => setActivityFactor(Number(e.target.value) as ActivityFactorValue)}
                className="w-full h-11 px-3 rounded-xl bg-[#160e10] border border-white/10 text-white text-xs sm:text-sm"
              >
                {ACTIVITY_LEVEL_OPTIONS.map((opt) => (
                  <option key={opt.factor} value={opt.factor}>
                    {t(opt.label)} — {t(opt.description)}
                  </option>
                ))}
              </select>
            </div>

            {activeTab !== "weight_loss" && activeTab !== "muscle_gain" && (
              <div>
                <label className="text-xs text-white/70 block mb-1.5">{t("Goal Adjustment")}</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: "lose_weight" as const, label: "Weight Loss (−300)" },
                    { id: "maintain" as const, label: "Maintenance (0)" },
                    { id: "build_muscle" as const, label: "Muscle Gain (+300)" }
                  ].map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setGoal(g.id)}
                      className={`p-2.5 rounded-xl border text-xs font-bold ${
                        goal === g.id
                          ? "bg-[#cf2234]/20 border-[#ff858a] text-white"
                          : "bg-[#160e10] border-white/10 text-white/60"
                      }`}
                    >
                      {t(g.label)}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Results Panel */}
          <div className="lg:col-span-5 bg-[#221619] border border-[#ff858a]/30 rounded-3xl p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono uppercase tracking-wider text-[#ff858a]">
                {t("Instant Metabolic Output")}
              </span>
              <Flame size={16} className="text-[#ff858a]" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-4 rounded-2xl bg-[#160e10] border border-white/10">
                <div className="text-[11px] font-mono uppercase text-white/60">{t("BMR (Resting)")}</div>
                <div className="text-2xl font-black font-mono text-white mt-1">
                  {result.bmr} <span className="text-xs font-normal text-white/60">kcal</span>
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-[#160e10] border border-white/10">
                <div className="text-[11px] font-mono uppercase text-white/60">
                  {t("TDEE (×{0})", result.activityFactor)}
                </div>
                <div className="text-2xl font-black font-mono text-[#ff858a] mt-1">
                  {result.tdee} <span className="text-xs font-normal text-white/60">kcal</span>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-gradient-to-br from-[#cf2234]/25 to-[#160e10] border border-[#ff858a]/40">
              <div className="text-[11px] font-mono uppercase text-[#ff858a]">
                {effectiveGoal === "lose_weight"
                  ? t("Weight Loss Daily Target (TDEE − 300 kcal)")
                  : effectiveGoal === "build_muscle"
                  ? t("Muscle Gain Daily Target (TDEE + 300 kcal)")
                  : t("Maintenance Daily Target (TDEE)")}
              </div>
              <div className="text-3xl font-black font-mono text-white mt-1">
                {result.targetCalories} <span className="text-sm font-normal text-white/70">kcal / day</span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                <Utensils size={14} className="text-[#ff858a]" />
                <span>{t("Daily Macronutrient Breakdown")}</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-3 rounded-xl bg-[#160e10] border border-white/10">
                  <div className="text-[10px] text-white/60 uppercase font-mono">{t("Protein")}</div>
                  <div className="text-lg font-extrabold font-mono text-[#ff858a]">{result.proteinG}g</div>
                  <div className="text-[10px] text-white/50">2.0 g/kg</div>
                </div>
                <div className="p-3 rounded-xl bg-[#160e10] border border-white/10">
                  <div className="text-[10px] text-white/60 uppercase font-mono">{t("Fats")}</div>
                  <div className="text-lg font-extrabold font-mono text-white">{result.fatG}g</div>
                  <div className="text-[10px] text-white/50">0.8 g/kg</div>
                </div>
                <div className="p-3 rounded-xl bg-[#160e10] border border-white/10">
                  <div className="text-[10px] text-white/60 uppercase font-mono">{t("Carbs")}</div>
                  <div className="text-lg font-extrabold font-mono text-white">{result.carbsG}g</div>
                  <div className="text-[10px] text-white/50">{t("Remainder")}</div>
                </div>
              </div>
            </div>

            <Link
              href={`/assessment?goal=${effectiveGoal}`}
              className="w-full h-12 rounded-2xl bg-[#cf2234] hover:bg-[#e1273b] text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(207,34,52,0.4)] transition-all"
            >
              <span>{t("Build Full Gym & Meal Plan From These Numbers")}</span>
              <ArrowRight size={16} />
            </Link>
          </div>
        </section>

        {/* Educational Explanations & Formulas (SEO/AEO/GEO) */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
          <article className="bg-[#221619] border border-white/10 rounded-3xl p-6 space-y-3">
            <h2 className="text-lg font-extrabold flex items-center gap-2">
              <Scale size={18} className="text-[#ff858a]" />
              <span>{t("How the Mifflin-St Jeor Equation Works")}</span>
            </h2>
            <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
              {t(
                "Published by Mifflin & St Jeor (1990), this equation estimates resting daily energy burn using weight (kg), height (cm), age (years), and biological sex:"
              )}
            </p>
            <ul className="text-xs font-mono text-white/80 space-y-1.5 bg-[#160e10] p-4 rounded-2xl border border-white/10">
              <li>Men: BMR = (10 × kg) + (6.25 × cm) − (5 × age) + 5</li>
              <li>Women: BMR = (10 × kg) + (6.25 × cm) − (5 × age) − 161</li>
              <li>TDEE = BMR × Factor (1.2 · 1.375 · 1.55 · 1.725 · 1.9)</li>
            </ul>
          </article>

          <article className="bg-[#221619] border border-white/10 rounded-3xl p-6 space-y-3">
            <h2 className="text-lg font-extrabold flex items-center gap-2">
              <HelpCircle size={18} className="text-[#ff858a]" />
              <span>{t("Frequently Asked Questions")}</span>
            </h2>
            <div className="space-y-3 text-xs sm:text-sm text-white/75 leading-relaxed">
              <div>
                <h3 className="font-bold text-white">{t("Why ±300 kcal instead of extreme cuts or bulks?")}</h3>
                <p>
                  {t(
                    "A controlled ±300 kcal step protects gym performance and lean tissue while allowing clean 14-day progress evaluations."
                  )}
                </p>
              </div>
              <div>
                <h3 className="font-bold text-white">{t("How are macros distributed?")}</h3>
                <p>
                  {t(
                    "Protein is anchored at 2.0 g/kg (4 kcal/g) and dietary fat at 0.8 g/kg (9 kcal/g), with remaining daily calories allocated to carbohydrates (4 kcal/g) to fuel progressive resistance training."
                  )}
                </p>
              </div>
            </div>
          </article>
        </section>
      </main>
    </div>
  );
}
