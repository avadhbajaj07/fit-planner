"use client";

import { useLanguage } from "@/lib/i18n/LanguageContext";
import { LanguageButton } from "@/components/navigation/LanguageButton";
import { BrandMark } from "@/components/brand/BrandMark";
import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  Zap,
  Check,
  Moon,
  Sun,
  X,
  Plus,
  Minus,
  Dumbbell
} from "lucide-react";
import {
  AssessmentAnswers,
  Goal,
  FitnessLevel,
  RestrictionType,
  DailyActivity,
  DietType,
  FoodIntolerance,
  MealsPerDay
} from "@/lib/engine/types";
import {
  loadAssessmentProgress,
  completeAssessmentProgress,
  saveAssessmentProgress
} from "@/lib/assessment/storage";
import { ACTIVITY_LEVEL_OPTIONS, normalizeMethodologyGoal } from "@/lib/nutrition/mifflinStJeor";
import { ConsentModal } from "@/components/assessment/ConsentModal";
import { useTheme } from "@/lib/theme/ThemeContext";

/**
 * Team Garradas Gym-Only Assessment
 * 12 streamlined questions + Step 13 analysis
 * 1 Gender · 2 Age · 3 Main Goal · 4 Experience · 5 Height · 6 Current Weight ·
 * 7 Target Weight · 8 Activity Level (1.2–1.9) · 9 Gym Frequency (2–5d) ·
 * 10 Physical Limitations · 11 Diet & Intolerances · 12 Meals/Day & Disliked Foods · 13 Analysis
 */
const TOTAL_STEPS = 13;
const QUESTION_COUNT = 12;
const EXPRESS_STEP_CHAIN = [1, 2, 3, 4, 8, 9, 13];

const STEPS_WITH_CONTINUE_BUTTON = new Set([
  2,  // Age (exact stepper)
  5,  // Height
  6,  // Current Weight
  7,  // Target Weight
  9,  // Gym Frequency (allows optional 3-day PPL selection for Interm./Adv.)
  10, // Physical Limitations (multi-select + ConsentModal)
  11, // Diet Type & Intolerances (multi-select intolerances)
  12  // Meals/Day & Disliked Foods
]);

export interface AgeBracketConfig {
  bracket: "18_29" | "30_39" | "40_49" | "50_plus";
  label: string;
  minAge: number;
  maxAge: number;
  defaultAge: number;
  maleImg: string;
  femaleImg: string;
}

export const AGE_BRACKETS: AgeBracketConfig[] = [
  {
    bracket: "18_29",
    label: "Age: 18-29",
    minAge: 18,
    maxAge: 29,
    defaultAge: 24,
    maleImg: "/images/fit-planner/age/age_18_29.png",
    femaleImg: "/images/fit-planner/age/female/18_29.png"
  },
  {
    bracket: "30_39",
    label: "Age: 30-39",
    minAge: 30,
    maxAge: 39,
    defaultAge: 34,
    maleImg: "/images/fit-planner/age/age_30_39.png",
    femaleImg: "/images/fit-planner/age/female/30_39.png"
  },
  {
    bracket: "40_49",
    label: "Age: 40-49",
    minAge: 40,
    maxAge: 49,
    defaultAge: 44,
    maleImg: "/images/fit-planner/age/age_40_49.png",
    femaleImg: "/images/fit-planner/age/female/40_49.png"
  },
  {
    bracket: "50_plus",
    label: "Age: 50+",
    minAge: 50,
    maxAge: 85,
    defaultAge: 54,
    maleImg: "/images/fit-planner/age/age_50_plus.png",
    femaleImg: "/images/fit-planner/age/female/50_plus.png"
  }
];

