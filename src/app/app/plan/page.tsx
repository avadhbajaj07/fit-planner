"use client";

import { useCatalogTranslation } from "@/lib/i18n/useCatalogTranslation";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  Calendar,
  Clock,
  Dumbbell,
  Play,
  SlidersHorizontal,
  Zap,
  BatteryMedium,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  ShieldAlert,
  Lock,
  Unlock,
  PauseCircle,
  RotateCcw,
  SkipForward,
  Award,
  X
} from "lucide-react";
import { IosNavBar } from "@/components/layout/IosNavBar";
import { loadAssessmentProgress } from "@/lib/assessment/storage";
import { evaluateDoubleProgression } from "@/lib/engine/workoutMath";
import { adjustSession, AdjustmentType } from "@/lib/engine/adjustments";
import { PlannedSession, Exercise } from "@/lib/engine/types";
import { ShareablePlanCard } from "@/components/workout/ShareablePlanCard";
import { getExerciseById } from "@/lib/data/exerciseLibrary";
import { useAuth } from "@/lib/auth/authContext";
import {
  getWeekCompletionSummary,
  loadOrCreateMemberProgram,
  MemberProgramState,
  saveLocalProgramState,
  unlockNextProgramWeek,
  updateSessionAction
} from "@/lib/member/progressionService";
import { dbClient as supabase } from "@/lib/db/browserClient";

