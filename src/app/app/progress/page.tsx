"use client";

import { useLanguage } from "@/lib/i18n/LanguageContext";
import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid
} from "recharts";
import {
  CheckCircle,
  Scale,
  Award,
  Flame,
  Clock,
  Dumbbell,
  Calendar
} from "lucide-react";
import { IosNavBar } from "@/components/layout/IosNavBar";
import { BodyMeasurementsAndPhotos } from "@/components/profile/BodyMeasurementsAndPhotos";
import { useAuth } from "@/lib/auth/authContext";
import { loadAssessmentProgress } from "@/lib/assessment/storage";
import {
  loadOrCreateMemberProgram,
  MemberProgramState,
  getWeekCompletionSummary
} from "@/lib/member/progressionService";
import {
  buildProgressTimeSeries,
  extractExerciseRecords
} from "@/lib/member/analyticsService";
import {
  calculateMifflinStJeorNutrition,
  evaluateDietAdjustment,
  type DietAdjustmentRecommendation,
  type WeightLogEntry
} from "@/lib/nutrition/mifflinStJeor";
import type { AssessmentAnswers } from "@/lib/engine/types";
import { dbClient as supabase } from "@/lib/db/browserClient";

interface DietAdherenceEntry {
  id: string;
  loggedDate: string;
  adherencePct: number;
  notes?: string;
}

interface CaloriePlanHistoryEntry {
  id: string;
  recordedAt: string;
  bmr: number;
  tdee: number;
  activityFactor: number;
  targetCalories: number;
  proteinG: number;
  fatG: number;
  carbsG: number;
  goal: string;
  adjustmentDeltaKcal: number;
  adjustmentReason?: string;
}

