"use client";

import { useLanguage } from "@/lib/i18n/LanguageContext";
import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Sparkles,
  Dumbbell,
  Scale,
  Moon,
  Zap,
  Activity,
  Flame,
  AlertCircle
} from "lucide-react";
import { BodyDiagram } from "@/components/assessment/BodyDiagram";
import { MuscleGroup } from "@/lib/engine/types";
import { loadAssessmentProgress, saveAssessmentProgress } from "@/lib/assessment/storage";

export default function ProfileChecklistPage() {
  const { t } = useLanguage();
  const router = useRouter();

  const [step, setStep] = useState(1);
  const totalChecklistSteps = 8;

  // Form states
  const [muscleFocus, setMuscleFocus] = useState<MuscleGroup[]>(["full_body"]);

  // Height state
  const [heightUnit, setHeightUnit] = useState<"cm" | "ft">("cm");
  const [heightCm, setHeightCm] = useState(175);
  const [heightFt, setHeightFt] = useState(5);
  const [heightIn, setHeightIn] = useState(9);

  // Weight state
  const [weightUnit, setWeightUnit] = useState<"kg" | "lb">("kg");
  const [weightKg, setWeightKg] = useState(74);
  const [targetWeightKg, setTargetWeightKg] = useState(70);

  // Body shape
  const [bodyShape, setBodyShape] = useState<string>("average");

  // Activity & lifestyle
  const [dailyActivity, setDailyActivity] = useState("moderate");
  const [sleepHours, setSleepHours] = useState("7_8");
  const [biggestChallenge, setBiggestChallenge] = useState("consistency");
  const [currentFrequency, setCurrentFrequency] = useState("1_2");

  useEffect(() => {
    const saved = loadAssessmentProgress();
    if (saved.muscleFocus && saved.muscleFocus.length > 0) {
      setMuscleFocus(saved.muscleFocus);
    }
    if (saved.heightCm) setHeightCm(saved.heightCm);
    if (saved.weightKg) setWeightKg(saved.weightKg);
  }, []);

  const handleToggleMuscle = (m: MuscleGroup) => {
    if (m === "full_body") {
      setMuscleFocus(["full_body"]);
      return;
    }
    const withoutFull = muscleFocus.filter((x) => x !== "full_body");
    if (withoutFull.includes(m)) {
      const next = withoutFull.filter((x) => x !== m);
      setMuscleFocus(next.length === 0 ? ["full_body"] : next);
    } else {
      setMuscleFocus([...withoutFull, m]);
    }
  };

  const getNormalizedHeightCm = () => {
    if (heightUnit === "cm") return heightCm;
    return Math.round(heightFt * 30.48 + heightIn * 2.54);
  };

  const getNormalizedWeightKg = () => {
    if (weightUnit === "kg") return weightKg;
    return Math.round(weightKg * 0.453592);
  };

  const handleFinishChecklist = () => {
    const current = loadAssessmentProgress();
    const updated = {
      ...current,
      muscleFocus,
      heightCm: getNormalizedHeightCm(),
      weightKg: getNormalizedWeightKg(),
      targetWeightKg
    };
    saveAssessmentProgress(updated);
    router.push("/app/today");
  };

  const next = () => {
    if (step < totalChecklistSteps) {
      setStep((s) => s + 1);
    } else {
      handleFinishChecklist();
    }
  };

  const prev = () => {
    if (step > 1) {
      setStep((s) => s - 1);
    } else {
      router.push("/app/today");
    }
  };

  return (
    <div className="min-h-screen bg-sr-canvas text-sr-ink flex flex-col justify-between p-4 md:p-6">
      {/* iOS App Navigation Header */}
      <header className="pt-safe flex items-center justify-between max-w-xl mx-auto w-full pb-3 border-b border-sr-line/40">
        <button
          type="button"
          onClick={prev}
          className="inline-flex items-center gap-1 text-sm font-medium text-sr-accent active:opacity-70"
        >
          <ChevronLeft size={20} />
          <span>{step === 1 ? t("Dashboard") : t("Back")}</span>
        </button>

        <div className="text-center">
          <span className="text-[10px] font-mono tracking-widest uppercase text-sr-muted">
            {t("STAGE B FINE-TUNING")}
          </span>
          <div className="text-xs font-bold text-sr-ink">
            {t("Checklist Item") + " "} {step} {" " + t("of") + " "} {totalChecklistSteps}
          </div>
        </div>

        <button
          type="button"
          onClick={next}
          className="text-xs text-sr-accent font-semibold"
        >
          {step === totalChecklistSteps ? t("Finish") : t("Skip")}
        </button>
      </header>

      {/* Main Checklist Question View */}
      <main className="max-w-xl w-full mx-auto my-auto py-6">
        <div className="ios-glass-card rounded-3xl p-6 md:p-8 border border-sr-line">
          {/* STEP 1: MUSCLE FOCUS */}
          {step === 1 && (
            <div>
              <span className="text-xs font-mono uppercase text-sr-accent">
                {t("Checklist 1/8 · Target Areas")}
              </span>
              <h2 className="text-2xl font-bold text-sr-ink mt-1">
                {t("Which muscles do you want to prioritize?")}
              </h2>
              <p className="text-xs text-sr-muted mt-1.5 leading-relaxed">
                {t("Highlights your target areas on the anatomical body diagram. Full Body distributes volume evenly.")}
              </p>

              <div className="mt-5 flex flex-col sm:flex-row items-center gap-6">
                <div className="w-full sm:w-1/2 space-y-2">
                  {[
                    { key: "full_body", label: "Full Body (Balanced)" },
                    { key: "chest", label: "Chest (Pectorals)" },
                    { key: "back", label: "Back (Lats & Rhomboids)" },
                    { key: "shoulders", label: "Shoulders (Delts)" },
                    { key: "arms", label: "Arms (Biceps & Triceps)" },
                    { key: "legs", label: "Legs (Quads & Glutes)" },
                    { key: "core", label: "Abs & Core" }
                  ].map((item) => {
                    const isSelected = muscleFocus.includes(item.key as MuscleGroup);
                    return (
                      <div
                        key={item.key}
                        onClick={() => handleToggleMuscle(item.key as MuscleGroup)}
                        className={`p-2.5 rounded-xl border cursor-pointer text-xs font-semibold flex items-center justify-between transition-all ${
                          isSelected
                            ? "card-selected-glow bg-sr-panel text-sr-accent"
                            : "bg-sr-canvas/60 border-sr-line/60 text-sr-muted hover:bg-sr-panel"
                        }`}
                      >
                        <span>{t(item.label)}</span>
                        {isSelected && <CheckCircle2 size={14} className="text-sr-accent" />}
                      </div>
                    );
                  })}
                </div>

                <div className="w-full sm:w-1/2 flex justify-center p-3 bg-sr-panel/50 rounded-2xl border border-sr-line/40">
                  <BodyDiagram activeMuscles={muscleFocus} size={115} />
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: HEIGHT & WEIGHT NORMALIZATION */}
          {step === 2 && (
            <div>
              <span className="text-xs font-mono uppercase text-sr-accent">
                {t("Checklist 2/8 · Biometrics")}
              </span>
              <h2 className="text-2xl font-bold text-sr-ink mt-1">
                {t("Height & Current Weight")}
              </h2>
              <p className="text-xs text-sr-muted mt-1.5 leading-relaxed">
                {t("Normalises automatically between metric (cm/kg) and imperial (ft-in/lb).")}
              </p>

              <div className="mt-6 space-y-6">
                {/* Height Selector */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-mono uppercase text-sr-muted">{t("Height")}</span>
                    <div className="inline-flex p-0.5 rounded-lg bg-sr-canvas border border-sr-line">
                      <button
                        type="button"
                        onClick={() => setHeightUnit("cm")}
                        className={`px-2 py-0.5 rounded text-[11px] font-mono ${
                          heightUnit === "cm" ? "bg-sr-brand text-white font-bold" : "text-sr-muted"
                        }`}
                      >
                        {t("cm")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setHeightUnit("ft")}
                        className={`px-2 py-0.5 rounded text-[11px] font-mono ${
                          heightUnit === "ft" ? "bg-sr-brand text-white font-bold" : "text-sr-muted"
                        }`}
                      >
                        {t("ft/in")}
                      </button>
                    </div>
                  </div>

                  {heightUnit === "cm" ? (
                    <div className="flex items-center gap-4 bg-sr-panel p-3.5 rounded-2xl border border-sr-line">
                      <input
                        type="range"
                        min="130"
                        max="220"
                        value={heightCm}
                        onChange={(e) => setHeightCm(parseInt(e.target.value))}
                        className="flex-1 accent-sr-accent"
                      />
                      <span className="w-16 text-right font-bold num-mono text-lg text-sr-accent">
                        {heightCm} {" " + t("cm")}
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3 bg-sr-panel p-3.5 rounded-2xl border border-sr-line">
                      <select
                        value={heightFt}
                        onChange={(e) => setHeightFt(parseInt(e.target.value))}
                        className="bg-sr-canvas p-2 rounded-xl text-sm font-mono text-sr-ink border border-sr-line flex-1"
                      >
                        {[4, 5, 6, 7].map((f) => (
                          <option key={f} value={f}>
                            {f} {" " + t("feet")}
                          </option>
                        ))}
                      </select>
                      <select
                        value={heightIn}
                        onChange={(e) => setHeightIn(parseInt(e.target.value))}
                        className="bg-sr-canvas p-2 rounded-xl text-sm font-mono text-sr-ink border border-sr-line flex-1"
                      >
                        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((inch) => (
                          <option key={inch} value={inch}>
                            {inch} {" " + t("inches")}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {/* Weight Selector */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-mono uppercase text-sr-muted">{t("Current Weight")}</span>
                    <div className="inline-flex p-0.5 rounded-lg bg-sr-canvas border border-sr-line">
                      <button
                        type="button"
                        onClick={() => setWeightUnit("kg")}
                        className={`px-2 py-0.5 rounded text-[11px] font-mono ${
                          weightUnit === "kg" ? "bg-sr-brand text-white font-bold" : "text-sr-muted"
                        }`}
                      >
                        {t("kg")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setWeightUnit("lb")}
                        className={`px-2 py-0.5 rounded text-[11px] font-mono ${
                          weightUnit === "lb" ? "bg-sr-brand text-white font-bold" : "text-sr-muted"
                        }`}
                      >
                        {t("lb")}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 bg-sr-panel p-3.5 rounded-2xl border border-sr-line">
                    <input
                      type="range"
                      min={weightUnit === "kg" ? "40" : "90"}
                      max={weightUnit === "kg" ? "160" : "350"}
                      value={weightKg}
                      onChange={(e) => setWeightKg(parseInt(e.target.value))}
                      className="flex-1 accent-sr-accent"
                    />
                    <span className="w-20 text-right font-bold num-mono text-lg text-sr-accent">
                      {weightKg} {weightUnit}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: TARGET WEIGHT (OPTIONAL) */}
          {step === 3 && (
            <div>
              <span className="text-xs font-mono uppercase text-sr-accent">
                {t("Checklist 3/8 · Target (Optional)")}
              </span>
              <h2 className="text-2xl font-bold text-sr-ink mt-1">
                {t("Do you have a target weight goal?")}
              </h2>
              <p className="text-xs text-sr-muted mt-1.5 leading-relaxed">
                {t("Completely optional and skippable. Used to calculate long-term progressive milestone checkpoints.")}
              </p>

              <div className="mt-8 flex flex-col items-center">
                <div className="text-5xl font-bold num-mono text-sr-accent">
                  {targetWeightKg} <span className="text-sm text-sr-muted">{t("kg")}</span>
                </div>
                <div className="flex items-center gap-3 mt-6">
                  <button
                    type="button"
                    onClick={() => setTargetWeightKg((w) => Math.max(40, w - 1))}
                    className="w-12 h-12 rounded-2xl bg-sr-panel border border-sr-line text-xl font-bold flex items-center justify-center active:scale-95"
                  >
                    –
                  </button>
                  <input
                    type="range"
                    min="40"
                    max="140"
                    value={targetWeightKg}
                    onChange={(e) => setTargetWeightKg(parseInt(e.target.value))}
                    className="w-44 accent-sr-accent"
                  />
                  <button
                    type="button"
                    onClick={() => setTargetWeightKg((w) => Math.min(160, w + 1))}
                    className="w-12 h-12 rounded-2xl bg-sr-panel border border-sr-line text-xl font-bold flex items-center justify-center active:scale-95"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: BODY SHAPE (ABSTRACT SILHOUETTES, NON-MEDICAL) */}
          {step === 4 && (
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono uppercase text-sr-accent">
                  {t("Checklist 4/8 · Optional Framework")}
                </span>
                <span className="text-[10px] text-sr-muted font-mono">{t("Skippable")}</span>
              </div>
              <h2 className="text-2xl font-bold text-sr-ink mt-1">
                {t("Body Shape Frame")}
              </h2>
              <p className="text-xs text-sr-muted mt-1.5 leading-relaxed">
                {t("Simple abstract silhouettes. Not a clinical diagnosis and not used for medical conclusions.")}
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-5">
                {[
                  { key: "slim", label: "Slim / Lean Frame", desc: "Narrow shoulders, naturally leaner" },
                  { key: "average", label: "Average / Athletic", desc: "Balanced proportions" },
                  { key: "heavy", label: "Heavier / Solid", desc: "Thicker joints, carries mass easily" },
                  { key: "very_heavy", label: "Higher Body Fat", desc: "Higher soft tissue density" },
                  { key: "not_sure", label: "Not Sure / Skip", desc: "Standard reference" }
                ].map((item) => {
                  const isSelected = bodyShape === item.key;
                  return (
                    <div
                      key={item.key}
                      onClick={() => setBodyShape(item.key)}
                      className={`p-3.5 rounded-2xl border cursor-pointer text-center transition-all ${
                        isSelected
                          ? "card-selected-glow bg-sr-panel"
                          : "bg-sr-canvas/60 border-sr-line/60 hover:bg-sr-panel"
                      }`}
                    >
                      <div className="text-xs font-bold text-sr-ink">{t(item.label)}</div>
                      <div className="text-[10px] text-sr-muted mt-1">{t(item.desc)}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 5: DAILY ACTIVITY LEVEL */}
          {step === 5 && (
            <div>
              <span className="text-xs font-mono uppercase text-sr-accent">
                {t("Checklist 5/8 · NEAT & Activity")}
              </span>
              <h2 className="text-2xl font-bold text-sr-ink mt-1">
                {t("Daily Non-Exercise Activity?")}
              </h2>
              <p className="text-xs text-sr-muted mt-1.5 leading-relaxed">
                {t("Accounts for your job and step count to prevent systemic recovery fatigue.")}
              </p>

              <div className="mt-5 space-y-2.5">
                {[
                  { key: "sitting", title: "Mostly Sitting", desc: "Desk job, computer work, driving, minimal daily steps" },
                  { key: "light", title: "Lightly Active", desc: "Occasional walking, light errands, 5,000-7,000 steps" },
                  { key: "moderate", title: "Moderately Active", desc: "On your feet frequently, retail/teaching, 8,000-11,000 steps" },
                  { key: "very_active", title: "Very Active / Physical Labor", desc: "Construction, nursing, heavy manual work" }
                ].map((item) => (
                  <div
                    key={item.key}
                    onClick={() => setDailyActivity(item.key)}
                    className={`p-3.5 rounded-2xl border cursor-pointer flex items-center justify-between transition-all ${
                      dailyActivity === item.key
                        ? "card-selected-glow bg-sr-panel"
                        : "bg-sr-canvas/60 border-sr-line/60 hover:bg-sr-panel"
                    }`}
                  >
                    <div>
                      <div className="text-sm font-semibold text-sr-ink">{t(item.title)}</div>
                      <div className="text-xs text-sr-muted mt-0.5">{t(item.desc)}</div>
                    </div>
                    {dailyActivity === item.key && (
                      <CheckCircle2 size={16} className="text-sr-accent" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STEP 6: SLEEP DURATION */}
          {step === 6 && (
            <div>
              <span className="text-xs font-mono uppercase text-sr-accent">
                {t("Checklist 6/8 · Recovery")}
              </span>
              <h2 className="text-2xl font-bold text-sr-ink mt-1">
                {t("Average Sleep per Night?")}
              </h2>
              <p className="text-xs text-sr-muted mt-1.5 leading-relaxed">
                {t("Muscular protein synthesis and central nervous system recovery depend directly on sleep.")}
              </p>

              <div className="grid grid-cols-2 gap-3 mt-6">
                {[
                  { key: "under_6", label: "Less than 6 hrs", desc: "High recovery risk" },
                  { key: "6_7", label: "6 to 7 hours", desc: "Moderate baseline" },
                  { key: "7_8", label: "7 to 8 hours", desc: "Optimal hypertrophy recovery" },
                  { key: "over_8", label: "More than 8 hrs", desc: "High recovery capacity" }
                ].map((item) => (
                  <div
                    key={item.key}
                    onClick={() => setSleepHours(item.key)}
                    className={`p-4 rounded-2xl border cursor-pointer text-center transition-all ${
                      sleepHours === item.key
                        ? "card-selected-glow bg-sr-panel"
                        : "bg-sr-canvas/60 border-sr-line/60 hover:bg-sr-panel"
                    }`}
                  >
                    <Moon size={18} className="mx-auto text-sr-accent mb-2" />
                    <div className="text-xs font-bold text-sr-ink">{t(item.label)}</div>
                    <div className="text-[10px] text-sr-muted mt-1">{t(item.desc)}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STEP 7: BIGGEST CHALLENGE */}
          {step === 7 && (
            <div>
              <span className="text-xs font-mono uppercase text-sr-accent">
                {t("Checklist 7/8 · Behavioral Obstacles")}
              </span>
              <h2 className="text-2xl font-bold text-sr-ink mt-1">
                {t("Your Biggest Fitness Challenge?")}
              </h2>
              <p className="text-xs text-sr-muted mt-1.5 leading-relaxed">
                {t("Helps tailor workout scheduling and deload frequencies.")}
              </p>

              <div className="mt-5 space-y-2.5">
                {[
                  { key: "time", title: "Lack of Time / Busy Schedule" },
                  { key: "motivation", title: "Lack of Motivation / Accountability" },
                  { key: "structure", title: "No Proper Workout Plan" },
                  { key: "knowledge", title: "Lack of Exercise Knowledge" },
                  { key: "consistency", title: "Difficulty Staying Consistent" }
                ].map((item) => (
                  <div
                    key={item.key}
                    onClick={() => setBiggestChallenge(item.key)}
                    className={`p-3.5 rounded-2xl border cursor-pointer flex items-center justify-between transition-all ${
                      biggestChallenge === item.key
                        ? "card-selected-glow bg-sr-panel"
                        : "bg-sr-canvas/60 border-sr-line/60 hover:bg-sr-panel"
                    }`}
                  >
                    <span className="text-xs font-semibold text-sr-ink">{t(item.title)}</span>
                    {biggestChallenge === item.key && (
                      <CheckCircle2 size={16} className="text-sr-accent" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STEP 8: WORKOUT FREQUENCY */}
          {step === 8 && (
            <div>
              <span className="text-xs font-mono uppercase text-sr-accent">
                {t("Checklist 8/8 · Habit Baseline")}
              </span>
              <h2 className="text-2xl font-bold text-sr-ink mt-1">
                {t("Current Exercise Frequency?")}
              </h2>
              <p className="text-xs text-sr-muted mt-1.5 leading-relaxed">
                {t("How often have you worked out over the last 3 months?")}
              </p>

              <div className="mt-5 space-y-2.5">
                {[
                  { key: "never", title: "Never or inactive" },
                  { key: "occasionally", title: "Occasionally / sporadic" },
                  { key: "1_2", title: "1 to 2 days / week" },
                  { key: "3_4", title: "3 to 4 days / week" },
                  { key: "5_plus", title: "5+ days / week (Consistent athlete)" }
                ].map((item) => (
                  <div
                    key={item.key}
                    onClick={() => setCurrentFrequency(item.key)}
                    className={`p-3.5 rounded-2xl border cursor-pointer flex items-center justify-between transition-all ${
                      currentFrequency === item.key
                        ? "card-selected-glow bg-sr-panel"
                        : "bg-sr-canvas/60 border-sr-line/60 hover:bg-sr-panel"
                    }`}
                  >
                    <span className="text-xs font-semibold text-sr-ink">{t(item.title)}</span>
                    {currentFrequency === item.key && (
                      <CheckCircle2 size={16} className="text-sr-accent" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* iOS Bottom Sticky Button */}
      <footer className="max-w-xl w-full mx-auto pb-safe">
        <button
          type="button"
          onClick={next}
          className="w-full h-13 rounded-2xl bg-sr-brand text-white font-bold text-sm flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(255,48,56,0.3)] active:scale-98 transition-all hover:bg-sr-brand-hover"
        >
          <span>{step === totalChecklistSteps ? t("Complete Profile & Update Plan") : t("Continue")}</span>
          <ChevronRight size={17} />
        </button>
      </footer>
    </div>
  );
}
