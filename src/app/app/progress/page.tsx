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
import { supabase } from "@/lib/supabase/client";

export default function ProgressPage() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [program, setProgram] = useState<MemberProgramState | null>(null);
  const [range, setRange] = useState<"7d" | "30d" | "12w">("30d");
  const [selectedExKey, setSelectedExKey] = useState<string | null>(null);
  const [measurements, setMeasurements] = useState<{ date: string; weight: number }[]>([]);

  useEffect(() => {
    let active = true;
    async function init() {
      const answers = loadAssessmentProgress();
      const prog = await loadOrCreateMemberProgram(user?.id, Boolean(user?.isDemoAccount), answers);
      if (active) setProgram(prog);

      if (supabase && user && !user.isDemoAccount) {
        const { data: mData } = await supabase
          .from("body_measurements")
          .select("value, recorded_at")
          .eq("user_id", user.id)
          .eq("measurement_type", "weight")
          .order("recorded_at", { ascending: true });
        if (mData && active) {
          setMeasurements(
            mData.map((m: any) => ({
              date: new Date(m.recorded_at).toLocaleDateString("en-GB", { month: "short", day: "numeric" }),
              weight: Number(m.value)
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
  }, [user]);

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
            {t("No bodyweight measurements logged yet. Record your current weight in Profile to plot real changes.")}
          </p>
        )}
      </div>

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