export default function ProgressPage() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [program, setProgram] = useState<MemberProgramState | null>(null);
  const [answers, setAnswers] = useState<AssessmentAnswers | null>(null);
  const [range, setRange] = useState<"7d" | "30d" | "12w">("30d");
  const [selectedExKey, setSelectedExKey] = useState<string | null>(null);
  const [measurements, setMeasurements] = useState<{ date: string; rawDate: string; weight: number }[]>([]);
  const [adherenceLogs, setAdherenceLogs] = useState<DietAdherenceEntry[]>([]);
  const [calorieHistory, setCalorieHistory] = useState<CaloriePlanHistoryEntry[]>([]);
  const [adherencePctInput, setAdherencePctInput] = useState<number>(85);
  const [adherenceNote, setAdherenceNote] = useState<string>("");
  const [advisorFeedback, setAdvisorFeedback] = useState<string>("");
  const [manualOffsetKcal, setManualOffsetKcal] = useState<number>(0);

  const nutritionKey = user ? `fit_planner_nutrition_profile_${user.id}` : "fit_planner_nutrition_profile";

  useEffect(() => {
    let active = true;
    async function init() {
      const loadedAnswers = loadAssessmentProgress();
      if (active) setAnswers(loadedAnswers);

      try {
        const storedOffset = Number(localStorage.getItem(`${nutritionKey}_calorie_offset`) || "0");
        if (Number.isFinite(storedOffset) && active) setManualOffsetKcal(storedOffset);

        const localAdh = JSON.parse(localStorage.getItem(`${nutritionKey}_diet_adherence`) || "[]");
        if (Array.isArray(localAdh) && active) setAdherenceLogs(localAdh);

        const localCal = JSON.parse(localStorage.getItem(`${nutritionKey}_calorie_plan_history`) || "[]");
        if (Array.isArray(localCal) && active) setCalorieHistory(localCal);
      } catch {}

      const prog = await loadOrCreateMemberProgram(user?.id, Boolean(user?.isDemoAccount), loadedAnswers);
      if (active) setProgram(prog);

      if (supabase && user && !user.isDemoAccount) {
        const [{ data: mData }, { data: adhData }, { data: calData }] = await Promise.all([
          supabase
            .from("body_measurements")
            .select("value, recorded_at")
            .eq("user_id", user.id)
            .eq("measurement_type", "weight")
            .order("recorded_at", { ascending: true }),
          supabase
            .from("diet_adherence_logs")
            .select("id, logged_date, adherence_pct, notes")
            .eq("user_id", user.id)
            .order("logged_date", { ascending: false })
            .limit(30),
          supabase
            .from("calorie_plan_history")
            .select("*")
            .eq("user_id", user.id)
            .order("created_at", { ascending: false })
            .limit(20)
        ]);
        if (mData && active) {
          setMeasurements(
            mData.map((m: any) => ({
              date: new Date(m.recorded_at).toLocaleDateString("en-GB", { month: "short", day: "numeric" }),
              rawDate: String(m.recorded_at),
              weight: Number(m.value)
            }))
          );
        }
        if (adhData && active) {
          setAdherenceLogs(
            adhData.map((r: any) => ({
              id: r.id,
              loggedDate: r.logged_date,
              adherencePct: Number(r.adherence_pct),
              notes: r.notes || undefined
            }))
          );
        }
        if (calData && calData.length > 0 && active) {
          setCalorieHistory(
            calData.map((c: any) => ({
              id: c.id,
              recordedAt: c.created_at,
              bmr: c.bmr,
              tdee: c.tdee,
              activityFactor: Number(c.activity_factor),
              targetCalories: c.target_calories,
              proteinG: c.protein_g,
              fatG: c.fat_g,
              carbsG: c.carbs_g,
              goal: c.goal,
              adjustmentDeltaKcal: c.adjustment_delta_kcal || 0,
              adjustmentReason: c.adjustment_reason || undefined
            }))
          );
        }
      } else if (user && typeof window !== "undefined") {
        try {
          const localM = JSON.parse(localStorage.getItem(`sr_measurements_${user.id}`) || "[]");
          if (active) {
            setMeasurements(
              localM
                .filter((m: any) => m.measurement_type === "weight")
                .map((m: any) => ({
                  date: new Date(m.recorded_at).toLocaleDateString("en-GB", { month: "short", day: "numeric" }),
                  rawDate: String(m.recorded_at),
                  weight: Number(m.value)
                }))
            );
          }
        } catch {}
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [user, nutritionKey]);

  const logs = program?.logs || [];
  const totalCompletedWorkouts = logs.length;
  const activeTrainingDays = new Set(logs.map((l) => new Date(l.completedAt).toISOString().slice(0, 10))).size;
  const totalSetsLogged = logs.reduce((acc, l) => acc + (l.totalSets || 0), 0);
  const totalTrainingMinutes = logs.reduce((acc, l) => acc + (l.durationMinutes || 0), 0);
  const totalCompletedExercises = logs.reduce(
    (acc, l) => acc + l.exercises.filter((e) => e.sets.some((s) => s.completed)).length,
    0
  );

  const statesList = program ? Object.values(program.sessionStates) : [];
  const nonRecoveryStates = statesList.filter((s) => s.status !== "recovery");
  const statusCounts = {
    scheduled: nonRecoveryStates.length,
    started: nonRecoveryStates.filter((s) => s.status === "in_progress").length,
    completed: nonRecoveryStates.filter((s) => s.status === "completed").length,
    skipped: nonRecoveryStates.filter((s) => s.status === "skipped").length
  };

  const weekSummary = program ? getWeekCompletionSummary(program, program.currentWeek) : null;
  const chartSeries = buildProgressTimeSeries(logs, range);
  const exerciseRecords = extractExerciseRecords(logs);
  const activeRecord =
    exerciseRecords.find((r) => r.key === selectedExKey) || exerciseRecords[0] || null;

  const avgDietAdherencePct =
    adherenceLogs.length > 0
      ? Math.round(adherenceLogs.reduce((acc, l) => acc + l.adherencePct, 0) / adherenceLogs.length)
      : 0;
  const workoutAdherencePct = weekSummary?.completionPct ?? 0;

  const mifflinCurrent = answers?.weightKg
    ? calculateMifflinStJeorNutrition({
        gender: answers.gender,
        age: answers.age || 28,
        heightCm: answers.heightCm || 175,
        weightKg: measurements.at(-1)?.weight || answers.weightKg,
        targetWeightKg: answers.targetWeightKg,
        activityLevel: answers.dailyActivity,
        goal: answers.goal,
        manualCalorieOffsetKcal: manualOffsetKcal
      })
    : null;

  const weightHistoryForEval: WeightLogEntry[] = measurements.map((m) => ({
    date: m.rawDate,
    weightKg: m.weight
  }));

  const dietRecommendation: DietAdjustmentRecommendation | null = mifflinCurrent
    ? evaluateDietAdjustment({
        goal: mifflinCurrent.goal,
        weightHistory: weightHistoryForEval,
        dietAdherencePct: avgDietAdherencePct,
        workoutAdherencePct,
        currentTargetCalories: mifflinCurrent.targetCalories,
        currentCarbsG: mifflinCurrent.carbsG,
        lastAdjustmentDate: calorieHistory.find((h) => h.adjustmentDeltaKcal !== 0)?.recordedAt || null,
        gender: answers?.gender
      })
    : null;

  const handleLogDietAdherence = async (e: React.FormEvent) => {
    e.preventDefault();
    const pct = Math.min(100, Math.max(0, Math.round(adherencePctInput)));
    const todayIso = new Date().toISOString().slice(0, 10);
    const entry: DietAdherenceEntry = {
      id: `adh-${todayIso}`,
      loggedDate: todayIso,
      adherencePct: pct,
      notes: adherenceNote.trim() || undefined
    };
    const nextLogs = [entry, ...adherenceLogs.filter((l) => l.loggedDate !== todayIso)].slice(0, 30);
    setAdherenceLogs(nextLogs);
    try {
      localStorage.setItem(`${nutritionKey}_diet_adherence`, JSON.stringify(nextLogs));
    } catch {}
    if (supabase && user && !user.isDemoAccount) {
      await supabase.from("diet_adherence_logs").upsert(
        {
          user_id: user.id,
          logged_date: todayIso,
          adherence_pct: pct,
          target_calories: mifflinCurrent?.targetCalories || null,
          notes: entry.notes || null
        },
        { onConflict: "user_id,logged_date" }
      );
    }
    setAdherenceNote("");
    setAdvisorFeedback(t("Diet adherence logged."));
    setTimeout(() => setAdvisorFeedback(""), 3000);
  };

  const handleConfirmDietAdjustment = async () => {
    if (!dietRecommendation || !mifflinCurrent || dietRecommendation.status !== "adjust_recommended") return;
    const nextOffset = manualOffsetKcal + dietRecommendation.recommendedDeltaKcal;
    const updatedNutrition = calculateMifflinStJeorNutrition({
      gender: answers?.gender,
      age: answers?.age || 28,
      heightCm: answers?.heightCm || 175,
      weightKg: measurements.at(-1)?.weight || answers?.weightKg || 75,
      activityLevel: answers?.dailyActivity,
      goal: answers?.goal,
      manualCalorieOffsetKcal: nextOffset
    });
    const isoNow = new Date().toISOString();
    const newEntry: CaloriePlanHistoryEntry = {
      id: `cal-${isoNow}`,
      recordedAt: isoNow,
      bmr: updatedNutrition.bmr,
      tdee: updatedNutrition.tdee,
      activityFactor: updatedNutrition.activityFactor,
      targetCalories: updatedNutrition.targetCalories,
      proteinG: updatedNutrition.proteinG,
      fatG: updatedNutrition.fatG,
      carbsG: updatedNutrition.carbsG,
      goal: updatedNutrition.goal,
      adjustmentDeltaKcal: dietRecommendation.recommendedDeltaKcal,
      adjustmentReason: dietRecommendation.summary
    };
    setManualOffsetKcal(nextOffset);
    const nextHist = [newEntry, ...calorieHistory].slice(0, 20);
    setCalorieHistory(nextHist);
    try {
      localStorage.setItem(`${nutritionKey}_calorie_offset`, String(nextOffset));
      localStorage.setItem(`${nutritionKey}_calorie_plan_history`, JSON.stringify(nextHist));
    } catch {}
    if (supabase && user && !user.isDemoAccount) {
      await supabase.from("calorie_plan_history").insert({
        user_id: user.id,
        bmr: updatedNutrition.bmr,
        tdee: updatedNutrition.tdee,
        activity_factor: updatedNutrition.activityFactor,
        target_calories: updatedNutrition.targetCalories,
        protein_g: updatedNutrition.proteinG,
        fat_g: updatedNutrition.fatG,
        carbs_g: updatedNutrition.carbsG,
        goal: updatedNutrition.goal,
        adjustment_delta_kcal: dietRecommendation.recommendedDeltaKcal,
        adjustment_reason: dietRecommendation.summary
      });
    }
    setAdvisorFeedback(t("Confirmed and saved new calorie & carbohydrate plan."));
  };

  const handleSubmitCoachReview = async () => {
    if (!dietRecommendation) return;
    if (supabase && user && !user.isDemoAccount) {
      await supabase.from("member_assessment_versions").insert({
        user_id: user.id,
        version_number: Date.now() % 100000,
        answers_json: answers || {},
        change_summary: `Diet/progress review requested: ${dietRecommendation.summary}`,
        affects_eligibility: false,
        requires_professional_review: true,
        review_status: "pending_review"
      });
    }
    setAdvisorFeedback(t("Flagged case submitted for coach / professional review. No automatic calorie change was applied."));
  };

  return (
    <div className="flex-1 max-w-4xl w-full mx-auto p-4 md:p-6 space-y-6 pb-32 sm:pb-16">
      <IosNavBar
        title={t("Progress & Analytics")}
        subtitle={t("Real recorded workout completion, sets, duration, and personal records")}
        action={
          <Link
            href="/app/profile"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-sr-panel border border-sr-line text-sr-accent text-xs font-bold"
          >
            <Scale size={14} />
            <span>{t("Log Measurements")}</span>
          </Link>
        }
      />

      {/* OVERVIEW KPI CARDS (ZERO FABRICATED DATA) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        <div className="ios-glass-card rounded-2xl p-4 border border-sr-line">
          <div className="flex items-center gap-1.5 text-[11px] text-sr-muted">
            <CheckCircle size={13} className="text-[var(--ok)]" /> {" " + t("Completed Workouts") + " "}
          </div>
          <div className="text-2xl font-bold num-mono text-sr-ink mt-1.5">
            {totalCompletedWorkouts}
          </div>
          <div className="text-[11px] text-sr-muted mt-1 font-mono">
            {activeTrainingDays} {" " + t("active days") + " "}
          </div>
        </div>

        <div className="ios-glass-card rounded-2xl p-4 border border-sr-line">
          <div className="flex items-center gap-1.5 text-[11px] text-sr-muted">
            <Flame size={13} className="text-sr-accent" /> {" " + t("Week Adherence") + " "}
          </div>
          <div className="text-2xl font-bold num-mono text-sr-accent mt-1.5">
            {weekSummary ? `${weekSummary.completionPct}%` : "0%"}
          </div>
          <div className="text-[11px] text-sr-muted mt-1 font-mono">
            {t("Week") + " "} {program?.currentWeek || 1} {" " + t("of") + " "} {program?.totalWeeks || 12}
          </div>
        </div>

        <div className="ios-glass-card rounded-2xl p-4 border border-sr-line">
          <div className="flex items-center gap-1.5 text-[11px] text-sr-muted">
            <Award size={13} className="text-sr-accent" /> {" " + t("Total Sets Logged") + " "}
          </div>
          <div className="text-2xl font-bold num-mono text-sr-ink mt-1.5">
            {totalSetsLogged}
          </div>
          <div className="text-[11px] text-sr-muted mt-1 font-mono">
            {totalCompletedExercises} {" " + t("exercises") + " "}
          </div>
        </div>

        <div className="ios-glass-card rounded-2xl p-4 border border-sr-line">
          <div className="flex items-center gap-1.5 text-[11px] text-sr-muted">
            <Clock size={13} className="text-amber-700 dark:text-amber-300" /> {" " + t("Training Time") + " "}
          </div>
          <div className="text-2xl font-bold num-mono text-sr-ink mt-1.5">
            {totalTrainingMinutes} <span className="text-xs font-normal text-sr-muted">{t("min")}</span>
          </div>
          <div className="text-[11px] text-sr-muted mt-1 font-mono">
            {exerciseRecords.length} {" " + t("exercises tracked") + " "}
          </div>
        </div>
      </div>

      {/* SCHEDULED VS STARTED VS COMPLETED VS SKIPPED */}
      <div className="ios-glass-card rounded-2xl p-4 border border-sr-line grid grid-cols-4 gap-2 text-center text-xs">
        <div>
          <div className="text-[10px] text-sr-muted font-mono uppercase">{t("Scheduled")}</div>
          <div className="text-base font-bold text-sr-ink">{statusCounts.scheduled}</div>
        </div>
        <div>
          <div className="text-[10px] text-sr-muted font-mono uppercase">{t("Started")}</div>
          <div className="text-base font-bold text-sr-accent">{statusCounts.started}</div>
        </div>
        <div>
          <div className="text-[10px] text-sr-muted font-mono uppercase">{t("Completed")}</div>
          <div className="text-base font-bold text-[var(--ok)]">{statusCounts.completed}</div>
        </div>
        <div>
          <div className="text-[10px] text-sr-muted font-mono uppercase">{t("Skipped")}</div>
          <div className="text-base font-bold text-amber-700 dark:text-amber-300">{statusCounts.skipped}</div>
        </div>
      </div>

      {/* INTERACTIVE WORKOUT FREQUENCY & VOLUME CHARTS */}
      <div className="ios-glass-card rounded-3xl p-5 md:p-6 border border-sr-line space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[11px] uppercase font-mono tracking-wider text-sr-accent">
              {t("Recorded Activity Trends")}
            </span>
            <h3 className="text-base font-bold text-sr-ink">
              {t("Completed Workouts, Volume & Duration")}
            </h3>
          </div>
          <div className="flex gap-1 bg-sr-canvas p-1 rounded-xl border border-sr-line">
            {(["7d", "30d", "12w"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`px-3 py-1 rounded-lg text-xs font-mono font-semibold ${
                  range === r ? "bg-sr-brand text-white" : "text-sr-muted"
                }`}
              >
                {r === "7d" ? t("7 Days") : r === "30d" ? t("30 Days") : t("12 Weeks")}
              </button>
            ))}
          </div>
        </div>

        {chartSeries.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="h-52">
              <div className="text-[11px] font-mono text-sr-muted mb-2">{t("Total Sets & Sessions")}</div>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-sr-line)" />
                  <XAxis dataKey="label" stroke="var(--color-sr-muted)" fontSize={11} />
                  <YAxis stroke="var(--color-sr-muted)" fontSize={11} />
                  <Tooltip contentStyle={{ backgroundColor: "var(--color-sr-panel)", borderColor: "var(--color-sr-line)", color: "var(--color-sr-ink)", fontSize: 12 }} />
                  <Bar dataKey="totalSets" name="Completed Sets" fill="var(--color-sr-accent)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="h-52">
              <div className="text-[11px] font-mono text-sr-muted mb-2">{t("Training Volume (kg)")}</div>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-sr-line)" />
                  <XAxis dataKey="label" stroke="var(--color-sr-muted)" fontSize={11} />
                  <YAxis stroke="var(--color-sr-muted)" fontSize={11} />
                  <Tooltip contentStyle={{ backgroundColor: "var(--color-sr-panel)", borderColor: "var(--color-sr-line)", color: "var(--color-sr-ink)", fontSize: 12 }} />
                  <Line type="monotone" dataKey="volumeKg" name="Volume (kg)" stroke="#cf2234" strokeWidth={2.5} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        ) : (
          <div className="p-6 rounded-2xl bg-sr-canvas/70 border border-sr-line/40 text-center space-y-2">
            <p className="text-xs text-sr-muted">
              {t("Complete your first workout to start tracking frequency, sets, and volume charts.")}
            </p>
            <Link href="/app/plan" className="inline-flex text-xs font-bold text-sr-accent hover:underline">
              {t("Open Current Training Plan &rarr;")}
            </Link>
          </div>
        )}
      </div>

      {/* EXERCISE-SPECIFIC HISTORY & PERSONAL RECORDS */}
      <div className="ios-glass-card rounded-3xl p-5 md:p-6 border border-sr-line space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <span className="text-[11px] uppercase font-mono tracking-wider text-sr-accent flex items-center gap-1.5">
              <Dumbbell size={13} /> {" " + t("Exercise Performance & Personal Records") + " "}
            </span>
            <h3 className="text-base font-bold text-sr-ink mt-0.5">
              {t("Equipment-Consistent Tracking")}
            </h3>
          </div>
          {exerciseRecords.length > 0 && (
            <select
              value={activeRecord?.key || ""}
              onChange={(e) => setSelectedExKey(e.target.value)}
              className="h-9 px-3 rounded-xl bg-sr-canvas border border-sr-line text-xs text-sr-ink"
            >
              {exerciseRecords.map((rec) => (
                <option key={rec.key} value={rec.key}>
                  {rec.exerciseName} ({rec.equipment})
                </option>
              ))}
            </select>
          )}
        </div>

        {activeRecord ? (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-sr-canvas border border-sr-line">
                <div className="text-sr-muted">{t("Equipment Category")}</div>
                <div className="font-bold text-sr-ink capitalize mt-0.5">{activeRecord.equipment}</div>
              </div>
              <div className="p-3 rounded-2xl bg-sr-canvas border border-sr-line">
                <div className="text-sr-muted">
                  {activeRecord.metricType === "weight_reps" ? t("Best Recorded Weight") : t("Best Recorded Reps")}
                </div>
                <div className="font-bold text-sr-accent mt-0.5">
                  {activeRecord.metricType === "weight_reps"
                    ? t("{0} kg", activeRecord.bestWeightKg)
                    : t("{0} reps", activeRecord.bestReps)}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-sr-canvas border border-sr-line">
                <div className="text-sr-muted">{t("Logged Sessions")}</div>
                <div className="font-bold text-sr-ink mt-0.5">{activeRecord.sessionsCount}</div>
              </div>
            </div>

            {activeRecord.history.length > 0 && (
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={activeRecord.history}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--color-sr-line)" />
                    <XAxis dataKey="date" stroke="var(--color-sr-muted)" fontSize={11} />
                    <YAxis stroke="var(--color-sr-muted)" fontSize={11} />
                    <Tooltip contentStyle={{ backgroundColor: "var(--color-sr-panel)", borderColor: "var(--color-sr-line)", color: "var(--color-sr-ink)", fontSize: 12 }} />
                    <Line
                      type="monotone"
                      dataKey={activeRecord.metricType === "weight_reps" ? "weightKg" : "reps"}
                      name={activeRecord.metricType === "weight_reps" ? "Top Weight (kg)" : "Top Reps"}
                      stroke="var(--ok)"
                      strokeWidth={2.5}
                      dot={{ r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        ) : (
          <p className="text-xs text-sr-muted">
            {t("No individual exercise logs recorded yet. Log sets inside a workout session to track exercise PRs.")}
          </p>
        )}
      </div>

      {/* WEIGHT TREND (ONLY FROM REAL LOGGED BODY MEASUREMENTS) */}
      <div className="ios-glass-card rounded-3xl p-5 md:p-6 border border-sr-line space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[11px] uppercase font-mono tracking-wider text-sr-accent">
              {t("Bodyweight History")}
            </span>
            <h3 className="text-base font-bold text-sr-ink">{t("Recorded Weigh-Ins")}</h3>
          </div>
          <Link href="/app/profile" className="text-xs font-semibold text-sr-accent hover:underline">
            {t("+ Add Measurement")}
          </Link>
        </div>
        {measurements.length > 0 ? (
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={measurements}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-sr-line)" />
                <XAxis dataKey="date" stroke="var(--color-sr-muted)" fontSize={11} />
                <YAxis stroke="var(--color-sr-muted)" fontSize={11} domain={["auto", "auto"]} />
                <Tooltip contentStyle={{ backgroundColor: "var(--color-sr-panel)", borderColor: "var(--color-sr-line)", color: "var(--color-sr-ink)", fontSize: 12 }} />
                <Line type="monotone" dataKey="weight" stroke="var(--color-sr-accent)" strokeWidth={2.5} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="text-xs text-sr-muted">
            {t("No bodyweight measurements logged yet. Record your current weight below to plot real changes.")}
          </p>
        )}
      </div>

      {/* DIET ADHERENCE & TEAM GARRADAS ±300 KCAL ADVISOR */}
      <div className="ios-glass-card rounded-3xl p-5 md:p-6 border border-sr-line space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[11px] uppercase font-mono tracking-wider text-sr-accent">
              {t("Nutrition Adherence & Adjustments")}
            </span>
            <h3 className="text-base font-bold text-sr-ink">{t("Diet Adherence & ±300 kcal Advisor")}</h3>
          </div>
          <div className="text-xs font-mono text-sr-muted">
            {t("Diet Adherence:")} <strong className="text-sr-accent">{avgDietAdherencePct}%</strong> ·{" "}
            {t("Workouts:")} <strong className="text-sr-ink">{workoutAdherencePct}%</strong>
          </div>
        </div>

        <form onSubmit={handleLogDietAdherence} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
          <label className="block text-xs">
            <span className="text-sr-muted block mb-1">{t("Today's Diet Adherence (%)")}</span>
            <input
              type="number"
              min={0}
              max={100}
              value={adherencePctInput}
              onChange={(e) => setAdherencePctInput(Number(e.target.value))}
              className="w-full h-10 px-3 rounded-xl bg-sr-canvas border border-sr-line text-sr-ink font-mono"
            />
          </label>
          <label className="block text-xs sm:col-span-2">
            <span className="text-sr-muted block mb-1">{t("Check-in Note (optional)")}</span>
            <input
              type="text"
              value={adherenceNote}
              onChange={(e) => setAdherenceNote(e.target.value)}
              placeholder={t("Hit protein & carbs around gym session")}
              className="w-full h-10 px-3 rounded-xl bg-sr-canvas border border-sr-line text-sr-ink"
            />
          </label>
          <button
            type="submit"
            className="h-10 px-4 rounded-xl bg-sr-brand text-white text-xs font-bold"
          >
            {t("Log Adherence")}
          </button>
        </form>

        {advisorFeedback && (
          <p className="text-xs text-sr-accent font-semibold">{advisorFeedback}</p>
        )}

        {dietRecommendation && mifflinCurrent && (
          <div className="p-4 rounded-2xl bg-sr-panel border border-sr-line space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-sr-ink">
                {t("Structured Review Status:")}{" "}
                <span className="text-sr-accent uppercase font-mono">
                  {dietRecommendation.status.replace(/_/g, " ")}
                </span>
              </span>
              <span className="text-xs font-mono text-sr-muted">
                {t("Current:")} {mifflinCurrent.targetCalories} kcal ({mifflinCurrent.carbsG}g C)
              </span>
            </div>
            <p className="text-xs text-sr-muted leading-relaxed">{dietRecommendation.summary}</p>
            <p className="text-[11px] text-sr-muted">
              {t("Manual confirmation is always required — calorie changes are never auto-applied after single weigh-ins.")}
            </p>

            {dietRecommendation.status === "adjust_recommended" && (
              <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-mono text-sr-accent">
                  {t("Proposed:")} {dietRecommendation.proposedCalories} kcal (
                  {dietRecommendation.recommendedDeltaKcal > 0 ? "+" : ""}
                  {dietRecommendation.recommendedDeltaKcal} kcal /{" "}
                  {dietRecommendation.recommendedCarbDeltaG > 0 ? "+" : ""}
                  {dietRecommendation.recommendedCarbDeltaG}g {t("Carbs")})
                </div>
                <button
                  type="button"
                  onClick={handleConfirmDietAdjustment}
                  className="px-4 py-2 rounded-xl bg-sr-brand text-white text-xs font-bold"
                >
                  {t("Confirm & Apply ±300 kcal Adjustment")}
                </button>
              </div>
            )}

            {dietRecommendation.status === "review_required" && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleSubmitCoachReview}
                  className="px-4 py-2 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-bold"
                >
                  {t("Submit for Coach / Professional Review")}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* CALORIE & MEAL PLAN HISTORY */}
      <div className="ios-glass-card rounded-3xl p-5 md:p-6 border border-sr-line space-y-3">
        <div className="text-[11px] uppercase font-mono tracking-wider text-sr-accent">
          {t("Calorie & Meal Plan History")}
        </div>
        {calorieHistory.length > 0 ? (
          <div className="space-y-2">
            {calorieHistory.map((item) => (
              <div
                key={item.id}
                className="p-3 rounded-2xl bg-sr-canvas/70 border border-sr-line flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <div className="font-bold text-sr-ink">
                    {item.targetCalories} kcal · P {item.proteinG}g / C {item.carbsG}g / F {item.fatG}g
                  </div>
                  <div className="text-[11px] text-sr-muted">
                    BMR {item.bmr} · TDEE {item.tdee} (×{item.activityFactor})
                    {item.adjustmentReason ? ` · ${item.adjustmentReason}` : ""}
                  </div>
                </div>
                <span className="text-[11px] font-mono text-sr-muted">
                  {new Date(item.recordedAt).toLocaleDateString("en-GB", { month: "short", day: "numeric", year: "numeric" })}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-sr-muted">
            {t("No saved calorie or meal plan snapshots yet. Save a daily snapshot on the Nutrition page or apply a reviewed adjustment.")}
          </p>
        )}
      </div>

      {/* BODY MEASUREMENTS & PRIVATE PROGRESS PHOTOS */}
      <BodyMeasurementsAndPhotos user={user} currentWeek={program?.currentWeek || 1} />

      {/* CHRONOLOGICAL WORKOUT HISTORY */}
      <div className="ios-glass-card rounded-3xl p-5 md:p-6 border border-sr-line space-y-3">
        <div className="text-[11px] uppercase font-mono tracking-wider text-sr-accent flex items-center gap-1.5">
          <Calendar size={13} /> {" " + t("Chronological Workout History") + " "}
        </div>
        {logs.length > 0 ? (
          <div className="space-y-2.5">
            {logs.map((log) => (
              <div
                key={log.id}
                className="p-3.5 rounded-2xl bg-sr-canvas/70 border border-sr-line/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <div className="text-xs font-bold text-sr-ink">{log.sessionTitle}</div>
                  <div className="text-[11px] text-sr-muted mt-0.5">
                    {t("Week") + " "} {log.weekNumber} · {log.exercises.length} {" " + t("exercises ·") + " "} {log.totalSets} {" " + t("sets ·") + " "} {log.durationMinutes} {" " + t("min") + " "}
                  </div>
                </div>
                <div className="text-right">
                  <span className="px-2 py-0.5 rounded-full bg-[#28DA8B]/15 text-[var(--ok)] text-[10px] font-mono uppercase">
                    {log.status}
                  </span>
                  <div className="text-[10px] font-mono text-sr-muted mt-1">
                    {new Date(log.completedAt).toLocaleDateString("en-GB", { month: "short", day: "numeric", year: "numeric" })}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-sr-muted">
            {t("Your completed training sessions will appear here permanently—even if you adjust your plan later.")}
          </p>
        )}
      </div>
    </div>
  );
}