export default function AssessmentPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const { resolvedTheme, toggleTheme } = useTheme();

  const [step, setStep] = useState(1);
  const [isExpressMode, setIsExpressMode] = useState(false);

  const [answers, setAnswers] = useState<AssessmentAnswers>({
    gender: "male",
    age: 28,
    ageBracket: "18_29",
    goal: "build_muscle",
    fitnessLevel: "beginner",
    heightCm: 178,
    isHeightImperial: false,
    weightKg: 78,
    isWeightImperial: false,
    targetWeightKg: 82,
    location: "gym",
    equipment: ["fully_equipped_gym"],
    daysPerWeek: 3,
    durationMinutes: 60,
    dailyActivity: "moderately_active",
    sleepHours: "7_to_8",
    restrictions: ["none"],
    dietType: "flexible",
    muscleFocus: [],
    foodIntolerances: ["none"],
    hasDislikedFoods: false,
    dislikedFoodsText: "",
    mealsPerDay: "3",
    healthConsentGiven: false
  });

  useEffect(() => {
    const saved = loadAssessmentProgress();
    if (Object.keys(saved).length > 0) {
      setAnswers((prev) => ({
        ...prev,
        ...saved,
        goal: normalizeMethodologyGoal(saved.goal || prev.goal),
        location: "gym",
        equipment: ["fully_equipped_gym"],
        muscleFocus: []
      }));
    }
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("mode") === "express") {
        setIsExpressMode(true);
      }
      const goalParam = params.get("goal");
      if (goalParam) {
        const mappedGoal: Goal = normalizeMethodologyGoal(goalParam);
        setAnswers((prev) => ({ ...prev, goal: mappedGoal }));
      }
    }
  }, []);

  const [isAdvancing, setIsAdvancing] = useState(false);
  const [showConsentModal, setShowConsentModal] = useState(false);
  const [isUnderage, setIsUnderage] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [analysisStepIndex, setAnalysisStepIndex] = useState(0);

  useEffect(() => {
    setIsAdvancing(false);
  }, [step]);

  const updateAnswers = (partial: Partial<AssessmentAnswers>) => {
    const next: AssessmentAnswers = {
      ...answers,
      ...partial,
      location: "gym",
      equipment: ["fully_equipped_gym"],
      muscleFocus: []
    };
    setAnswers(next);
    saveAssessmentProgress(
      next.healthConsentGiven ? next : { ...next, restrictions: ["none"] },
      false
    );
  };

  const selectAndAutoAdvance = (partial: Partial<AssessmentAnswers>) => {
    if (isAdvancing) return;
    updateAnswers(partial);
    setIsAdvancing(true);

    setTimeout(() => {
      setStep((s) => {
        if (isExpressMode) {
          const currentIdx = EXPRESS_STEP_CHAIN.indexOf(s);
          if (currentIdx !== -1 && currentIdx < EXPRESS_STEP_CHAIN.length - 1) {
            return EXPRESS_STEP_CHAIN[currentIdx + 1];
          }
          completeAssessmentProgress();
          router.push("/results");
          return s;
        }
        const next = s + 1;
        if (next > TOTAL_STEPS) {
          completeAssessmentProgress();
          router.push("/results");
          return s;
        }
        return next;
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    }, 260);
  };

  useEffect(() => {
    if (step === TOTAL_STEPS) {
      const interval = setInterval(() => {
        setAnalysisProgress((prev) => {
          if (prev >= 100) {
            clearInterval(interval);
            setTimeout(() => {
              completeAssessmentProgress(answers);
              router.push("/results");
            }, 500);
            return 100;
          }
          const next = prev + 4;
          if (next > 25 && next <= 50) setAnalysisStepIndex(1);
          else if (next > 50 && next <= 75) setAnalysisStepIndex(2);
          else if (next > 75 && next <= 90) setAnalysisStepIndex(3);
          else if (next > 90) setAnalysisStepIndex(4);
          return next;
        });
      }, 65);
      return () => clearInterval(interval);
    }
  }, [step, router, answers]);

  const nextStep = () => {
    if (step === 2 && answers.age && answers.age < 18) {
      setIsUnderage(true);
      return;
    }
    if (step === 10 && (!answers.restrictions || answers.restrictions.length === 0)) {
      updateAnswers({ restrictions: ["none"] });
    }
    if (
      step === 10 &&
      answers.restrictions &&
      answers.restrictions.some((r) => r !== "none") &&
      !answers.healthConsentGiven
    ) {
      setShowConsentModal(true);
      return;
    }

    if (isExpressMode) {
      const currentIdx = EXPRESS_STEP_CHAIN.indexOf(step);
      if (currentIdx !== -1 && currentIdx < EXPRESS_STEP_CHAIN.length - 1) {
        setStep(EXPRESS_STEP_CHAIN[currentIdx + 1]);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      completeAssessmentProgress(answers);
      router.push("/results");
      return;
    }

    if (step < TOTAL_STEPS) {
      setStep((s) => s + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      completeAssessmentProgress(answers);
      router.push("/results");
    }
  };

  const prevStep = () => {
    if (isExpressMode) {
      const currentIdx = EXPRESS_STEP_CHAIN.indexOf(step);
      if (currentIdx > 0) {
        setStep(EXPRESS_STEP_CHAIN[currentIdx - 1]);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      router.push("/");
      return;
    }

    if (step > 1) {
      setStep((s) => s - 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      router.push("/");
    }
  };

  const getQuestionNumberDisplay = () => {
    if (step === TOTAL_STEPS) return null;
    if (isExpressMode) {
      const idx = EXPRESS_STEP_CHAIN.indexOf(step);
      if (idx === -1 || idx >= EXPRESS_STEP_CHAIN.length - 1) return null;
      return `${idx + 1}/${EXPRESS_STEP_CHAIN.length - 1} · Express`;
    }
    return `${step}/${QUESTION_COUNT}`;
  };

  const expressQuestionTotal = EXPRESS_STEP_CHAIN.length - 1;
  const questionProgressPct = isExpressMode
    ? Math.min(100, Math.round(((Math.max(0, EXPRESS_STEP_CHAIN.indexOf(step)) + 1) / expressQuestionTotal) * 100))
    : Math.min(100, Math.round((Math.min(step, QUESTION_COUNT) / QUESTION_COUNT) * 100));

  return (
    <div className="min-h-[100dvh] bg-sr-canvas text-sr-ink flex flex-col justify-between selection:bg-sr-accent selection:text-[#000000]">
      <header className="sticky top-0 z-40 bg-sr-canvas/95 backdrop-blur-xl border-b border-sr-line px-4 pt-3 pb-2.5">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <button
            onClick={prevStep}
            className="w-9 h-9 rounded-full bg-sr-panel border border-sr-line flex items-center justify-center text-sr-muted hover:text-sr-accent active:scale-95 transition-all"
            aria-label={t("Back")}
          >
            <ChevronLeft size={20} />
          </button>

          <div className="flex-1 mx-4">
            <div className="w-full bg-sr-raised h-1.5 rounded-full overflow-hidden">
              <motion.div
                className="bg-sr-accent h-full rounded-full shadow-[0_0_8px_#ff858a]"
                animate={{ width: `${questionProgressPct}%` }}
                transition={{ duration: 0.3 }}
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-sr-muted hover:text-sr-accent transition-colors border border-white/5"
              title={resolvedTheme === "dark" ? t("Switch to Light Mode") : t("Switch to Dark Mode")}
              aria-label={t("Toggle theme")}
            >
              {resolvedTheme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
            </button>
            <LanguageButton compact />
            <div className="flex items-center gap-2">
              {getQuestionNumberDisplay() && (
                <span className="text-[11px] font-mono font-semibold text-sr-muted">{getQuestionNumberDisplay()}</span>
              )}
              <BrandMark size={28} />
            </div>
          </div>
        </div>
      </header>

      {step !== TOTAL_STEPS && (
        <div className="bg-sr-canvas border-b border-sr-line py-1.5 px-4">
          <div className="max-w-md mx-auto flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setIsExpressMode(true);
                  if (!EXPRESS_STEP_CHAIN.includes(step)) {
                    setStep(1);
                  }
                }}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-all flex items-center gap-1.5 ${
                  isExpressMode
                    ? "bg-sr-brand text-white shadow-[0_0_12px_rgba(255,48,56,0.35)]"
                    : "bg-sr-raised text-sr-muted hover:text-sr-ink"
                }`}
              >
                <Zap size={11} className={isExpressMode ? "fill-black" : ""} />
                <span>{t("Express (6 Qs)")}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsExpressMode(false)}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-all flex items-center gap-1.5 ${
                  !isExpressMode
                    ? "bg-sr-brand text-white shadow-[0_0_12px_rgba(255,48,56,0.35)]"
                    : "bg-sr-raised text-sr-muted hover:text-sr-ink"
                }`}
              >
                <span>{t("Full Precision (12 Qs)")}</span>
              </button>
            </div>
            <span className="text-[10px] font-mono text-sr-accent flex items-center gap-1">
              <Dumbbell size={11} />
              {t("Gym Only")}
            </span>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-md w-full mx-auto px-4 py-6 flex flex-col justify-between">
        <AnimatePresence mode="wait">
          {/* STEP 1: Gender */}
          {step === 1 && (
            <motion.div
              key="step-1"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex-1 flex flex-col"
            >
              <div className="text-center mb-6">
                <span className="text-[11px] font-mono uppercase tracking-widest text-sr-accent">
                  {t("Question 1 · Team Garradas Gym Intake")}
                </span>
                <h1 className="text-2xl font-extrabold text-sr-ink mt-1 tracking-tight">
                  {t("What is your gender?")}
                </h1>
                <p className="text-xs text-sr-muted mt-1">
                  {t("Calibrates male/female Ruben Garradas splits and Mifflin-St Jeor BMR.")}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3.5 my-auto">
                <button
                  type="button"
                  onClick={() => selectAndAutoAdvance({ gender: "male" })}
                  className={`relative overflow-hidden rounded-2xl border transition-all text-left flex flex-col items-center justify-end p-4 h-64 ${
                    answers.gender === "male"
                      ? "border-sr-accent bg-sr-panel shadow-[0_0_20px_rgba(255,48,56,0.25)] ring-1 ring-sr-accent"
                      : "border-sr-line bg-sr-panel hover:border-[#333333]"
                  }`}
                >
                  <div className="absolute inset-x-0 bottom-0 top-2 z-0">
                    <Image
                      src="/images/fit-planner/at_the_gym_workout.png"
                      alt=""
                      fill
                      sizes="(max-width: 448px) 50vw, 200px"
                      className="object-cover object-top opacity-85"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#000000] via-[#000000]/40 to-transparent" />
                  </div>
                  <div className="relative z-10 w-full flex items-center justify-between">
                    <span className="font-bold text-lg text-white">{t("Male")}</span>
                    {answers.gender === "male" && (
                      <div className="w-6 h-6 rounded-full bg-sr-brand text-white flex items-center justify-center font-bold">
                        <Check size={14} strokeWidth={3} />
                      </div>
                    )}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => selectAndAutoAdvance({ gender: "female" })}
                  className={`relative overflow-hidden rounded-2xl border transition-all text-left flex flex-col items-center justify-end p-4 h-64 ${
                    answers.gender === "female"
                      ? "border-sr-accent bg-sr-panel shadow-[0_0_20px_rgba(255,48,56,0.25)] ring-1 ring-sr-accent"
                      : "border-sr-line bg-sr-panel hover:border-[#333333]"
                  }`}
                >
                  <div className="absolute inset-x-0 bottom-0 top-2 z-0">
                    <Image
                      src="/images/fit-planner/confident_athlete_with_rolled_yoga_mat.png"
                      alt=""
                      fill
                      sizes="(max-width: 448px) 50vw, 200px"
                      className="object-cover object-top opacity-85"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#000000] via-[#000000]/40 to-transparent" />
                  </div>
                  <div className="relative z-10 w-full flex items-center justify-between">
                    <span className="font-bold text-lg text-white">{t("Female")}</span>
                    {answers.gender === "female" && (
                      <div className="w-6 h-6 rounded-full bg-sr-brand text-white flex items-center justify-center font-bold">
                        <Check size={14} strokeWidth={3} />
                      </div>
                    )}
                  </div>
                </button>
              </div>

              <button
                type="button"
                onClick={() => selectAndAutoAdvance({ gender: "prefer_not_to_say" })}
                className={`mt-3 p-3 rounded-2xl border flex items-center justify-between transition-all ${
                  answers.gender === "prefer_not_to_say"
                    ? "border-sr-accent bg-sr-panel shadow-[0_0_16px_rgba(255,48,56,0.2)] text-sr-accent"
                    : "border-sr-line bg-sr-canvas text-sr-muted hover:text-sr-ink"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl overflow-hidden bg-sr-raised border border-sr-line shrink-0">
                    <img
                      src="/images/fit-planner/gender_prefer_not_to_say.png"
                      alt={t("Prefer not to say")}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <span className="text-xs font-bold text-sr-ink">{t("Prefer not to say")}</span>
                </div>
                {answers.gender === "prefer_not_to_say" && (
                  <div className="w-5 h-5 rounded-full bg-sr-brand text-white flex items-center justify-center font-bold">
                    <Check size={12} strokeWidth={3} />
                  </div>
                )}
              </button>
            </motion.div>
          )}

          {/* STEP 2: Age */}
          {step === 2 && (() => {
            const isFemale = answers.gender === "female";
            const currentBracket =
              AGE_BRACKETS.find((b) => b.bracket === answers.ageBracket) || AGE_BRACKETS[0];
            const currentAge =
              answers.age && answers.age >= currentBracket.minAge && answers.age <= currentBracket.maxAge
                ? answers.age
                : currentBracket.defaultAge;

            return (
              <motion.div
                key="step-2"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="flex-1 flex flex-col"
              >
                <div className="text-center mb-6">
                  <span className="text-[11px] font-mono uppercase tracking-widest text-sr-accent">
                    {t("Question 2 · Biometrics")}
                  </span>
                  <h1 className="text-2xl font-extrabold text-sr-ink mt-1 tracking-tight">
                    {t("Choose your age")}
                  </h1>
                  <p className="text-xs text-sr-muted mt-1">
                    {t("Used directly in Mifflin-St Jeor metabolic calculation.")}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 mb-5">
                  {AGE_BRACKETS.map((item) => {
                    const isSelected = answers.ageBracket === item.bracket;
                    const imageSrc = isFemale ? item.femaleImg : item.maleImg;
                    return (
                      <button
                        key={item.bracket}
                        type="button"
                        onClick={() => {
                          let newAge = answers.age;
                          if (!newAge || newAge < item.minAge || newAge > item.maxAge) {
                            newAge = item.defaultAge;
                          }
                          setIsUnderage(false);
                          updateAnswers({ ageBracket: item.bracket, age: newAge });
                        }}
                        className={`group relative overflow-hidden rounded-2xl border transition-all text-left flex flex-col justify-end p-3 h-40 ${
                          isSelected
                            ? "border-sr-accent bg-sr-panel shadow-[0_0_16px_rgba(255,48,56,0.2)] ring-1 ring-sr-accent"
                            : "border-sr-line bg-sr-panel hover:border-[#333333]"
                        }`}
                      >
                        <div className="absolute inset-0 z-0 bg-sr-canvas">
                          <img
                            src={imageSrc}
                            alt={t(item.label)}
                            className="w-full h-full object-cover object-top opacity-75 group-hover:scale-105 transition-transform duration-500"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-[#000000] via-[#000000]/40 to-transparent" />
                        </div>
                        <div className="relative z-10 flex items-center justify-between w-full">
                          <span className="font-bold text-sm text-sr-ink">{t(item.label)}</span>
                          {isSelected && (
                            <div className="w-5 h-5 rounded-full bg-sr-brand text-white flex items-center justify-center font-bold">
                              <Check size={12} strokeWidth={3} />
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="p-4 rounded-2xl bg-sr-panel border border-sr-line flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-sr-muted font-medium block">{t("Exact Age")}</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-sr-raised text-sr-accent border border-sr-accent/30">
                        {currentBracket.bracket === "50_plus"
                          ? t("50+ years")
                          : `${currentBracket.minAge}–${currentBracket.maxAge} ${t("years")}`}
                      </span>
                    </div>
                    <div className="flex items-baseline gap-1.5 mt-1">
                      <input
                        type="number"
                        min={18}
                        max={85}
                        aria-label={t("Exact Age")}
                        value={currentAge}
                        onChange={(e) => {
                          const raw = Number(e.target.value);
                          if (!Number.isFinite(raw)) return;
                          const clamped = Math.max(18, Math.min(85, Math.round(raw)));
                          const matched =
                            AGE_BRACKETS.find((b) => clamped >= b.minAge && clamped <= b.maxAge) ||
                            AGE_BRACKETS[AGE_BRACKETS.length - 1];
                          setIsUnderage(false);
                          updateAnswers({ age: clamped, ageBracket: matched.bracket });
                        }}
                        className="w-16 bg-transparent text-2xl font-mono font-bold text-sr-ink focus:outline-none border-b border-sr-line focus:border-sr-accent"
                      />
                      <span className="text-sm font-normal text-sr-muted">{t("years")}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={currentAge <= 18}
                      onClick={() => {
                        const nextAge = Math.max(18, currentAge - 1);
                        const matched =
                          AGE_BRACKETS.find((b) => nextAge >= b.minAge && nextAge <= b.maxAge) ||
                          AGE_BRACKETS[0];
                        setIsUnderage(false);
                        updateAnswers({ age: nextAge, ageBracket: matched.bracket });
                      }}
                      className="w-11 h-11 rounded-xl bg-sr-raised border border-sr-line disabled:opacity-30 flex items-center justify-center text-sr-ink active:scale-95"
                      aria-label={t("Decrease age")}
                    >
                      <Minus size={18} />
                    </button>
                    <button
                      type="button"
                      disabled={currentAge >= 85}
                      onClick={() => {
                        const nextAge = Math.min(85, currentAge + 1);
                        const matched =
                          AGE_BRACKETS.find((b) => nextAge >= b.minAge && nextAge <= b.maxAge) ||
                          AGE_BRACKETS[AGE_BRACKETS.length - 1];
                        setIsUnderage(false);
                        updateAnswers({ age: nextAge, ageBracket: matched.bracket });
                      }}
                      className="w-11 h-11 rounded-xl bg-sr-raised border border-sr-line disabled:opacity-30 flex items-center justify-center text-sr-ink active:scale-95"
                      aria-label={t("Increase age")}
                    >
                      <Plus size={18} />
                    </button>
                  </div>
                </div>

                {isUnderage && (
                  <div className="mt-4 p-3.5 rounded-xl bg-red-950/40 border border-red-500/40 text-xs text-red-200 flex items-center gap-2.5">
                    <AlertTriangle size={18} className="text-red-400 shrink-0" />
                    <span>{t("ShapeRadar is calibrated for adults 18 and older. Please verify your age.")}</span>
                  </div>
                )}
              </motion.div>
            );
          })()}

          {/* STEP 3: Main Goal (Strictly 3 Goals) */}
          {step === 3 && (
            <motion.div
              key="step-3"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex-1 flex flex-col"
            >
              <div className="text-center mb-6">
                <span className="text-[11px] font-mono uppercase tracking-widest text-sr-accent">
                  {t("Question 3 · Primary Objective")}
                </span>
                <h1 className="text-2xl font-extrabold text-sr-ink mt-1 tracking-tight">
                  {t("What is your main goal?")}
                </h1>
                <p className="text-xs text-sr-muted mt-1">
                  {t("Sets your Mifflin-St Jeor calorie target alongside Team Garradas gym training.")}
                </p>
              </div>

              <div className="space-y-3 my-auto">
                {[
                  {
                    id: "lose_weight" as Goal,
                    title: "Weight Loss",
                    subtitle: "TDEE − 300 kcal deficit · preserve lean strength in the gym",
                    img: "/images/fit-planner/lose_weight_body_fat.png"
                  },
                  {
                    id: "maintain" as Goal,
                    title: "Weight Maintenance",
                    subtitle: "Exact TDEE calories · sustainable strength and body recomposition",
                    img: "/images/fit-planner/maintain_fitness.png"
                  },
                  {
                    id: "build_muscle" as Goal,
                    title: "Muscle Gain",
                    subtitle: "TDEE + 300 kcal surplus · structured hypertrophy progression",
                    img: "/images/fit-planner/build_muscle.png"
                  }
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectAndAutoAdvance({ goal: item.id })}
                    className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all ${
                      answers.goal === item.id
                        ? "border-sr-accent bg-sr-panel shadow-[0_0_16px_rgba(255,48,56,0.2)] ring-1 ring-sr-accent"
                        : "border-sr-line bg-sr-panel hover:border-[#333333]"
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-12 h-12 rounded-xl overflow-hidden bg-sr-raised border border-[#262626] shrink-0">
                        <img src={item.img} alt={t(item.title)} className="w-full h-full object-cover" />
                      </div>
                      <div>
                        <span className="font-bold text-sm text-sr-ink block">{t(item.title)}</span>
                        <p className="text-[11px] text-sr-muted mt-0.5">{t(item.subtitle)}</p>
                      </div>
                    </div>
                    {answers.goal === item.id && (
                      <div className="w-6 h-6 rounded-full bg-sr-brand text-white flex items-center justify-center font-bold shrink-0 ml-3">
                        <Check size={14} strokeWidth={3} />
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {/* STEP 4: Experience */}
          {step === 4 && (
            <motion.div
              key="step-4"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex-1 flex flex-col"
            >
              <div className="text-center mb-6">
                <span className="text-[11px] font-mono uppercase tracking-widest text-sr-accent">
                  {t("Question 4 · Training Experience")}
                </span>
                <h1 className="text-2xl font-extrabold text-sr-ink mt-1 tracking-tight">
                  {t("What is your gym experience level?")}
                </h1>
                <p className="text-xs text-sr-muted mt-1">
                  {t("Governs Team Garradas split assignment and advanced intensity techniques.")}
                </p>
              </div>

              <div className="space-y-3 my-auto">
                {[
                  {
                    id: "complete_beginner" as FitnessLevel,
                    title: "Complete Beginner",
                    desc: "New to commercial gym machines and free weights; straight sets focus",
                    img: "/images/fit-planner/complete_beginner_fitness_level.png"
                  },
                  {
                    id: "beginner" as FitnessLevel,
                    title: "Beginner",
                    desc: "Training for a few months; assigns AB (2d) or Full Body (3d)",
                    img: "/images/fit-planner/beginner_fitness_level.png"
                  },
                  {
                    id: "intermediate" as FitnessLevel,
                    title: "Intermediate",
                    desc: "1–2 years consistent lifting; unlocks Full Body / ABC (3d) or ABCD (4d)",
                    img: "/images/fit-planner/intermediate_fitness_level.png"
                  },
                  {
                    id: "advanced" as FitnessLevel,
                    title: "Advanced",
                    desc: "3+ years structured lifting; unlocks ABCD (4d) or ABCDE (5d)",
                    img: "/images/fit-planner/advanced_fitness_level.png"
                  }
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectAndAutoAdvance({ fitnessLevel: item.id })}
                    className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all ${
                      answers.fitnessLevel === item.id
                        ? "border-sr-accent bg-sr-panel shadow-[0_0_16px_rgba(255,48,56,0.2)] ring-1 ring-sr-accent"
                        : "border-sr-line bg-sr-panel hover:border-[#333333]"
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-12 h-12 rounded-xl overflow-hidden bg-sr-raised border border-[#262626] shrink-0">
                        <img src={item.img} alt={t(item.title)} className="w-full h-full object-cover" />
                      </div>
                      <div>
                        <span className="font-bold text-sm text-sr-ink block">{t(item.title)}</span>
                        <span className="text-[11px] text-sr-muted mt-0.5 block">{t(item.desc)}</span>
                      </div>
                    </div>
                    {answers.fitnessLevel === item.id && (
                      <div className="w-6 h-6 rounded-full bg-sr-brand text-white flex items-center justify-center font-bold shrink-0 ml-3">
                        <Check size={14} strokeWidth={3} />
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {/* STEP 5: Height */}
          {step === 5 && (
            <motion.div
              key="step-5"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex-1 flex flex-col"
            >
              <div className="text-center mb-6">
                <span className="text-[11px] font-mono uppercase tracking-widest text-sr-accent">
                  {t("Question 5 · Biometrics")}
                </span>
                <h1 className="text-2xl font-extrabold text-sr-ink mt-1 tracking-tight">
                  {t("What is your height?")}
                </h1>
                <p className="text-xs text-sr-muted mt-1">
                  {t("Required for Mifflin-St Jeor resting energy expenditure.")}
                </p>
              </div>

              <div className="flex justify-center mb-8">
                <div className="p-1 rounded-xl bg-sr-panel border border-sr-line flex gap-1">
                  <button
                    type="button"
                    onClick={() => updateAnswers({ isHeightImperial: false })}
                    className={`px-5 py-2 rounded-lg text-xs font-bold transition-all ${
                      !answers.isHeightImperial ? "bg-sr-brand text-white" : "text-sr-muted hover:text-sr-ink"
                    }`}
                  >
                    {t("Centimeters (cm)")}
                  </button>
                  <button
                    type="button"
                    onClick={() => updateAnswers({ isHeightImperial: true })}
                    className={`px-5 py-2 rounded-lg text-xs font-bold transition-all ${
                      answers.isHeightImperial ? "bg-sr-brand text-white" : "text-sr-muted hover:text-sr-ink"
                    }`}
                  >
                    {t("Feet & Inches (ft/in)")}
                  </button>
                </div>
              </div>

              <div className="p-8 rounded-3xl bg-sr-panel border border-sr-line text-center my-auto">
                {!answers.isHeightImperial ? (
                  <>
                    <span className="text-6xl font-mono font-extrabold text-sr-ink tracking-tight">
                      {Math.round(answers.heightCm || 178)}
                    </span>
                    <span className="text-lg font-bold text-sr-accent ml-2">{t("cm")}</span>
                    <div className="flex justify-center gap-3 mt-6">
                      <button
                        type="button"
                        onClick={() => updateAnswers({ heightCm: Math.max(120, Math.round((answers.heightCm || 178) - 1)) })}
                        className="w-12 h-12 rounded-2xl bg-sr-raised border border-sr-line flex items-center justify-center text-sr-ink active:scale-95"
                      >
                        <Minus size={20} />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateAnswers({ heightCm: Math.min(230, Math.round((answers.heightCm || 178) + 1)) })}
                        className="w-12 h-12 rounded-2xl bg-sr-raised border border-sr-line flex items-center justify-center text-sr-ink active:scale-95"
                      >
                        <Plus size={20} />
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex justify-center items-baseline gap-4">
                      <div>
                        <span className="text-5xl font-mono font-extrabold text-sr-ink">
                          {Math.floor((answers.heightCm || 178) / 30.48)}
                        </span>
                        <span className="text-sm font-bold text-sr-accent ml-1">{t("ft")}</span>
                      </div>
                      <div>
                        <span className="text-5xl font-mono font-extrabold text-sr-ink">
                          {Math.round(((answers.heightCm || 178) % 30.48) / 2.54)}
                        </span>
                        <span className="text-sm font-bold text-sr-accent ml-1">{t("in")}</span>
                      </div>
                    </div>
                    <div className="flex justify-center gap-3 mt-6">
                      <button
                        type="button"
                        onClick={() => updateAnswers({ heightCm: Math.max(120, (answers.heightCm || 178) - 2.54) })}
                        className="w-12 h-12 rounded-2xl bg-sr-raised border border-sr-line flex items-center justify-center text-sr-ink active:scale-95"
                      >
                        <Minus size={20} />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateAnswers({ heightCm: Math.min(230, (answers.heightCm || 178) + 2.54) })}
                        className="w-12 h-12 rounded-2xl bg-sr-raised border border-sr-line flex items-center justify-center text-sr-ink active:scale-95"
                      >
                        <Plus size={20} />
                      </button>
                    </div>
                  </>
                )}
              </div>
            </motion.div>
          )}

          {/* STEP 6: Current Weight */}
          {step === 6 && (
            <motion.div
              key="step-6"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex-1 flex flex-col"
            >
              <div className="text-center mb-6">
                <span className="text-[11px] font-mono uppercase tracking-widest text-sr-accent">
                  {t("Question 6 · Biometrics")}
                </span>
                <h1 className="text-2xl font-extrabold text-sr-ink mt-1 tracking-tight">
                  {t("What is your current weight?")}
                </h1>
                <p className="text-xs text-sr-muted mt-1">
                  {t("Sets your 2.0 g/kg protein and 0.8 g/kg fat daily macronutrient anchors.")}
                </p>
              </div>

              <div className="flex justify-center mb-8">
                <div className="p-1 rounded-xl bg-sr-panel border border-sr-line flex gap-1">
                  <button
                    type="button"
                    onClick={() => updateAnswers({ isWeightImperial: false })}
                    className={`px-5 py-2 rounded-lg text-xs font-bold transition-all ${
                      !answers.isWeightImperial ? "bg-sr-brand text-white" : "text-sr-muted hover:text-sr-ink"
                    }`}
                  >
                    {t("Kilograms (kg)")}
                  </button>
                  <button
                    type="button"
                    onClick={() => updateAnswers({ isWeightImperial: true })}
                    className={`px-5 py-2 rounded-lg text-xs font-bold transition-all ${
                      answers.isWeightImperial ? "bg-sr-brand text-white" : "text-sr-muted hover:text-sr-ink"
                    }`}
                  >
                    {t("Pounds (lbs)")}
                  </button>
                </div>
              </div>

              <div className="p-8 rounded-3xl bg-sr-panel border border-sr-line text-center my-auto">
                <span className="text-6xl font-mono font-extrabold text-sr-ink tracking-tight">
                  {!answers.isWeightImperial
                    ? answers.weightKg || 78
                    : Math.round((answers.weightKg || 78) * 2.20462)}
                </span>
                <span className="text-lg font-bold text-sr-accent ml-2">
                  {!answers.isWeightImperial ? t("kg") : t("lbs")}
                </span>

                <div className="flex justify-center gap-3 mt-6">
                  <button
                    type="button"
                    onClick={() => updateAnswers({ weightKg: Math.max(35, (answers.weightKg || 78) - 1) })}
                    className="w-12 h-12 rounded-2xl bg-sr-raised border border-sr-line flex items-center justify-center text-sr-ink active:scale-95"
                  >
                    <Minus size={20} />
                  </button>
                  <button
                    type="button"
                    onClick={() => updateAnswers({ weightKg: Math.min(250, (answers.weightKg || 78) + 1) })}
                    className="w-12 h-12 rounded-2xl bg-sr-raised border border-sr-line flex items-center justify-center text-sr-ink active:scale-95"
                  >
                    <Plus size={20} />
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {/* STEP 7: Target Weight */}
          {step === 7 && (
            <motion.div
              key="step-7"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex-1 flex flex-col"
            >
              <div className="text-center mb-6">
                <span className="text-[11px] font-mono uppercase tracking-widest text-sr-accent">
                  {t("Question 7 · Goal Target")}
                </span>
                <h1 className="text-2xl font-extrabold text-sr-ink mt-1 tracking-tight">
                  {t("What is your target weight?")}
                </h1>
                <p className="text-xs text-sr-muted mt-1">
                  {t("Helps track your progress checkpoints in the dashboard.")}
                </p>
              </div>

              <div className="p-8 rounded-3xl bg-sr-panel border border-sr-line text-center my-auto">
                <span className="text-6xl font-mono font-extrabold text-sr-ink tracking-tight">
                  {!answers.isWeightImperial
                    ? answers.targetWeightKg || 78
                    : Math.round((answers.targetWeightKg || 78) * 2.20462)}
                </span>
                <span className="text-lg font-bold text-sr-accent ml-2">
                  {!answers.isWeightImperial ? t("kg") : t("lbs")}
                </span>

                <div className="mt-2 text-xs text-sr-muted">
                  {answers.weightKg && answers.targetWeightKg ? (
                    <span>
                      {answers.targetWeightKg > answers.weightKg
                        ? `+${answers.targetWeightKg - answers.weightKg} kg (${t("Muscle Gain Focus")})`
                        : answers.targetWeightKg < answers.weightKg
                        ? `-${answers.weightKg - answers.targetWeightKg} kg (${t("Weight Loss Focus")})`
                        : t("Weight Maintenance Focus")}
                    </span>
                  ) : null}
                </div>

                <div className="flex justify-center gap-3 mt-6">
                  <button
                    type="button"
                    onClick={() => updateAnswers({ targetWeightKg: Math.max(35, (answers.targetWeightKg || 78) - 1) })}
                    className="w-12 h-12 rounded-2xl bg-sr-raised border border-sr-line flex items-center justify-center text-sr-ink active:scale-95"
                  >
                    <Minus size={20} />
                  </button>
                  <button
                    type="button"
                    onClick={() => updateAnswers({ targetWeightKg: Math.min(250, (answers.targetWeightKg || 78) + 1) })}
                    className="w-12 h-12 rounded-2xl bg-sr-raised border border-sr-line flex items-center justify-center text-sr-ink active:scale-95"
                  >
                    <Plus size={20} />
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {/* STEP 8: Activity Level (1.2 - 1.9) */}
          {step === 8 && (
            <motion.div
              key="step-8"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex-1 flex flex-col"
            >
              <div className="text-center mb-6">
                <span className="text-[11px] font-mono uppercase tracking-widest text-sr-accent">
                  {t("Question 8 · Mifflin-St Jeor Activity Factor")}
                </span>
                <h1 className="text-2xl font-extrabold text-sr-ink mt-1 tracking-tight">
                  {t("How active is your typical week?")}
                </h1>
                <p className="text-xs text-sr-muted mt-1">
                  {t("Multiplies your BMR by the exact Mifflin-St Jeor factor (1.2 to 1.9) for TDEE.")}
                </p>
              </div>

              <div className="space-y-2.5 my-auto">
                {ACTIVITY_LEVEL_OPTIONS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectAndAutoAdvance({ dailyActivity: item.id as DailyActivity })}
                    className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all ${
                      answers.dailyActivity === item.id
                        ? "border-sr-accent bg-sr-panel shadow-[0_0_16px_rgba(255,48,56,0.2)] ring-1 ring-sr-accent"
                        : "border-sr-line bg-sr-panel hover:border-[#333333]"
                    }`}
                  >
                    <div>
                      <span className="font-bold text-sm text-sr-ink block">{t(item.label)}</span>
                      <p className="text-[11px] text-sr-muted mt-0.5">{t(item.description)}</p>
                    </div>
                    {answers.dailyActivity === item.id && (
                      <div className="w-6 h-6 rounded-full bg-sr-brand text-white flex items-center justify-center font-bold shrink-0 ml-3">
                        <Check size={14} strokeWidth={3} />
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {/* STEP 9: Gym Training Frequency (2-5 days) */}
          {step === 9 && (
            <motion.div
              key="step-9"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex-1 flex flex-col"
            >
              <div className="text-center mb-6">
                <span className="text-[11px] font-mono uppercase tracking-widest text-sr-accent">
                  {t("Question 9 · Ruben Garradas Gym Split")}
                </span>
                <h1 className="text-2xl font-extrabold text-sr-ink mt-1 tracking-tight">
                  {t("How many days per week will you train at the gym?")}
                </h1>
                <p className="text-xs text-sr-muted mt-1">
                  {t("Follows Team Garradas selection rules: AB, Full Body, ABC, ABCD, or ABCDE.")}
                </p>
              </div>

              <div className="space-y-3 my-auto">
                {[
                  {
                    days: 2,
                    label: "2 Days / Week",
                    split: "AB Split (Beginner upper/lower & full foundation)"
                  },
                  {
                    days: 3,
                    label: "3 Days / Week",
                    split:
                      answers.fitnessLevel === "intermediate" || answers.fitnessLevel === "advanced"
                        ? "ABC Split or Full Body / Push-Pull-Legs"
                        : "Full Body Split (Beginner & Intermediate)"
                  },
                  {
                    days: 4,
                    label: "4 Days / Week",
                    split: "ABCD Split (Intermediate & Advanced 4-day structure)"
                  },
                  {
                    days: 5,
                    label: "5 Days / Week",
                    split: "ABCDE Split (Advanced high-specialization gym split)"
                  }
                ].map((item) => (
                  <button
                    key={item.days}
                    type="button"
                    onClick={() =>
                      updateAnswers({
                        daysPerWeek: item.days,
                        preferredProgramCode: item.days === 3 ? answers.preferredProgramCode : undefined
                      })
                    }
                    className={`w-full p-4 rounded-2xl border text-left flex items-center justify-between transition-all ${
                      answers.daysPerWeek === item.days
                        ? "border-sr-accent bg-sr-panel shadow-[0_0_16px_rgba(255,48,56,0.2)] ring-1 ring-sr-accent"
                        : "border-sr-line bg-sr-panel hover:border-[#333333]"
                    }`}
                  >
                    <div>
                      <span className="font-bold text-base text-sr-ink block">{t(item.label)}</span>
                      <span className="text-xs text-sr-muted mt-0.5 block">{t(item.split)}</span>
                    </div>
                    {answers.daysPerWeek === item.days && (
                      <div className="w-6 h-6 rounded-full bg-sr-brand text-white flex items-center justify-center font-bold">
                        <Check size={14} strokeWidth={3} />
                      </div>
                    )}
                  </button>
                ))}

                {answers.daysPerWeek === 3 &&
                  (answers.fitnessLevel === "intermediate" || answers.fitnessLevel === "advanced") && (
                    <div className="p-3.5 rounded-2xl bg-sr-panel border border-sr-accent/30 space-y-2">
                      <div className="text-[11px] font-mono uppercase text-sr-accent">
                        {t("3-Day Split Preference (Optional)")}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => updateAnswers({ preferredProgramCode: undefined })}
                          className={`p-2 rounded-xl border text-xs font-bold ${
                            answers.preferredProgramCode !== "ppl_reference"
                              ? "bg-sr-brand text-white border-sr-accent"
                              : "bg-sr-canvas text-sr-muted border-sr-line"
                          }`}
                        >
                          {t("ABC Classic")}
                        </button>
                        <button
                          type="button"
                          onClick={() => updateAnswers({ preferredProgramCode: "ppl_reference" })}
                          className={`p-2 rounded-xl border text-xs font-bold ${
                            answers.preferredProgramCode === "ppl_reference"
                              ? "bg-sr-brand text-white border-sr-accent"
                              : "bg-sr-canvas text-sr-muted border-sr-line"
                          }`}
                        >
                          {t("Push / Pull / Legs")}
                        </button>
                      </div>
                    </div>
                  )}
              </div>
            </motion.div>
          )}

          {/* STEP 10: Physical Limitations */}
          {step === 10 && (
            <motion.div
              key="step-10"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex-1 flex flex-col"
            >
              <div className="text-center mb-5">
                <span className="text-[11px] font-mono uppercase tracking-widest text-sr-accent">
                  {t("Question 10 · Joint Safety")}
                </span>
                <h1 className="text-2xl font-extrabold text-sr-ink mt-1 tracking-tight">
                  {t("Do you have any physical limitations?")}
                </h1>
                <p className="text-xs text-sr-muted mt-1">
                  {t("Substitutes contraindicated lifts and flags high-risk cases for coach review.")}
                </p>
              </div>

              <div className="space-y-2.5 my-auto">
                <button
                  type="button"
                  onClick={() => updateAnswers({ restrictions: ["none"] })}
                  className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all ${
                    answers.restrictions?.includes("none")
                      ? "border-sr-accent bg-sr-panel shadow-[0_0_16px_rgba(255,48,56,0.15)] ring-1 ring-sr-accent"
                      : "border-sr-line bg-sr-panel hover:border-[#333333]"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-red-950/40 border border-red-500/40 flex items-center justify-center text-red-400">
                      <X size={16} strokeWidth={3} />
                    </div>
                    <span className="font-bold text-sm text-sr-ink">{t("No issues")}</span>
                  </div>
                  {answers.restrictions?.includes("none") && (
                    <div className="w-5 h-5 rounded-full bg-sr-brand text-white flex items-center justify-center font-bold">
                      <Check size={12} strokeWidth={3} />
                    </div>
                  )}
                </button>

                {[
                  {
                    id: "back" as RestrictionType,
                    label: "Sensitive back",
                    img: "/images/assets/injury_back.png",
                    note: "Swaps heavy axial lumbar loading for machine/supported variations"
                  },
                  {
                    id: "knee" as RestrictionType,
                    label: "Sensitive knees",
                    img: "/images/assets/injury_knees.png",
                    note: "Replaces deep high-shear knee flexion with controlled alternatives"
                  },
                  {
                    id: "shoulder" as RestrictionType,
                    label: "Sensitive shoulders",
                    img: "/images/assets/injury_shoulders.png",
                    note: "Substitutes high-impingement overhead & behind-neck paths"
                  },
                  {
                    id: "other" as RestrictionType,
                    label: "Other limitation / wrist / elbow",
                    img: "/images/assets/injury_elbows.png",
                    note: "Flags your program for coach adjustment & review"
                  }
                ].map((item) => {
                  const isSelected =
                    answers.restrictions?.includes(item.id) && !answers.restrictions?.includes("none");
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        const current = answers.restrictions || [];
                        let next: RestrictionType[];
                        if (isSelected) {
                          next = current.filter((x) => x !== item.id);
                          if (next.length === 0) next = ["none"];
                        } else {
                          next = [...current.filter((x) => x !== "none"), item.id];
                        }
                        updateAnswers({ restrictions: next });
                      }}
                      className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all ${
                        isSelected
                          ? "border-sr-accent bg-sr-panel shadow-[0_0_16px_rgba(255,48,56,0.15)] ring-1 ring-sr-accent"
                          : "border-sr-line bg-sr-panel hover:border-[#333333]"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl overflow-hidden bg-sr-raised border border-sr-line shrink-0">
                          <img src={item.img} alt={t(item.label)} className="w-full h-full object-cover" />
                        </div>
                        <div>
                          <span className="font-bold text-sm text-sr-ink block">{t(item.label)}</span>
                          <span className="text-[11px] text-sr-muted">{t(item.note)}</span>
                        </div>
                      </div>
                      {isSelected && (
                        <div className="w-5 h-5 rounded-full bg-sr-brand text-white flex items-center justify-center font-bold shrink-0">
                          <Check size={12} strokeWidth={3} />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}

          {/* STEP 11: Diet Type & Food Intolerances */}
          {step === 11 && (
            <motion.div
              key="step-11"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex-1 flex flex-col space-y-5"
            >
              <div className="text-center">
                <span className="text-[11px] font-mono uppercase tracking-widest text-sr-accent">
                  {t("Question 11 · Dietary Preferences")}
                </span>
                <h1 className="text-2xl font-extrabold text-sr-ink mt-1 tracking-tight">
                  {t("Diet preference & intolerances")}
                </h1>
              </div>

              <div className="space-y-2">
                {[
                  { id: "flexible" as DietType, title: "Flexible / Mixed Diet" },
                  { id: "non_vegetarian" as DietType, title: "High-Protein Omnivore" },
                  { id: "pescatarian" as DietType, title: "Pescatarian" },
                  { id: "vegetarian" as DietType, title: "Vegetarian" },
                  { id: "vegan" as DietType, title: "Vegan" }
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => updateAnswers({ dietType: item.id })}
                    className={`w-full p-3 rounded-2xl border text-left flex items-center justify-between transition-all ${
                      answers.dietType === item.id
                        ? "border-sr-accent bg-sr-panel ring-1 ring-sr-accent"
                        : "border-sr-line bg-sr-panel hover:border-[#333333]"
                    }`}
                  >
                    <span className="font-bold text-sm text-sr-ink">{t(item.title)}</span>
                    {answers.dietType === item.id && <Check size={16} className="text-sr-accent" />}
                  </button>
                ))}
              </div>

              <div>
                <div className="text-xs font-bold text-sr-muted mb-2">{t("Allergies / Intolerances")}</div>
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: "none" as FoodIntolerance, label: "None" },
                    { id: "lactose" as FoodIntolerance, label: "Lactose" },
                    { id: "gluten" as FoodIntolerance, label: "Gluten" },
                    { id: "nuts" as FoodIntolerance, label: "Nuts" },
                    { id: "other" as FoodIntolerance, label: "Other" }
                  ].map((item) => {
                    const selected = answers.foodIntolerances?.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          const cur = answers.foodIntolerances || [];
                          let next: FoodIntolerance[];
                          if (item.id === "none") next = ["none"];
                          else if (selected) {
                            next = cur.filter((x) => x !== item.id);
                            if (next.length === 0) next = ["none"];
                          } else {
                            next = [...cur.filter((x) => x !== "none"), item.id];
                          }
                          updateAnswers({ foodIntolerances: next });
                        }}
                        className={`px-3.5 py-2 rounded-xl border text-xs font-bold transition-all ${
                          selected
                            ? "border-sr-accent bg-sr-brand text-white"
                            : "border-sr-line bg-sr-panel text-sr-muted"
                        }`}
                      >
                        {t(item.label)}
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}

          {/* STEP 12: Meals per day & Disliked Foods */}
          {step === 12 && (
            <motion.div
              key="step-12"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="flex-1 flex flex-col space-y-5"
            >
              <div className="text-center">
                <span className="text-[11px] font-mono uppercase tracking-widest text-sr-accent">
                  {t("Question 12 · Final Nutrition Details")}
                </span>
                <h1 className="text-2xl font-extrabold text-sr-ink mt-1 tracking-tight">
                  {t("Meals per day & food exclusions")}
                </h1>
              </div>

              <div className="space-y-2">
                {[
                  { id: "3" as MealsPerDay, label: "3 Meals / Day" },
                  { id: "4" as MealsPerDay, label: "4 Meals / Day" },
                  { id: "5_plus" as MealsPerDay, label: "5+ Meals / Day" },
                  { id: "2" as MealsPerDay, label: "2 Meals / Day" }
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => updateAnswers({ mealsPerDay: item.id })}
                    className={`w-full p-3 rounded-2xl border text-left flex items-center justify-between transition-all ${
                      answers.mealsPerDay === item.id
                        ? "border-sr-accent bg-sr-panel ring-1 ring-sr-accent"
                        : "border-sr-line bg-sr-panel"
                    }`}
                  >
                    <span className="font-bold text-sm text-sr-ink">{t(item.label)}</span>
                    {answers.mealsPerDay === item.id && <Check size={16} className="text-sr-accent" />}
                  </button>
                ))}
              </div>

              <div className="p-4 rounded-2xl bg-sr-panel border border-sr-line space-y-2">
                <label className="text-xs text-sr-muted font-semibold block">
                  {t("Foods to exclude (optional, e.g. mushrooms, shellfish, olives):")}
                </label>
                <input
                  type="text"
                  placeholder={t("Leave blank if none...")}
                  value={answers.dislikedFoodsText || ""}
                  onChange={(e) =>
                    updateAnswers({
                      hasDislikedFoods: e.target.value.trim().length > 0,
                      dislikedFoodsText: e.target.value
                    })
                  }
                  className="w-full px-4 py-2.5 rounded-xl bg-sr-raised border border-[#262626] text-sr-ink text-sm focus:outline-none focus:border-sr-accent"
                />
              </div>
            </motion.div>
          )}

          {/* STEP 13: Analysis */}
          {step === TOTAL_STEPS && (
            <motion.div
              key="step-13-analysis"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex-1 flex flex-col justify-center items-center text-center py-6"
            >
              <div className="relative w-32 h-32 mb-8">
                <div className="absolute inset-0 rounded-full border-4 border-sr-line" />
                <div
                  className="absolute inset-0 rounded-full border-4 border-sr-accent border-t-transparent animate-spin"
                  style={{ animationDuration: "1.2s" }}
                />
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-3xl font-mono font-extrabold text-sr-ink">{analysisProgress}%</span>
                  <span className="text-[10px] font-mono text-sr-accent tracking-widest uppercase">
                    {t("Analyzing")}
                  </span>
                </div>
              </div>

              <h2 className="text-2xl font-extrabold text-sr-ink mb-2 tracking-tight">
                {t("Building Your Team Garradas Blueprint")}
              </h2>
              <p className="text-xs text-sr-muted max-w-xs mb-8">
                {t("Matching Ruben Garradas gym programs and Mifflin-St Jeor macronutrient targets.")}
              </p>

              <div className="w-full max-w-sm space-y-3 text-left">
                {[
                  { title: "Computing Mifflin-St Jeor BMR & TDEE", isDone: analysisStepIndex >= 0 },
                  { title: "Setting 2.0 g/kg protein & 0.8 g/kg fat targets", isDone: analysisStepIndex >= 1 },
                  { title: "Selecting official Ruben Garradas gym program", isDone: analysisStepIndex >= 2 },
                  { title: "Applying joint safety checks & rest intervals", isDone: analysisStepIndex >= 3 },
                  { title: "Preparing personalized meal & workout schedule", isDone: analysisStepIndex >= 4 }
                ].map((item, idx) => (
                  <div
                    key={idx}
                    className={`p-3 rounded-xl border flex items-center gap-3 transition-colors ${
                      item.isDone
                        ? "bg-sr-panel border-sr-accent/40 text-sr-ink"
                        : "bg-sr-canvas border-sr-line text-[#555555]"
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                        item.isDone ? "bg-sr-brand text-white" : "bg-sr-raised text-[#444444]"
                      }`}
                    >
                      {item.isDone ? <Check size={12} strokeWidth={3} /> : idx + 1}
                    </div>
                    <span className="text-xs font-medium">{t(item.title)}</span>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {STEPS_WITH_CONTINUE_BUTTON.has(step) && (
          <div className="pt-4 pb-2">
            <button
              type="button"
              onClick={nextStep}
              className="w-full py-4 rounded-2xl bg-sr-brand hover:bg-sr-brand-hover active:scale-[0.98] text-white font-extrabold text-base tracking-wide shadow-[0_0_24px_rgba(255,48,56,0.35)] transition-all flex items-center justify-center gap-2"
            >
              <span>{step === QUESTION_COUNT ? t("Generate My Plan") : t("Continue")}</span>
              <ChevronRight size={18} strokeWidth={3} />
            </button>
          </div>
        )}
      </main>

      <ConsentModal
        isOpen={showConsentModal}
        onConsent={() => {
          updateAnswers({ healthConsentGiven: true });
          setShowConsentModal(false);
          setStep((s) => s + 1);
        }}
        onCancel={() => setShowConsentModal(false)}
      />
    </div>
  );
}