export default function PlanPage() {
  const { t } = useLanguage();
  const translateExercise = useCatalogTranslation("exercises");
  const { user } = useAuth();
  const [program, setProgram] = useState<MemberProgramState | null>(null);
  const [selectedWeekNum, setSelectedWeekNum] = useState<number>(1);
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);
  const [showAdjustSheet, setShowAdjustSheet] = useState(false);
  const [adjustmentNotice, setAdjustmentNotice] = useState<string | null>(null);
  const [selectedExerciseModal, setSelectedExerciseModal] = useState<Exercise | null>(null);
  const [modalImageTab, setModalImageTab] = useState<"start" | "peak" | "main">("start");
  const [skipModalSession, setSkipModalSession] = useState<PlannedSession | null>(null);
  const [skipReason, setSkipReason] = useState("Schedule conflict");
  const [showMonthlyReview, setShowMonthlyReview] = useState(false);
  const [difficultyRating, setDifficultyRating] = useState(7);
  const [recoveryRating, setRecoveryRating] = useState(8);
  const [reviewNotes, setReviewNotes] = useState("");
  const daySliderRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    async function init() {
      const answers = loadAssessmentProgress();
      if (typeof window !== "undefined") {
        const params = new URLSearchParams(window.location.search);
        const equipParam = params.get("equipment");
        if (equipParam) answers.equipment = equipParam.split(",") as any;
        const locParam = params.get("location");
        if (locParam) answers.location = locParam as any;
      }
      const prog = await loadOrCreateMemberProgram(user?.id, Boolean(user?.isDemoAccount), answers);
      if (active) {
        setProgram(prog);
        setSelectedWeekNum(prog.currentWeek);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (daySliderRef.current) {
      const activeBtn = daySliderRef.current.children[selectedDayIdx] as HTMLElement;
      if (activeBtn) {
        activeBtn.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
      }
    }
  }, [selectedDayIdx]);

  if (!program) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 text-sm text-sr-muted">
        {t("Loading multi-week workout blueprint...")}
      </div>
    );
  }

  const plan = program.plan;
  const viewedWeekObj = program.weeks.find((w) => w.weekNumber === selectedWeekNum) || program.weeks[0];
  const isViewedWeekLocked = viewedWeekObj.status === "locked";
  const sessions = viewedWeekObj?.sessions || plan.weeklySessions;
  const activeSession: PlannedSession = sessions[selectedDayIdx] || sessions[0];
  const activeSessionState = program.sessionStates[`${selectedWeekNum}:${activeSession.id}`];
  const weekSummary = getWeekCompletionSummary(program, program.currentWeek);
  const currentWeek = program.weeks.find((week) => week.weekNumber === program.currentWeek);
  const currentWorkouts = currentWeek?.sessions.filter((session) => !session.isRestDay) ?? [];
  const getSessionStatus = (session: PlannedSession) =>
    program.sessionStates[`${program.currentWeek}:${session.id}`]?.status;
  const inProgress = currentWorkouts.find((session) => getSessionStatus(session) === "in_progress");
  const nextWorkout = inProgress ?? currentWorkouts.find((session) => {
    const status = getSessionStatus(session);
    return !status || status === "not_started" || status === "rescheduled";
  });
  const viewedSessionCompletedAt = activeSessionState?.completedAt;

  const workoutHistory = program.logs;
  function previousSetsFor(exerciseId: string, equipment: string) {
    for (const log of workoutHistory) {
      if (viewedSessionCompletedAt && log.completedAt >= viewedSessionCompletedAt) continue;
      const exercise = log.exercises.find((item) =>
        item.exerciseId === exerciseId && (!item.equipmentNeeded || item.equipmentNeeded === equipment)
      );
      const sets = exercise?.sets.filter((set) => set.completed && Number(set.reps) > 0);
      if (sets?.length) return sets;
    }
    return [];
  }


  const handleOpenDetail = (exerciseId: string) => {
    const found = getExerciseById(exerciseId);
    if (found) {
      setSelectedExerciseModal(found);
      setModalImageTab(found.startImage ? "start" : "main");
    }
  };

  const scrollSlider = (direction: "left" | "right") => {
    if (daySliderRef.current) {
      daySliderRef.current.scrollBy({ left: direction === "left" ? -180 : 180, behavior: "smooth" });
    }
  };

  const handleApplyAdjustment = (type: AdjustmentType) => {
    const modified = adjustSession(activeSession, type);
    const updatedSessions = [...sessions];
    updatedSessions[selectedDayIdx] = modified;

    const updatedWeeks = program.weeks.map((w) =>
      w.weekNumber === selectedWeekNum ? { ...w, sessions: updatedSessions } : w
    );
    const nextState: MemberProgramState = { ...program, weeks: updatedWeeks };
    setProgram(nextState);
    saveLocalProgramState(user?.id, nextState);

    const labels: Record<AdjustmentType, string> = {
      short_time: "Adjusted for 30-min express gym session (top movements, shorter rest).",
      low_energy: "Adjusted for controlled recovery (reduced working sets, extended rest).",
      machine_only: "Swapped to guided gym machines and cables.",
      bodyweight_only: "Swapped to guided gym machines and cables."
    };
    setAdjustmentNotice(labels[type]);
    setShowAdjustSheet(false);
  };

  const handleUnlockNextWeek = async () => {
    const { nextState, error } = await unlockNextProgramWeek({
      userId: user?.id,
      isDemo: Boolean(user?.isDemoAccount),
      state: program
    });
    if (error) {
      setAdjustmentNotice(error);
      return;
    }
    setProgram(nextState);
    setSelectedWeekNum(nextState.currentWeek);
    setSelectedDayIdx(0);
    setAdjustmentNotice(
      nextState.programStatus === "completed"
        ? `Congratulations! You completed the full ${nextState.totalWeeks}-week program!`
        : `Week ${nextState.currentWeek} unlocked and ready.`
    );
  };

  const handleSkipSession = async () => {
    if (!skipModalSession) return;
    const nextState = await updateSessionAction({
      userId: user?.id,
      isDemo: Boolean(user?.isDemoAccount),
      state: program,
      weekNumber: selectedWeekNum,
      sessionId: skipModalSession.id,
      action: "skip",
      skipReason
    });
    setProgram(nextState);
    setSkipModalSession(null);
    setAdjustmentNotice(`Marked "${skipModalSession.title}" skipped (${skipReason}).`);
  };

  const handleRescheduleNext = async () => {
    const targetIdx = (selectedDayIdx + 1) % sessions.length;
    const nextState = await updateSessionAction({
      userId: user?.id,
      isDemo: Boolean(user?.isDemoAccount),
      state: program,
      weekNumber: selectedWeekNum,
      sessionId: activeSession.id,
      action: "reschedule",
      newDayIndex: targetIdx
    });
    setProgram(nextState);
    setAdjustmentNotice(`Rescheduled "${activeSession.title}" to Day ${targetIdx + 1}. History preserved.`);
  };

  const handleTogglePause = async () => {
    const nextStatus = program.programStatus === "paused" ? "active" : "paused";
    const nextState: MemberProgramState = { ...program, programStatus: nextStatus };
    setProgram(nextState);
    saveLocalProgramState(user?.id, nextState);
    if (supabase && user && !user.isDemoAccount) {
      await supabase.from("member_workout_plans").update({ status: nextStatus }).eq("id", program.planId);
    }
    setAdjustmentNotice(nextStatus === "paused" ? "Program paused. Completed history preserved." : "Program resumed.");
  };

  const handleRestartCurrentWeek = async () => {
    const clearedStates = { ...program.sessionStates };
    sessions.forEach((s, idx) => {
      clearedStates[`${program.currentWeek}:${s.id}`] = {
        planId: program.planId,
        weekNumber: program.currentWeek,
        sessionId: s.id,
        scheduledDayIndex: idx,
        status: s.isRestDay ? "recovery" : "not_started",
        completedExercises: 0,
        totalExercises: s.exercises?.length || 0
      };
    });
    const nextState: MemberProgramState = { ...program, sessionStates: clearedStates };
    setProgram(nextState);
    saveLocalProgramState(user?.id, nextState);
    setAdjustmentNotice(`Week ${program.currentWeek} reset to Not Started. Past logged history remains preserved.`);
  };

  const handleSubmitMonthlyReview = async (e: React.FormEvent) => {
    e.preventDefault();
    const reviewPayload = {
      submittedAt: new Date().toISOString(),
      difficultyRating,
      recoveryRating,
      notes: reviewNotes,
      requestedModification: Boolean(reviewNotes.trim())
    };
    const updatedWeeks = program.weeks.map((w) =>
      w.weekNumber === program.currentWeek ? { ...w, monthlyReview: reviewPayload } : w
    );
    const nextState: MemberProgramState = { ...program, weeks: updatedWeeks };
    setProgram(nextState);
    saveLocalProgramState(user?.id, nextState);

    if (supabase && user && !user.isDemoAccount) {
      await supabase
        .from("workout_program_weeks")
        .update({ monthly_review_json: reviewPayload })
        .eq("user_id", user.id)
        .eq("plan_id", program.planId)
        .eq("week_number", program.currentWeek);

      if (reviewNotes.trim()) {
        await supabase.from("plan_review_requests").insert({
          user_id: user.id,
          plan_id: program.planId,
          trigger_reason: `4-Week Check-In Modification Request: ${reviewNotes.trim()}`,
          safety_flags: [],
          status: "pending"
        });
      }
    }
    setShowMonthlyReview(false);
    setAdjustmentNotice("4-Week Monthly Review saved.");
  };

  return (
    <div className="flex-1 max-w-4xl w-full mx-auto px-3.5 sm:px-6 py-3 space-y-4 pb-6">
      <IosNavBar
        title={t("Training Plan")}
        subtitle={t("{0} · Week {1} of {2} · {3} Days/Wk", plan.split.replace(/_/g, " ").toUpperCase(), program.currentWeek, program.totalWeeks, plan.daysPerWeek)}
        action={
          <button
            type="button"
            onClick={() => setShowAdjustSheet(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-sr-panel border border-sr-line text-xs font-semibold text-sr-accent hover:border-sr-accent/50 active:scale-95 transition-all shadow-sm"
          >
            <SlidersHorizontal size={13} />
            <span>{t("Adjust Day")}</span>
          </button>
        }
      />

      {program.programStatus === "active" && nextWorkout && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-sr-brand/35 bg-gradient-to-br from-sr-accent/10 to-sr-panel p-5" aria-label={t("Next workout")}>
          <div className="min-w-0">
            <p className="text-xs font-bold text-sr-accent">{inProgress ? t("In progress") : t("Up next")} {" " + t("· Week") + " "} {program.currentWeek}</p>
            <h2 className="mt-1 text-lg font-bold">{t(nextWorkout.title)}</h2>
            <p className="text-xs text-sr-muted">{nextWorkout.estimatedDuration || 45} {" " + t("min ·") + " "} {nextWorkout.exercises.length} {" " + t("exercises")}</p>
          </div>
          <Link href={`/app/workout/${nextWorkout.id}`} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-sr-brand px-4 sm:w-auto text-sm font-bold text-white hover:bg-sr-brand-hover">
            <Play size={15} aria-hidden="true" />
            {inProgress ? t("Resume workout") : t("Start workout")}
          </Link>
        </section>
      )}

      {adjustmentNotice && (
        <div className="p-3.5 rounded-2xl bg-sr-accent/15 border border-sr-accent/40 flex items-center justify-between text-xs text-sr-accent">
          <span>{adjustmentNotice}</span>
          <button type="button" onClick={() => setAdjustmentNotice(null)} className="text-sr-muted hover:text-sr-ink">
            <X size={15} />
          </button>
        </div>
      )}

      {/* MULTI-WEEK PROGRESSION STRIP */}
      <div className="ios-glass-card rounded-3xl p-4 border border-sr-line space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-sr-accent">
              {program.totalWeeks}{t("-Week Progression Roadmap") + " "}
            </span>
            <div className="text-xs text-sr-muted mt-0.5">
              {t("Week") + " "} {program.currentWeek}: {weekSummary.completed}/{weekSummary.scheduled} {" " + t("completed (")}{weekSummary.completionPct}%)
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleTogglePause}
              className="px-2.5 py-1 rounded-xl bg-sr-canvas border border-sr-line text-[11px] text-sr-muted hover:text-white flex items-center gap-1"
            >
              <PauseCircle size={12} />
              <span>{program.programStatus === "paused" ? t("Resume Plan") : t("Pause")}</span>
            </button>
            <button
              type="button"
              onClick={handleRestartCurrentWeek}
              className="px-2.5 py-1 rounded-xl bg-sr-canvas border border-sr-line text-[11px] text-sr-muted hover:text-white flex items-center gap-1"
            >
              <RotateCcw size={12} />
              <span>{t("Restart Week")}</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {program.weeks.map((wk) => {
            const isSelected = selectedWeekNum === wk.weekNumber;
            const isDone = wk.status === "completed";
            const isCur = wk.status === "current";
            return (
              <button
                key={wk.weekNumber}
                type="button"
                onClick={() => setSelectedWeekNum(wk.weekNumber)}
                className={`px-3 py-2 rounded-2xl shrink-0 border text-xs font-mono flex items-center gap-1.5 transition-all ${
                  isSelected
                    ? "bg-sr-brand text-white border-sr-accent font-bold"
                    : isDone
                    ? "bg-[#28DA8B]/15 text-[var(--ok)] border-[#28DA8B]/40"
                    : isCur
                    ? "bg-sr-panel text-sr-ink border-sr-accent/50"
                    : "bg-sr-canvas/70 text-sr-muted/70 border-sr-line/40"
                }`}
              >
                {wk.status === "locked" ? <Lock size={11} /> : isDone ? <CheckCircle2 size={11} /> : <Unlock size={11} />}
                <span>W{wk.weekNumber}</span>
              </button>
            );
          })}
        </div>

        {/* WEEK COMPLETION BANNER -> UNLOCK WEEK N+1 */}
        {weekSummary.eligibleForNextWeek && program.programStatus === "active" && (
          <div className="p-4 rounded-2xl bg-[#28DA8B]/15 border border-[#28DA8B]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-[var(--ok)]">
                {t("Week") + " "} {program.currentWeek} {" " + t("Complete! (")}{weekSummary.completed}/{weekSummary.scheduled} {" " + t("workouts)") + " "}
              </div>
              <p className="text-[11px] text-sr-ink mt-0.5">
                {program.currentWeek >= program.totalWeeks
                  ? t("You are ready to finalize your training block summary.")
                  : t("Next phase ready: Week {0} progressive overload block.", program.currentWeek + 1)}
              </p>
            </div>
            <button
              type="button"
              onClick={handleUnlockNextWeek}
              className="px-4 py-2.5 rounded-xl bg-[#28DA8B] text-sr-canvas text-xs font-bold shrink-0"
            >
              {program.currentWeek >= program.totalWeeks
                ? t("Complete Final Program")
                : t("Unlock Week {0}", program.currentWeek + 1)}
            </button>
          </div>
        )}

        {/* 4-WEEK MONTHLY REVIEW TRIGGER */}
        {program.currentWeek % 4 === 0 && !viewedWeekObj.monthlyReview && (
          <div className="p-3.5 rounded-2xl bg-sr-brand/15 border border-sr-brand/40 flex items-center justify-between gap-3 text-xs">
            <span className="text-sr-ink">
              <strong>{t("Week") + " "} {program.currentWeek} {" " + t("Monthly Check-In:")}</strong> {" " + t("Record difficulty & recovery before your next mesocycle.") + " "}
            </span>
            <button
              type="button"
              onClick={() => setShowMonthlyReview(true)}
              className="px-3 py-1.5 rounded-xl bg-sr-brand text-white font-bold shrink-0"
            >
              {t("Open Check-In")}
            </button>
          </div>
        )}
      </div>

      {/* FINAL PROGRAM COMPLETION SUMMARY */}
      {program.programStatus === "completed" && (
        <div className="ios-glass-card rounded-3xl p-6 border border-[#28DA8B]/50 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#28DA8B]/20 text-[var(--ok)] flex items-center justify-center">
              <Award size={24} />
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase text-[var(--ok)]">{t("Program Complete")}</span>
              <h2 className="text-xl font-bold text-sr-ink">{program.totalWeeks}{t("-Week Block Accomplished")}</h2>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-2xl bg-sr-canvas border border-sr-line">
              <div className="text-sr-muted">{t("Completed Workouts")}</div>
              <div className="text-lg font-bold text-sr-accent mt-0.5">{program.logs.length}</div>
            </div>
            <div className="p-3 rounded-2xl bg-sr-canvas border border-sr-line">
              <div className="text-sr-muted">{t("Split")}</div>
              <div className="text-sm font-bold text-sr-ink mt-1 capitalize">{plan.split.replace(/_/g, " ")}</div>
            </div>
            <div className="p-3 rounded-2xl bg-sr-canvas border border-sr-line">
              <div className="text-sr-muted">{t("History Status")}</div>
              <div className="text-sm font-bold text-[var(--ok)] mt-1">{t("Permanently Preserved")}</div>
            </div>
          </div>
          <div className="pt-2 flex flex-wrap gap-2">
            <Link
              href="/app/profile"
              className="px-4 py-2.5 rounded-xl bg-sr-brand text-white text-xs font-bold"
            >
              {t("Update Preferences for Next Phase &rarr;")}
            </Link>
            <Link
              href="/app/progress"
              className="px-4 py-2.5 rounded-xl bg-sr-panel border border-sr-line text-xs font-semibold text-sr-ink"
            >
              {t("Review Full Analytics")}
            </Link>
          </div>
        </div>
      )}

      {/* LOCKED FUTURE WEEK VIEW */}
      {isViewedWeekLocked ? (
        <div className="ios-glass-card rounded-3xl p-8 border border-sr-line text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-sr-panel border border-sr-line flex items-center justify-center text-sr-muted mx-auto">
            <Lock size={24} />
          </div>
          <h3 className="text-lg font-bold text-sr-ink">
            {t("Week") + " "} {selectedWeekNum} {" " + t("is Locked") + " "}
          </h3>
          <p className="text-xs text-sr-muted max-w-md mx-auto leading-relaxed">
            {t("Overview:") + " "} {plan.split.replace(/_/g, " ")} {" " + t("focus (")}{plan.daysPerWeek} {" " + t("sessions/week). Complete all scheduled sessions in Week") + " "} {program.currentWeek} {" " + t("to unlock Week") + " "} {selectedWeekNum} {" " + t("prescription details safely.") + " "}
          </p>
          <button
            type="button"
            onClick={() => setSelectedWeekNum(program.currentWeek)}
            className="px-5 py-2.5 rounded-xl bg-sr-brand text-white text-xs font-bold"
          >
            {t("Jump to Current Week (Week") + " "} {program.currentWeek})
          </button>
        </div>
      ) : (
        <>
          {/* 7-DAY CALENDAR SLIDER */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-mono uppercase tracking-widest text-sr-muted">
                {t("Week") + " "} {selectedWeekNum} {" " + t("Schedule (Day 1 –") + " "} {sessions.length})
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => scrollSlider("left")}
                  className="w-6 h-6 rounded-lg bg-sr-panel border border-sr-line/50 flex items-center justify-center text-sr-muted hover:text-sr-accent"
                  aria-label={t("Scroll left")}
                >
                  <ChevronLeft size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => scrollSlider("right")}
                  className="w-6 h-6 rounded-lg bg-sr-panel border border-sr-line/50 flex items-center justify-center text-sr-muted hover:text-sr-accent"
                  aria-label={t("Scroll right")}
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>

            <div className="relative">
              <div
                ref={daySliderRef}
                className="flex items-center gap-2.5 overflow-x-auto no-scrollbar scroll-smooth snap-x snap-mandatory px-1 py-1 -mx-1"
              >
                {sessions.map((session, idx) => {
                  const isSelected = selectedDayIdx === idx;
                  const st = program.sessionStates[`${selectedWeekNum}:${session.id}`];
                  const isDone = st?.status === "completed";
                  const isSkipped = st?.status === "skipped";
                  return (
                    <button
                      key={session.id}
                      type="button"
                      onClick={() => setSelectedDayIdx(idx)}
                      className={`w-[78px] sm:w-[90px] shrink-0 snap-start py-3 px-2 rounded-2xl flex flex-col items-center justify-between transition-all select-none ${
                        isSelected
                          ? "bg-sr-accent/10 border-2 border-sr-accent text-sr-ink"
                          : "bg-sr-panel border border-sr-line/50 hover:border-sr-accent/40 text-sr-ink"
                      }`}
                    >
                      <span className={`text-[10px] uppercase font-mono tracking-wider ${isSelected ? "text-sr-accent font-bold" : "text-sr-muted"}`}>
                        {session.dayName.slice(0, 3)}
                      </span>
                      <span className="text-base font-extrabold num-mono mt-0.5 text-sr-ink">
                        {t("Day") + " "} {session.dayNumber}
                      </span>
                      <span
                        className={`text-[9px] mt-2 px-2 py-0.5 rounded-full font-mono font-bold ${
                          session.isRestDay
                            ? "bg-sr-canvas text-sr-muted border border-sr-line/40"
                            : isDone
                            ? "bg-[#28DA8B]/20 text-[var(--ok)] border border-[#28DA8B]/40"
                            : isSkipped
                            ? "bg-[#FFB020]/20 text-amber-700 dark:text-amber-300"
                            : isSelected
                            ? "bg-sr-brand text-white"
                            : "bg-sr-accent/15 text-sr-accent"
                        }`}
                      >
                        {session.isRestDay ? t("Rest") : isDone ? t("Done") : isSkipped ? t("Skipped") : t("Lift")}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ACTIVE SESSION CARD DETAIL */}
          <div className="ios-glass-card rounded-3xl p-4 sm:p-6 border border-sr-line shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3.5 pb-4 border-b border-sr-line/50">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-mono uppercase text-sr-accent font-bold">
                    {t("Week") + " "} {selectedWeekNum} · {activeSession.dayName}
                  </span>
                  <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-sr-panel text-sr-ink border border-sr-line capitalize">
                    {t("Status:") + " "} {(activeSessionState?.status || (activeSession.isRestDay ? "recovery" : "not_started")).replace(/_/g, " ")}
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-sr-ink mt-1 tracking-tight">
                  {t(activeSession.title)}
                </h2>
                {!activeSession.isRestDay && (
                  <div className="flex items-center gap-2 text-xs text-sr-muted mt-1 font-mono">
                    <span>⏱ {activeSession.estimatedDuration || 45} {" " + t("min")}</span>
                    <span>·</span>
                    <span>{activeSession.exercises.length} {" " + t("Exercises")}</span>
                  </div>
                )}
              </div>

              {!activeSession.isRestDay && (
                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  <Link
                    href={`/app/workout/${activeSession.id}`}
                    className="flex-1 sm:flex-none h-11 px-5 rounded-2xl bg-sr-brand text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(255,48,56,0.3)]"
                  >
                    <Play size={15} fill="currentColor" />
                    <span>
                      {activeSessionState?.status === "in_progress"
                        ? t("Resume Session")
                        : activeSessionState?.status === "completed"
                        ? t("Review Session")
                        : t("Start Session")}
                    </span>
                  </Link>
                  {activeSessionState?.status !== "completed" && (
                    <>
                      <button
                        type="button"
                        onClick={handleRescheduleNext}
                        className="h-11 px-3 rounded-2xl bg-sr-panel border border-sr-line text-xs text-sr-muted hover:text-white"
                      >
                        {t("Reschedule")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSkipModalSession(activeSession)}
                        className="h-11 px-3 rounded-2xl bg-sr-panel border border-sr-line text-xs text-amber-700 dark:text-amber-300 flex items-center gap-1"
                      >
                        <SkipForward size={13} />
                        <span>{t("Skip")}</span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            {activeSession.isRestDay ? (
              <div className="py-10 text-center">
                <div className="w-14 h-14 rounded-2xl bg-sr-panel border border-sr-line flex items-center justify-center text-sr-accent mx-auto mb-3">
                  <Calendar size={24} />
                </div>
                <h3 className="text-base font-bold text-sr-ink">{t("Scheduled Recovery Day")}</h3>
                <p className="text-xs text-sr-muted mt-1.5 max-w-sm mx-auto leading-relaxed">
                  {t("Recovery days never count against your weekly completion target. Focus on sleep, hydration, and light walking.")}
                </p>
              </div>
            ) : (
              <div className="space-y-3 pt-1">
                {activeSession.exercises.map((item, idx) => {
                  const thumbnail = item.image || item.startImage || item.mainImage;
                  const previousSets = previousSetsFor(item.exerciseId, item.equipmentNeeded);
                  const recentSet = previousSets.at(-1);
                  const bracket = item.reps.match(/^(\d+)\s*[-–]\s*(\d+)$/);
                  const commonWeight = recentSet?.weightKg ?? 0;
                  const suggestedLoad = bracket && commonWeight > 0 && previousSets.length === item.sets &&
                    previousSets.every((set) => set.weightKg === commonWeight) &&
                    activeSessionState?.status !== "completed"
                    ? evaluateDoubleProgression(commonWeight, [Number(bracket[1]), Number(bracket[2])], previousSets.map((set) => Number(set.reps)))
                    : null;
                  return (
                  <div
                    key={`${item.exerciseId}_${idx}`}
                    className="p-3.5 sm:p-4 rounded-2xl bg-sr-panel border border-sr-line/70 hover:border-sr-accent/70 transition-all group flex flex-col gap-3"
                  >
                    <div className="flex items-start gap-3">
                      <div className="relative shrink-0">
                        <div className="w-14 h-14 rounded-2xl bg-[#D8F1FD] border border-sr-line/40 overflow-hidden flex items-center justify-center">
                          {thumbnail ? (
                            <img src={thumbnail} alt="" className="h-full w-full object-contain" loading="lazy" />
                          ) : (
                            <Dumbbell size={23} className="text-[#3c5661]" aria-hidden="true" />
                          )}
                        </div>
                        <span className="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-sr-canvas border border-sr-accent text-[10px] font-mono font-bold text-sr-accent flex items-center justify-center">
                          {idx + 1}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm sm:text-base font-bold text-sr-ink group-hover:text-sr-accent">
                            {translateExercise(item.exerciseName)}
                          </h3>
                          <button type="button" onClick={() => handleOpenDetail(item.exerciseId)} aria-label={t("View form for {0}", translateExercise(item.exerciseName))} className="inline-flex min-h-11 shrink-0 items-center gap-1 text-xs font-bold text-sr-accent hover:underline">
                            {t("Form") + " "} <ChevronRight size={14} aria-hidden="true" />
                          </button>
                        </div>
                        <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-sr-raised text-sr-accent border border-sr-line/40 capitalize">
                            {t(item.primaryMuscle.charAt(0).toUpperCase() + item.primaryMuscle.slice(1))}
                          </span>
                          {item.loadPercent && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-mono text-sr-accent bg-sr-accent/10 border border-sr-accent/30">
                              {item.loadPercent}
                            </span>
                          )}
                          {item.technique && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] text-sr-muted bg-sr-canvas border border-sr-line/30">
                              {item.technique}
                            </span>
                          )}
                          {item.safetyNote && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#FFB020]/15 text-amber-700 dark:text-amber-300 border border-[#FFB020]/30">
                              <ShieldAlert size={10} /> {" " + t("Safe Form") + " "}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-sr-raised border border-sr-line/50">
                      <div className="flex items-center gap-1.5 text-xs font-mono text-sr-accent">
                        <span className="text-[10px] uppercase text-sr-muted">{t("TARGET:")}</span>
                        <span className="font-bold">{item.sets} {" " + t("sets ×") + " "} {item.reps}</span>
                      </div>
                      <div className="flex items-center gap-1 text-[11px] font-mono text-sr-muted">
                        <Clock size={12} className="text-sr-accent" />
                        <span>{item.restSeconds}{t("s rest")}</span>
                      </div>
                    </div>
                    {recentSet && (
                      <p className="text-xs text-sr-muted">
                        {t("Last logged set ·") + " "} {recentSet.reps} {" " + t("reps")}{(recentSet.weightKg ?? 0) > 0 ? t("at {0} kg", recentSet.weightKg) : ""}
                      </p>
                    )}
                    {suggestedLoad?.shouldIncrease && (
                      <p className="text-xs text-sr-accent">
                        {t("Suggested next load:") + " "} {suggestedLoad.nextWeight} {" " + t("kg. Last time, every set hit the top of the rep range at the same weight.") + " "}
                      </p>
                    )}
                  </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      {/* SHAREABLE CARD */}
      <div className="ios-glass-card rounded-3xl p-6 border border-sr-line text-center space-y-4">
        <ShareablePlanCard plan={plan} />
      </div>

      {/* SKIP REASON MODAL */}
      {skipModalSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-sr-panel border border-sr-line rounded-3xl p-6 space-y-4">
            <h3 className="text-base font-bold text-sr-ink">{t("Mark Session Skipped")}</h3>
            <p className="text-xs text-sr-muted">
              {t("Select a documented reason for skipping") + " "} <strong>{t(skipModalSession.title)}</strong>:
            </p>
            <select
              value={skipReason}
              onChange={(e) => setSkipReason(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-sr-canvas border border-sr-line text-xs text-sr-ink"
            >
              <option value="Schedule conflict">{t("Schedule conflict")}</option>
              <option value="Travel / no equipment">{t("Travel / no equipment")}</option>
              <option value="Excessive fatigue / recovery needed">{t("Excessive fatigue / recovery needed")}</option>
              <option value="Illness or soreness">{t("Illness or soreness")}</option>
            </select>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSkipModalSession(null)}
                className="flex-1 py-2 rounded-xl bg-sr-canvas border border-sr-line text-xs text-sr-muted"
              >
                {t("Cancel")}
              </button>
              <button
                type="button"
                onClick={handleSkipSession}
                className="flex-1 py-2 rounded-xl bg-[#FFB020] text-sr-canvas text-xs font-bold"
              >
                {t("Confirm Skip")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MONTHLY REVIEW MODAL */}
      {showMonthlyReview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <form onSubmit={handleSubmitMonthlyReview} className="w-full max-w-md bg-sr-panel border border-sr-line rounded-3xl p-6 space-y-4 text-xs">
            <h3 className="text-base font-bold text-sr-ink">{t("Week") + " "} {program.currentWeek} {" " + t("Monthly Check-In")}</h3>
            <div>
              <label className="block text-sr-muted mb-1">{t("Training Difficulty (1–10):") + " "} {difficultyRating}</label>
              <input type="range" min={1} max={10} value={difficultyRating} onChange={(e) => setDifficultyRating(Number(e.target.value))} className="w-full accent-sr-accent" />
            </div>
            <div>
              <label className="block text-sr-muted mb-1">{t("Recovery & Sleep Quality (1–10):") + " "} {recoveryRating}</label>
              <input type="range" min={1} max={10} value={recoveryRating} onChange={(e) => setRecoveryRating(Number(e.target.value))} className="w-full accent-sr-accent" />
            </div>
            <div>
              <label className="block text-sr-muted mb-1">{t("Optional Plan Modification Request")}</label>
              <textarea
                rows={3}
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder={t("Describe any exercise swaps or progression feedback...")}
                className="w-full p-2.5 rounded-xl bg-sr-canvas border border-sr-line text-sr-ink"
              />
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setShowMonthlyReview(false)} className="flex-1 py-2.5 rounded-xl bg-sr-canvas border border-sr-line text-sr-muted">
                {t("Cancel")}
              </button>
              <button type="submit" className="flex-1 py-2.5 rounded-xl bg-sr-brand text-white font-bold">
                {t("Save Check-In")}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ADJUST SHEET */}
      {showAdjustSheet && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-sr-panel border border-sr-line rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-bold text-sr-ink">{t("Adjust Today's Workout")}</h3>
              <button type="button" onClick={() => setShowAdjustSheet(false)} className="text-sr-muted">
                <X size={18} />
              </button>
            </div>
            <div className="space-y-3">
              <button type="button" onClick={() => handleApplyAdjustment("short_time")} className="w-full p-4 rounded-2xl bg-sr-raised border border-sr-line hover:border-sr-accent text-left flex items-center gap-3.5">
                <Zap size={20} className="text-sr-accent" />
                <div>
                  <div className="text-sm font-semibold text-sr-ink">{t("\"I only have 20 minutes\"")}</div>
                  <div className="text-xs text-sr-muted">{t("Condenses session to 3 core movements with 45s rest.")}</div>
                </div>
              </button>
              <button type="button" onClick={() => handleApplyAdjustment("low_energy")} className="w-full p-4 rounded-2xl bg-sr-raised border border-sr-line hover:border-sr-accent text-left flex items-center gap-3.5">
                <BatteryMedium size={20} className="text-amber-700 dark:text-amber-300" />
                <div>
                  <div className="text-sm font-semibold text-sr-ink">{t("\"I'm tired / low energy\"")}</div>
                  <div className="text-xs text-sr-muted">{t("Deload protocol: reduces sets to 2 and extends rest intervals.")}</div>
                </div>
              </button>
              <button type="button" onClick={() => handleApplyAdjustment("machine_only")} className="w-full p-4 rounded-2xl bg-sr-raised border border-sr-line hover:border-sr-accent text-left flex items-center gap-3.5">
                <Dumbbell size={20} className="text-[var(--ok)]" />
                <div>
                  <div className="text-sm font-semibold text-sr-ink">{t("\"Racks are busy / Machines Only\"")}</div>
                  <div className="text-xs text-sr-muted">{t("Switches movements to guided gym machines and cables.")}</div>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REPDB EXERCISE MODAL */}
      {selectedExerciseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="relative w-full max-w-xl max-h-[88vh] bg-sr-panel border border-sr-line rounded-3xl shadow-2xl flex flex-col overflow-hidden text-sr-ink">
            <div className="p-5 border-b border-sr-line flex items-center justify-between">
              <div>
                <span className="text-[10px] font-mono uppercase text-sr-accent">{selectedExerciseModal.category || t("Strength")}</span>
                <h3 className="text-lg font-bold text-sr-ink mt-0.5">{translateExercise(selectedExerciseModal.name)}</h3>
              </div>
              <button type="button" onClick={() => setSelectedExerciseModal(null)} className="w-8 h-8 rounded-full bg-sr-canvas border border-sr-line flex items-center justify-center text-sr-muted">
                <X size={16} />
              </button>
            </div>
            <div className="overflow-y-auto p-5 space-y-4">
              {selectedExerciseModal.startImage && selectedExerciseModal.peakImage && (
                <div className="flex items-center justify-center gap-2">
                  <button type="button" onClick={() => setModalImageTab("start")} className={`px-3 py-1 rounded-full text-xs font-semibold ${modalImageTab === "start" ? "bg-sr-brand text-white" : "bg-sr-canvas text-sr-muted"}`}>{t("1. Start Position")}</button>
                  <button type="button" onClick={() => setModalImageTab("peak")} className={`px-3 py-1 rounded-full text-xs font-semibold ${modalImageTab === "peak" ? "bg-sr-brand text-white" : "bg-sr-canvas text-sr-muted"}`}>{t("2. Peak Contraction")}</button>
                </div>
              )}
              <div className="aspect-square max-w-[300px] mx-auto w-full bg-[#D8F1FD] rounded-2xl border border-sr-line flex items-center justify-center overflow-hidden">
                {modalImageTab === "start" && selectedExerciseModal.startImage && <img src={selectedExerciseModal.startImage} alt={t("Start")} className="w-full h-full object-contain" />}
                {modalImageTab === "peak" && selectedExerciseModal.peakImage && <img src={selectedExerciseModal.peakImage} alt={t("Peak")} className="w-full h-full object-contain" />}
                {modalImageTab === "main" && selectedExerciseModal.mainImage && <img src={selectedExerciseModal.mainImage} alt={translateExercise(selectedExerciseModal.name)} className="w-full h-full object-contain" />}
              </div>
              {selectedExerciseModal.instructions?.length ? (
                <ol className="space-y-1.5 text-xs text-sr-ink">
                  {selectedExerciseModal.instructions.map((s, i) => (
                    <li key={i}>{i + 1}. {translateExercise(s)}</li>
                  ))}
                </ol>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
