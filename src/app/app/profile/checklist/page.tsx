"use client";

import { useLanguage } from "@/lib/i18n/LanguageContext";
import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Scale,
  Activity,
  Dumbbell,
  AlertCircle
} from "lucide-react";
import { DailyActivity, FitnessLevel, RestrictionType } from "@/lib/engine/types";
import { loadAssessmentProgress, saveAssessmentProgress } from "@/lib/assessment/storage";
import { ACTIVITY_LEVEL_OPTIONS } from "@/lib/nutrition/mifflinStJeor";

export default function ProfileChecklistPage() {
  const { t } = useLanguage();
  const router = useRouter();

  const [step, setStep] = useState(1);
  const totalChecklistSteps = 4;

  const [heightCm, setHeightCm] = useState(175);
  const [weightKg, setWeightKg] = useState(74);
  const [targetWeightKg, setTargetWeightKg] = useState(74);
  const [dailyActivity, setDailyActivity] = useState<DailyActivity>("moderately_active");
  const [fitnessLevel, setFitnessLevel] = useState<FitnessLevel>("beginner");
  const [daysPerWeek, setDaysPerWeek] = useState<number>(3);
  const [restrictions, setRestrictions] = useState<RestrictionType[]>(["none"]);

  useEffect(() => {
    const saved = loadAssessmentProgress();
    if (saved.heightCm) setHeightCm(saved.heightCm);
    if (saved.weightKg) setWeightKg(saved.weightKg);
    if (saved.targetWeightKg) setTargetWeightKg(saved.targetWeightKg);
    if (saved.dailyActivity) setDailyActivity(saved.dailyActivity);
    if (saved.fitnessLevel) setFitnessLevel(saved.fitnessLevel);
    if (saved.daysPerWeek) setDaysPerWeek(Math.min(5, Math.max(2, saved.daysPerWeek)));
    if (saved.restrictions?.length) setRestrictions(saved.restrictions);
  }, []);

  const handleFinishChecklist = () => {
    const current = loadAssessmentProgress();
    saveAssessmentProgress({
      ...current,
      location: "gym",
      equipment: ["fully_equipped_gym"],
      muscleFocus: [],
      heightCm,
      weightKg,
      targetWeightKg,
      dailyActivity,
      fitnessLevel,
      daysPerWeek: Math.min(5, Math.max(2, daysPerWeek)),
      restrictions
    });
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
            {t("TEAM GARRADAS CHECKLIST")}
          </span>
          <div className="text-xs font-bold text-sr-ink">
            {t("Step") + " "} {step} {" " + t("of") + " "} {totalChecklistSteps}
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

      <main className="max-w-xl w-full mx-auto my-auto py-6">
        <div className="ios-glass-card rounded-3xl p-6 md:p-8 border border-sr-line space-y-5">
          {step === 1 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sr-accent text-xs font-mono uppercase">
                <Scale size={14} />
                <span>{t("1/4 · Biometric Baseline")}</span>
              </div>
              <h2 className="text-2xl font-bold text-sr-ink">
                {t("Confirm height and weight metrics")}
              </h2>
              <p className="text-xs text-sr-muted">
                {t("Used for Mifflin-St Jeor BMR, TDEE, and daily 2.0 g/kg protein & 0.8 g/kg fat targets.")}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block bg-sr-panel rounded-2xl p-3 border border-sr-line">
                  <span className="text-[11px] text-sr-muted block mb-1">{t("Height (cm)")}</span>
                  <input
                    type="number"
                    min={120}
                    max={230}
                    value={heightCm}
                    onChange={(e) => setHeightCm(Number(e.target.value) || 175)}
                    className="w-full bg-sr-canvas rounded-xl px-3 py-2 text-sm font-mono font-bold text-sr-ink border border-sr-line"
                  />
                </label>
                <label className="block bg-sr-panel rounded-2xl p-3 border border-sr-line">
                  <span className="text-[11px] text-sr-muted block mb-1">{t("Current Weight (kg)")}</span>
                  <input
                    type="number"
                    min={35}
                    max={250}
                    value={weightKg}
                    onChange={(e) => setWeightKg(Number(e.target.value) || 74)}
                    className="w-full bg-sr-canvas rounded-xl px-3 py-2 text-sm font-mono font-bold text-sr-ink border border-sr-line"
                  />
                </label>
                <label className="block bg-sr-panel rounded-2xl p-3 border border-sr-line">
                  <span className="text-[11px] text-sr-muted block mb-1">{t("Target Weight (kg)")}</span>
                  <input
                    type="number"
                    min={35}
                    max={250}
                    value={targetWeightKg}
                    onChange={(e) => setTargetWeightKg(Number(e.target.value) || 74)}
                    className="w-full bg-sr-canvas rounded-xl px-3 py-2 text-sm font-mono font-bold text-sr-ink border border-sr-line"
                  />
                </label>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sr-accent text-xs font-mono uppercase">
                <Activity size={14} />
                <span>{t("2/4 · Mifflin-St Jeor Activity Factor")}</span>
              </div>
              <h2 className="text-2xl font-bold text-sr-ink">
                {t("Daily activity multiplier")}
              </h2>
              <div className="space-y-2">
                {ACTIVITY_LEVEL_OPTIONS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setDailyActivity(item.id)}
                    className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all ${
                      dailyActivity === item.id
                        ? "card-selected-glow bg-sr-panel"
                        : "bg-sr-canvas/60 border-sr-line/60 hover:bg-sr-panel"
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold text-sr-ink">{t(item.label)}</div>
                      <div className="text-[11px] text-sr-muted mt-0.5">{t(item.description)}</div>
                    </div>
                    {dailyActivity === item.id && <CheckCircle2 size={16} className="text-sr-accent shrink-0" />}
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sr-accent text-xs font-mono uppercase">
                <Dumbbell size={14} />
                <span>{t("3/4 · Commercial Gym Split")}</span>
              </div>
              <h2 className="text-2xl font-bold text-sr-ink">
                {t("Experience & Weekly Frequency")}
              </h2>

              <div className="grid grid-cols-2 gap-2">
                {(["complete_beginner", "beginner", "intermediate", "advanced"] as FitnessLevel[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setFitnessLevel(lvl)}
                    className={`p-3 rounded-xl border text-xs font-bold capitalize ${
                      fitnessLevel === lvl
                        ? "card-selected-glow bg-sr-panel text-sr-accent"
                        : "bg-sr-canvas/60 border-sr-line/60 text-sr-muted"
                    }`}
                  >
                    {t(lvl.replace(/_/g, " "))}
                  </button>
                ))}
              </div>

              <div className="space-y-2 pt-2">
                {[
                  { days: 2, desc: "AB Split (Beginner)" },
                  { days: 3, desc: "Full Body (Beginner/Interm.) · ABC (Interm.)" },
                  { days: 4, desc: "ABCD Split (Intermediate & Advanced)" },
                  { days: 5, desc: "ABCDE Split (Advanced)" }
                ].map((opt) => (
                  <button
                    key={opt.days}
                    type="button"
                    onClick={() => setDaysPerWeek(opt.days)}
                    className={`w-full p-3 rounded-2xl border text-left flex items-center justify-between ${
                      daysPerWeek === opt.days
                        ? "card-selected-glow bg-sr-panel"
                        : "bg-sr-canvas/60 border-sr-line/60"
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold text-sr-ink">{opt.days} {t("days / week")}</div>
                      <div className="text-[11px] text-sr-muted">{t(opt.desc)}</div>
                    </div>
                    {daysPerWeek === opt.days && <CheckCircle2 size={16} className="text-sr-accent shrink-0" />}
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sr-accent text-xs font-mono uppercase">
                <AlertCircle size={14} />
                <span>{t("4/4 · Joint Safety & Limitations")}</span>
              </div>
              <h2 className="text-2xl font-bold text-sr-ink">
                {t("Any physical limitations or sensitive joints?")}
              </h2>
              <div className="space-y-2">
                {(["none", "back", "knee", "shoulder", "other"] as RestrictionType[]).map((r) => {
                  const selected = restrictions.includes(r);
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        if (r === "none") {
                          setRestrictions(["none"]);
                        } else {
                          const cur = restrictions.filter((x) => x !== "none");
                          const next = selected ? cur.filter((x) => x !== r) : [...cur, r];
                          setRestrictions(next.length ? next : ["none"]);
                        }
                      }}
                      className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between ${
                        selected
                          ? "card-selected-glow bg-sr-panel"
                          : "bg-sr-canvas/60 border-sr-line/60"
                      }`}
                    >
                      <span className="text-xs font-semibold capitalize text-sr-ink">
                        {r === "none" ? t("No physical limitations") : t(`Sensitive ${r}`)}
                      </span>
                      {selected && <CheckCircle2 size={16} className="text-sr-accent" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </main>

      <footer className="max-w-xl w-full mx-auto pb-safe">
        <button
          type="button"
          onClick={next}
          className="w-full h-13 rounded-2xl bg-sr-brand text-white font-bold text-sm flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(255,48,56,0.3)] active:scale-98 transition-all hover:bg-sr-brand-hover"
        >
          <span>{step === totalChecklistSteps ? t("Save & Update Plan") : t("Continue")}</span>
          <ChevronRight size={17} />
        </button>
      </footer>
    </div>
  );
}
