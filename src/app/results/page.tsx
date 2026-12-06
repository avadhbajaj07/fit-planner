"use client";

import { useLanguage } from "@/lib/i18n/LanguageContext";
import { BrandMark } from "@/components/brand/BrandMark";
import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import confetti from "canvas-confetti";
import {
  Sparkles,
  Calendar,
  Clock,
  Dumbbell,
  ShieldAlert,
  CheckCircle2,
  ChevronRight,
  ArrowRight,
  HelpCircle,
  Apple,
  RotateCcw,
  Scale,
  Flame,
  Activity,
  User,
  Heart,
  Zap,
  Check
} from "lucide-react";
import { loadAssessmentProgress } from "@/lib/assessment/storage";
import { generateWorkoutPlan } from "@/lib/engine/recommendation";
import { GeneratedPlan, AssessmentAnswers } from "@/lib/engine/types";
import { BodyDiagram } from "@/components/assessment/BodyDiagram";

export default function ResultsPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const [answers, setAnswers] = useState<AssessmentAnswers | null>(null);
  const [plan, setPlan] = useState<GeneratedPlan | null>(null);

  useEffect(() => {
    const data = loadAssessmentProgress();
    setAnswers(data);
    const generated = generateWorkoutPlan(data);
    setPlan(generated);

    // Fire celebratory confetti on arrival
    try {
      confetti({
        particleCount: 55,
        spread: 65,
        origin: { y: 0.65 },
        colors: ["#ff858a", "#ff858a", "#FFFFFF"]
      });
    } catch (e) {
      // ignore
    }
  }, []);

  if (!plan || !answers) {
    return (
      <div className="min-h-screen bg-sr-canvas flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-2 border-sr-accent border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-sr-muted">{t("Calibrating your customized plan...")}</p>
        </div>
      </div>
    );
  }

  const splitFormatted =
    plan.split === "full_body"
      ? "Full Body Strength"
      : plan.split === "upper_lower"
      ? "Upper / Lower Split"
      : "Push / Pull / Legs Split";

  const goalName =
    answers.goal === "build_muscle"
      ? "Muscle Hypertrophy & Strength"
      : answers.goal === "lose_weight"
      ? "Fat Loss & Metabolic Conditioning"
      : answers.goal === "gain_weight"
      ? "Muscle Mass & Caloric Surplus"
      : answers.goal === "improve_fitness"
      ? "Cardiorespiratory Stamina"
      : "Sustainable Functional Health";

  // Calorie & Macro calculations
  const weight = answers.weightKg || 78;
  const isLoss = answers.goal === "lose_weight";
  const isGain = answers.goal === "gain_weight" || answers.goal === "build_muscle";
  const baseCalories = Math.round(weight * 24 * 1.35);
  const targetCalories = isLoss ? baseCalories - 450 : isGain ? baseCalories + 300 : baseCalories;
  const targetProteinGrams = Math.round(weight * 2.0);
  const targetFatsGrams = Math.round((targetCalories * 0.25) / 9);
  const targetCarbsGrams = Math.round((targetCalories - targetProteinGrams * 4 - targetFatsGrams * 9) / 4);

  return (
    <div className="min-h-[100dvh] bg-sr-canvas text-sr-ink flex flex-col justify-between selection:bg-sr-accent selection:text-[#000000]">
      {/* iOS Navigation Header */}
      <header className="sticky top-0 z-40 bg-sr-canvas/95 backdrop-blur-xl border-b border-sr-line px-4 py-3">
        <div className="max-w-md md:max-w-2xl mx-auto flex items-center justify-between">
          <Link
            href="/assessment"
            className="text-xs text-sr-accent font-semibold flex items-center gap-1 active:opacity-70"
          >
            <span>{t("← Edit Answers")}</span>
          </Link>
          <div className="text-center">
            <div className="mb-1 flex justify-center"><BrandMark size={30} /></div>
            <h1 className="text-sm font-extrabold text-sr-ink">{t("Your Blueprint")}</h1>
          </div>
          <Link
            href="/auth/signup"
            className="text-xs font-bold text-sr-accent hover:underline"
          >
            {t("Create Account")}
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-md md:max-w-2xl w-full mx-auto px-4 py-6 space-y-6">
        {/* Step 2 Header Banner */}
        <div className="rounded-3xl p-6 bg-sr-panel border border-sr-line relative overflow-hidden shadow-[0_0_30px_rgba(255,48,56,0.08)]">
          <div className="absolute -top-12 -right-12 w-48 h-48 bg-sr-accent/15 rounded-full blur-3xl pointer-events-none" />

          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sr-accent/15 text-sr-accent border border-sr-accent/30 text-xs font-semibold mb-2">
                <Sparkles size={13} />
                <span>{t("22-Point Assessment Complete")}</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-sr-ink tracking-tight">
                {t(splitFormatted)}
              </h2>
              <p className="text-xs text-sr-muted mt-1">
                {t("Calibrated for") + " "} {t(goalName)} · {answers.fitnessLevel?.replace(/_/g, " ")} {" " + t("level") + " "}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="bg-sr-raised px-3.5 py-2.5 rounded-2xl border border-sr-line text-center">
                <div className="text-[10px] text-sr-muted uppercase font-mono">{t("Frequency")}</div>
                <div className="text-lg font-bold font-mono text-sr-accent">
                  {plan.daysPerWeek} <span className="text-xs text-sr-muted">{t("days")}</span>
                </div>
              </div>
              <div className="bg-sr-raised px-3.5 py-2.5 rounded-2xl border border-sr-line text-center">
                <div className="text-[10px] text-sr-muted uppercase font-mono">{t("Duration")}</div>
                <div className="text-lg font-bold font-mono text-sr-accent">
                  {plan.durationMinutes} <span className="text-xs text-sr-muted">{t("min")}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Safety Notice if Restricted Mode */}
          {plan.isRestrictedMode && plan.safetyNotice && (
            <div className="mt-5 p-3.5 rounded-2xl bg-amber-950/30 border border-amber-500/40 flex items-start gap-3">
              <ShieldAlert size={18} className="text-amber-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-bold text-amber-400">{t("Restricted Mode Active")}</h4>
                <p className="text-xs text-sr-ink mt-0.5 leading-relaxed">
                  {t(plan.safetyNotice)}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Biometrics & Body Composition Card */}
        <div className="rounded-3xl p-5 bg-sr-panel border border-sr-line">
          <h3 className="text-sm font-bold text-sr-ink flex items-center gap-2 mb-3">
            <Scale size={16} className="text-sr-accent" />
            <span>{t("Biometric Profile & Body Composition")}</span>
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-2xl bg-sr-raised border border-sr-line">
              <span className="text-[10px] text-sr-muted uppercase font-mono block">{t("Height")}</span>
              <span className="text-base font-bold font-mono text-sr-ink">
                {answers.heightCm || 178} {" " + t("cm") + " "}
              </span>
            </div>
            <div className="p-3 rounded-2xl bg-sr-raised border border-sr-line">
              <span className="text-[10px] text-sr-muted uppercase font-mono block">{t("Weight")}</span>
              <span className="text-base font-bold font-mono text-sr-ink">
                {answers.weightKg || 78} {" " + t("kg") + " "}
              </span>
            </div>
            <div className="p-3 rounded-2xl bg-sr-raised border border-sr-line">
              <span className="text-[10px] text-sr-muted uppercase font-mono block">{t("Target")}</span>
              <span className="text-base font-bold font-mono text-sr-accent">
                {answers.targetWeightKg ? t("{0} kg", answers.targetWeightKg) : t("Maintenance")}
              </span>
            </div>
            <div className="p-3 rounded-2xl bg-sr-raised border border-sr-line">
              <span className="text-[10px] text-sr-muted uppercase font-mono block">{t("Body Shape")}</span>
              <span className="text-base font-bold font-mono text-sr-ink capitalize">
                {answers.bodyShape ? answers.bodyShape.replace(/_/g, " ") : t("Average")}
              </span>
            </div>
          </div>
        </div>

        {/* Nutrition Guidance Card */}
        <div className="rounded-3xl p-5 bg-sr-panel border border-sr-line">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-sr-ink flex items-center gap-2">
              <Apple size={16} className="text-sr-accent" />
              <span>{t("Calibrated Daily Nutrition & Macros")}</span>
            </h3>
            <span className="text-[11px] font-mono text-sr-muted capitalize">
              {answers.dietType?.replace(/_/g, " ") || t("Flexible Diet")} · {answers.mealsPerDay || 3} {" " + t("Meals/Day") + " "}
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2 text-center">
            <div className="p-3 rounded-2xl bg-sr-raised border border-sr-line">
              <div className="text-[10px] text-sr-muted uppercase font-mono">{t("Calories")}</div>
              <div className="text-lg font-bold font-mono text-sr-ink mt-0.5">
                {targetCalories}
              </div>
              <div className="text-[10px] text-sr-muted">{t("kcal/day")}</div>
            </div>
            <div className="p-3 rounded-2xl bg-sr-raised border border-sr-line">
              <div className="text-[10px] text-sr-muted uppercase font-mono">{t("Protein")}</div>
              <div className="text-lg font-bold font-mono text-sr-accent mt-0.5">
                {targetProteinGrams}g
              </div>
              <div className="text-[10px] text-sr-muted">{t("2.0g/kg")}</div>
            </div>
            <div className="p-3 rounded-2xl bg-sr-raised border border-sr-line">
              <div className="text-[10px] text-sr-muted uppercase font-mono">{t("Carbs")}</div>
              <div className="text-lg font-bold font-mono text-sr-ink mt-0.5">
                {targetCarbsGrams}g
              </div>
              <div className="text-[10px] text-sr-muted">{t("energy")}</div>
            </div>
            <div className="p-3 rounded-2xl bg-sr-raised border border-sr-line">
              <div className="text-[10px] text-sr-muted uppercase font-mono">{t("Fats")}</div>
              <div className="text-lg font-bold font-mono text-sr-ink mt-0.5">
                {targetFatsGrams}g
              </div>
              <div className="text-[10px] text-sr-muted">{t("hormones")}</div>
            </div>
          </div>
        </div>

        {/* 7-Day Training Cadence */}
        <div className="rounded-3xl p-5 bg-sr-panel border border-sr-line">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-sr-ink flex items-center gap-2">
              <Calendar size={16} className="text-sr-accent" />
              <span>{t("Proposed 7-Day Workout Cadence")}</span>
            </h3>
            <span className="text-xs text-sr-muted font-mono">
              {plan.daysPerWeek} {" " + t("active /") + " "} {7 - plan.daysPerWeek} {" " + t("rest") + " "}
            </span>
          </div>

          <div className="space-y-2">
            {plan.weeklySessions.map((session) => (
              <div
                key={session.id}
                className={`p-3 rounded-2xl border flex items-center justify-between transition-colors ${
                  session.isRestDay
                    ? "bg-[#0A0A0A] border-[#1C1C1C] text-[#666666]"
                    : "bg-sr-raised border-[#262626] text-sr-ink"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="w-8 text-xs font-mono font-bold text-sr-accent">
                    {session.dayName.slice(0, 3)}
                  </span>
                  <div>
                    <div className="text-sm font-semibold leading-tight">
                      {t(session.title)}
                    </div>
                    <div className="text-[11px] text-sr-muted">
                      {session.isRestDay
                        ? t("Active mobility & muscle recovery")
                        : t("{0} Exercises · {1} min", session.exercises.length, session.estimatedDuration)}
                    </div>
                  </div>
                </div>
                <span
                  className={`text-[10px] px-2.5 py-1 rounded-full font-mono ${
                    session.isRestDay
                      ? "bg-[#101010] text-[#666666] border border-sr-line"
                      : "bg-sr-accent/15 text-sr-accent font-bold border border-sr-accent/30"
                  }`}
                >
                  {session.isRestDay ? t("Rest") : t("Training")}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* "Why This Plan" (Transparent Recommendation Engine) */}
        <div className="rounded-3xl p-5 bg-sr-panel border border-sr-line">
          <div className="flex items-center gap-2 mb-3">
            <HelpCircle size={16} className="text-sr-accent" />
            <h3 className="text-sm font-bold text-sr-ink">
              {t("Why This Plan? (Transparent Engine Rationale)")}
            </h3>
          </div>
          <p className="text-xs text-sr-muted mb-3 leading-relaxed">
            {t("Every parameter is calculated deterministically from your 22 assessment answers:")}
          </p>

          <div className="space-y-2">
            {plan.rationale.map((point, index) => (
              <div
                key={index}
                className="p-3 rounded-xl bg-sr-raised border border-sr-line flex items-start gap-2.5"
              >
                <div className="w-5 h-5 rounded-full bg-sr-accent/15 text-sr-accent text-[11px] font-mono font-bold flex items-center justify-center shrink-0 mt-0.5">
                  {index + 1}
                </div>
                <div className="text-xs text-sr-ink leading-relaxed">{point}</div>
              </div>
            ))}
          </div>
        </div>
      </main>

      {/* iOS Sticky Thumb Action (Step 3: Create Account) */}
      <footer className="sticky bottom-0 z-40 bg-[#000000]/90 backdrop-blur-xl border-t border-sr-line px-4 py-3 pb-safe">
        <div className="max-w-md md:max-w-2xl mx-auto flex items-center gap-3">
          <Link
            href="/auth/signup"
            className="w-full h-[52px] rounded-2xl bg-sr-brand text-white font-extrabold text-base flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(255,48,56,0.35)] active:scale-[0.98] transition-all hover:bg-sr-brand-hover"
          >
            <span>{t("Save My Plan & Create Account")}</span>
            <ArrowRight size={18} strokeWidth={3} />
          </Link>
        </div>
      </footer>
    </div>
  );
}
