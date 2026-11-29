"use client";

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
import { supabase } from "@/lib/supabase/client";

export default function PlanPage() {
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
      <div className="flex-1 flex items-center justify-center p-6 text-sm text-[#A8C5CA]">
        Loading multi-week workout blueprint...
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

    const labels = {
      short_time: "Adjusted for 20-min express duration (2 sets, short rest).",
      low_energy: "Adjusted for low energy / deload (reduced volume & extra rest).",
      bodyweight_only: "Adjusted for bodyweight only (substituted all weights)."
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
    <div className="flex-1 max-w-4xl w-full mx-auto px-3.5 sm:px-6 py-3 space-y-5 pb-32 sm:pb-16">
      <IosNavBar
        title="Training Plan"
        subtitle={`${plan.split.replace(/_/g, " ").toUpperCase()} · Week ${program.currentWeek} of ${program.totalWeeks} · ${plan.daysPerWeek} Days/Wk`}
        action={
          <button
            type="button"
            onClick={() => setShowAdjustSheet(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#102831] border border-[#28525B] text-xs font-semibold text-[#28DACC] hover:border-[#28DACC]/50 active:scale-95 transition-all shadow-sm"
          >
            <SlidersHorizontal size={13} />
            <span>Adjust Day</span>
          </button>
        }
      />

      {adjustmentNotice && (
        <div className="p-3.5 rounded-2xl bg-[#28DACC]/15 border border-[#28DACC]/40 flex items-center justify-between text-xs text-[#28DACC]">
          <span>{adjustmentNotice}</span>
          <button type="button" onClick={() => setAdjustmentNotice(null)} className="text-[#A8C5CA] hover:text-[#F4F9FA]">
            <X size={15} />
          </button>
        </div>
      )}

      {/* MULTI-WEEK PROGRESSION STRIP */}
      <div className="ios-glass-card rounded-3xl p-4 border border-[#28525B] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider text-[#28DACC]">
              {program.totalWeeks}-Week Progression Roadmap
            </span>
            <div className="text-xs text-[#A8C5CA] mt-0.5">
              Week {program.currentWeek}: {weekSummary.completed}/{weekSummary.scheduled} completed ({weekSummary.completionPct}%)
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleTogglePause}
              className="px-2.5 py-1 rounded-xl bg-[#07151D] border border-[#28525B] text-[11px] text-[#A8C5CA] hover:text-white flex items-center gap-1"
            >
              <PauseCircle size={12} />
              <span>{program.programStatus === "paused" ? "Resume Plan" : "Pause"}</span>
            </button>
            <button
              type="button"
              onClick={handleRestartCurrentWeek}
              className="px-2.5 py-1 rounded-xl bg-[#07151D] border border-[#28525B] text-[11px] text-[#A8C5CA] hover:text-white flex items-center gap-1"
            >
              <RotateCcw size={12} />
              <span>Restart Week</span>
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
                    ? "bg-[#28DACC] text-[#07151D] border-[#28DACC] font-bold"
                    : isDone
                    ? "bg-[#28DA8B]/15 text-[#28DA8B] border-[#28DA8B]/40"
                    : isCur
                    ? "bg-[#102831] text-[#F4F9FA] border-[#28DACC]/50"
                    : "bg-[#07151D]/70 text-[#A8C5CA]/70 border-[#28525B]/40"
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
              <div className="text-xs font-bold text-[#28DA8B]">
                Week {program.currentWeek} Complete! ({weekSummary.completed}/{weekSummary.scheduled} workouts)
              </div>
              <p className="text-[11px] text-[#F4F9FA] mt-0.5">
                {program.currentWeek >= program.totalWeeks
                  ? "You are ready to finalize your training block summary."
                  : `Next phase ready: Week ${program.currentWeek + 1} progressive overload block.`}
              </p>
            </div>
            <button
              type="button"
              onClick={handleUnlockNextWeek}
              className="px-4 py-2.5 rounded-xl bg-[#28DA8B] text-[#07151D] text-xs font-bold shrink-0"
            >
              {program.currentWeek >= program.totalWeeks
                ? "Complete Final Program"
                : `Unlock Week ${program.currentWeek + 1}`}
            </button>
          </div>
        )}

        {/* 4-WEEK MONTHLY REVIEW TRIGGER */}
        {program.currentWeek % 4 === 0 && !viewedWeekObj.monthlyReview && (
          <div className="p-3.5 rounded-2xl bg-[#673DE6]/15 border border-[#673DE6]/40 flex items-center justify-between gap-3 text-xs">
            <span className="text-[#F4F9FA]">
              <strong>Week {program.currentWeek} Monthly Check-In:</strong> Record difficulty &amp; recovery before your next mesocycle.
            </span>
            <button
              type="button"
              onClick={() => setShowMonthlyReview(true)}
              className="px-3 py-1.5 rounded-xl bg-[#673DE6] text-white font-bold shrink-0"
            >
              Open Check-In
            </button>
          </div>
        )}
      </div>

      {/* FINAL PROGRAM COMPLETION SUMMARY */}
      {program.programStatus === "completed" && (
        <div className="ios-glass-card rounded-3xl p-6 border border-[#28DA8B]/50 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#28DA8B]/20 text-[#28DA8B] flex items-center justify-center">
              <Award size={24} />
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase text-[#28DA8B]">Program Complete</span>
              <h2 className="text-xl font-bold text-[#F4F9FA]">{program.totalWeeks}-Week Block Accomplished</h2>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3 text-xs">
            <div className="p-3 rounded-2xl bg-[#07151D] border border-[#28525B]">
              <div className="text-[#A8C5CA]">Completed Workouts</div>
              <div className="text-lg font-bold text-[#28DACC] mt-0.5">{program.logs.length}</div>
            </div>
            <div className="p-3 rounded-2xl bg-[#07151D] border border-[#28525B]">
              <div className="text-[#A8C5CA]">Split</div>
              <div className="text-sm font-bold text-[#F4F9FA] mt-1 capitalize">{plan.split.replace(/_/g, " ")}</div>
            </div>
            <div className="p-3 rounded-2xl bg-[#07151D] border border-[#28525B]">
              <div className="text-[#A8C5CA]">History Status</div>
              <div className="text-sm font-bold text-[#28DA8B] mt-1">Permanently Preserved</div>
            </div>
          </div>
          <div className="pt-2 flex flex-wrap gap-2">
            <Link
              href="/app/profile"
              className="px-4 py-2.5 rounded-xl bg-[#28DACC] text-[#07151D] text-xs font-bold"
            >
              Update Preferences for Next Phase &rarr;
            </Link>
            <Link
              href="/app/progress"
              className="px-4 py-2.5 rounded-xl bg-[#102831] border border-[#28525B] text-xs font-semibold text-[#F4F9FA]"
            >
              Review Full Analytics
            </Link>
          </div>
        </div>
      )}

      {/* LOCKED FUTURE WEEK VIEW */}
      {isViewedWeekLocked ? (
        <div className="ios-glass-card rounded-3xl p-8 border border-[#28525B] text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-[#102831] border border-[#28525B] flex items-center justify-center text-[#A8C5CA] mx-auto">
            <Lock size={24} />
          </div>
          <h3 className="text-lg font-bold text-[#F4F9FA]">
            Week {selectedWeekNum} is Locked
          </h3>
          <p className="text-xs text-[#A8C5CA] max-w-md mx-auto leading-relaxed">
            Overview: {plan.split.replace(/_/g, " ")} focus ({plan.daysPerWeek} sessions/week). Complete all scheduled sessions in Week {program.currentWeek} to unlock Week {selectedWeekNum} prescription details safely.
          </p>
          <button
            type="button"
            onClick={() => setSelectedWeekNum(program.currentWeek)}
            className="px-5 py-2.5 rounded-xl bg-[#28DACC] text-[#07151D] text-xs font-bold"
          >
            Jump to Current Week (Week {program.currentWeek})
          </button>
        </div>
      ) : (
        <>
          {/* 7-DAY CALENDAR SLIDER */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-mono uppercase tracking-widest text-[#A8C5CA]">
                Week {selectedWeekNum} Schedule (Day 1 – {sessions.length})
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => scrollSlider("left")}
                  className="w-6 h-6 rounded-lg bg-[#102831] border border-[#28525B]/50 flex items-center justify-center text-[#A8C5CA] hover:text-[#28DACC]"
                  aria-label="Scroll left"
                >
                  <ChevronLeft size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => scrollSlider("right")}
                  className="w-6 h-6 rounded-lg bg-[#102831] border border-[#28525B]/50 flex items-center justify-center text-[#A8C5CA] hover:text-[#28DACC]"
                  aria-label="Scroll right"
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
                          ? "bg-gradient-to-b from-[#163842] to-[#102831] border-2 border-[#28DACC] shadow-[0_0_18px_rgba(40,218,204,0.35)] scale-[1.03] text-[#28DACC]"
                          : "bg-[#0B1E24]/80 border border-[#28525B]/50 hover:border-[#28DACC]/40 text-[#F4F9FA]"
                      }`}
                    >
                      <span className={`text-[10px] uppercase font-mono tracking-wider ${isSelected ? "text-[#28DACC] font-bold" : "text-[#A8C5CA]"}`}>
                        {session.dayName.slice(0, 3)}
                      </span>
                      <span className="text-base font-extrabold num-mono mt-0.5 text-[#F4F9FA]">
                        Day {session.dayNumber}
                      </span>
                      <span
                        className={`text-[9px] mt-2 px-2 py-0.5 rounded-full font-mono font-bold ${
                          session.isRestDay
                            ? "bg-[#07151D] text-[#A8C5CA] border border-[#28525B]/40"
                            : isDone
                            ? "bg-[#28DA8B]/20 text-[#28DA8B] border border-[#28DA8B]/40"
                            : isSkipped
                            ? "bg-[#FFB020]/20 text-[#FFB020]"
                            : isSelected
                            ? "bg-[#28DACC] text-[#07151D]"
                            : "bg-[#28DACC]/15 text-[#28DACC]"
                        }`}
                      >
                        {session.isRestDay ? "Rest" : isDone ? "Done" : isSkipped ? "Skipped" : "Lift"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ACTIVE SESSION CARD DETAIL */}
          <div className="ios-glass-card rounded-3xl p-4 sm:p-6 border border-[#28525B] shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3.5 pb-4 border-b border-[#28525B]/50">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-mono uppercase text-[#28DACC] font-bold">
                    Week {selectedWeekNum} · {activeSession.dayName}
                  </span>
                  <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#102831] text-[#F4F9FA] border border-[#28525B] capitalize">
                    Status: {(activeSessionState?.status || (activeSession.isRestDay ? "recovery" : "not_started")).replace(/_/g, " ")}
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-[#F4F9FA] mt-1 tracking-tight">
                  {activeSession.title}
                </h2>
                {!activeSession.isRestDay && (
                  <div className="flex items-center gap-2 text-xs text-[#A8C5CA] mt-1 font-mono">
                    <span>⏱ {activeSession.estimatedDuration || 45} min</span>
                    <span>·</span>
                    <span>{activeSession.exercises.length} Exercises</span>
                  </div>
                )}
              </div>

              {!activeSession.isRestDay && (
                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  <Link
                    href={`/app/workout/${activeSession.id}`}
                    className="flex-1 sm:flex-none h-11 px-5 rounded-2xl bg-[#28DACC] text-[#07151D] text-xs font-extrabold flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(40,218,204,0.3)]"
                  >
                    <Play size={15} fill="currentColor" />
                    <span>
                      {activeSessionState?.status === "in_progress"
                        ? "Resume Session"
                        : activeSessionState?.status === "completed"
                        ? "Review Session"
                        : "Start Session"}
                    </span>
                  </Link>
                  {activeSessionState?.status !== "completed" && (
                    <>
                      <button
                        type="button"
                        onClick={handleRescheduleNext}
                        className="h-11 px-3 rounded-2xl bg-[#102831] border border-[#28525B] text-xs text-[#A8C5CA] hover:text-white"
                      >
                        Reschedule
                      </button>
                      <button
                        type="button"
                        onClick={() => setSkipModalSession(activeSession)}
                        className="h-11 px-3 rounded-2xl bg-[#102831] border border-[#28525B] text-xs text-[#FFB020] flex items-center gap-1"
                      >
                        <SkipForward size={13} />
                        <span>Skip</span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            {activeSession.isRestDay ? (
              <div className="py-10 text-center">
                <div className="w-14 h-14 rounded-2xl bg-[#102831] border border-[#28525B] flex items-center justify-center text-[#28DACC] mx-auto mb-3">
                  <Calendar size={24} />
                </div>
                <h3 className="text-base font-bold text-[#F4F9FA]">Scheduled Recovery Day</h3>
                <p className="text-xs text-[#A8C5CA] mt-1.5 max-w-sm mx-auto leading-relaxed">
                  Recovery days never count against your weekly completion target. Focus on sleep, hydration, and light walking.
                </p>
              </div>
            ) : (
              <div className="space-y-3 pt-1">
                {activeSession.exercises.map((item, idx) => (
                  <div
                    key={`${item.exerciseId}_${idx}`}
                    onClick={() => handleOpenDetail(item.exerciseId)}
                    className="p-3.5 sm:p-4 rounded-2xl bg-[#102831] border border-[#28525B]/70 hover:border-[#28DACC]/70 transition-all cursor-pointer group flex flex-col gap-3"
                  >
                    <div className="flex items-start gap-3">
                      <div className="relative shrink-0">
                        <div className="w-14 h-14 rounded-2xl bg-[#D8F1FD] border border-[#28525B]/40 overflow-hidden flex items-center justify-center">
                          <img
                            src={item.image || "/images/flat/push-up-start.webp"}
                            alt={item.exerciseName}
                            className="w-full h-full object-cover"
                            loading="lazy"
                          />
                        </div>
                        <span className="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-[#07151D] border border-[#28DACC] text-[10px] font-mono font-bold text-[#28DACC] flex items-center justify-center">
                          {idx + 1}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm sm:text-base font-bold text-[#F4F9FA] group-hover:text-[#28DACC]">
                            {item.exerciseName}
                          </h3>
                          <ChevronRight size={18} className="text-[#A8C5CA]/60 shrink-0 mt-0.5" />
                        </div>
                        <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-[#142D35] text-[#28DACC] border border-[#28525B]/40 capitalize">
                            {item.primaryMuscle}
                          </span>
                          <span className="px-2 py-0.5 rounded-md text-[10px] text-[#A8C5CA] bg-[#07151D] border border-[#28525B]/30 capitalize">
                            {item.equipmentNeeded.replace(/_/g, " ")}
                          </span>
                          {item.safetyNote && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#FFB020]/15 text-[#FFB020] border border-[#FFB020]/30">
                              <ShieldAlert size={10} /> Safe Form
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#0B1E24]/90 border border-[#28525B]/50">
                      <div className="flex items-center gap-1.5 text-xs font-mono text-[#28DACC]">
                        <span className="text-[10px] uppercase text-[#A8C5CA]">TARGET:</span>
                        <span className="font-bold">{item.sets} sets × {item.reps}</span>
                      </div>
                      <div className="flex items-center gap-1 text-[11px] font-mono text-[#A8C5CA]">
                        <Clock size={12} className="text-[#28DACC]" />
                        <span>{item.restSeconds}s rest</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* SHAREABLE CARD */}
      <div className="ios-glass-card rounded-3xl p-6 border border-[#28525B] text-center space-y-4">
        <ShareablePlanCard plan={plan} />
      </div>

      {/* SKIP REASON MODAL */}
      {skipModalSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-[#102831] border border-[#28525B] rounded-3xl p-6 space-y-4">
            <h3 className="text-base font-bold text-[#F4F9FA]">Mark Session Skipped</h3>
            <p className="text-xs text-[#A8C5CA]">
              Select a documented reason for skipping <strong>{skipModalSession.title}</strong>:
            </p>
            <select
              value={skipReason}
              onChange={(e) => setSkipReason(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-[#07151D] border border-[#28525B] text-xs text-[#F4F9FA]"
            >
              <option value="Schedule conflict">Schedule conflict</option>
              <option value="Travel / no equipment">Travel / no equipment</option>
              <option value="Excessive fatigue / recovery needed">Excessive fatigue / recovery needed</option>
              <option value="Illness or soreness">Illness or soreness</option>
            </select>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSkipModalSession(null)}
                className="flex-1 py-2 rounded-xl bg-[#07151D] border border-[#28525B] text-xs text-[#A8C5CA]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSkipSession}
                className="flex-1 py-2 rounded-xl bg-[#FFB020] text-[#07151D] text-xs font-bold"
              >
                Confirm Skip
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MONTHLY REVIEW MODAL */}
      {showMonthlyReview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <form onSubmit={handleSubmitMonthlyReview} className="w-full max-w-md bg-[#102831] border border-[#28525B] rounded-3xl p-6 space-y-4 text-xs">
            <h3 className="text-base font-bold text-[#F4F9FA]">Week {program.currentWeek} Monthly Check-In</h3>
            <div>
              <label className="block text-[#A8C5CA] mb-1">Training Difficulty (1–10): {difficultyRating}</label>
              <input type="range" min={1} max={10} value={difficultyRating} onChange={(e) => setDifficultyRating(Number(e.target.value))} className="w-full accent-[#28DACC]" />
            </div>
            <div>
              <label className="block text-[#A8C5CA] mb-1">Recovery &amp; Sleep Quality (1–10): {recoveryRating}</label>
              <input type="range" min={1} max={10} value={recoveryRating} onChange={(e) => setRecoveryRating(Number(e.target.value))} className="w-full accent-[#28DACC]" />
            </div>
            <div>
              <label className="block text-[#A8C5CA] mb-1">Optional Plan Modification Request</label>
              <textarea
                rows={3}
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder="Describe any exercise swaps or progression feedback..."
                className="w-full p-2.5 rounded-xl bg-[#07151D] border border-[#28525B] text-[#F4F9FA]"
              />
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setShowMonthlyReview(false)} className="flex-1 py-2.5 rounded-xl bg-[#07151D] border border-[#28525B] text-[#A8C5CA]">
                Cancel
              </button>
              <button type="submit" className="flex-1 py-2.5 rounded-xl bg-[#28DACC] text-[#07151D] font-bold">
                Save Check-In
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ADJUST SHEET */}
      {showAdjustSheet && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-[#102831] border border-[#28525B] rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-bold text-[#F4F9FA]">Adjust Today&apos;s Workout</h3>
              <button type="button" onClick={() => setShowAdjustSheet(false)} className="text-[#A8C5CA]">
                <X size={18} />
              </button>
            </div>
            <div className="space-y-3">
              <button type="button" onClick={() => handleApplyAdjustment("short_time")} className="w-full p-4 rounded-2xl bg-[#142D35] border border-[#28525B] hover:border-[#28DACC] text-left flex items-center gap-3.5">
                <Zap size={20} className="text-[#28DACC]" />
                <div>
                  <div className="text-sm font-semibold text-[#F4F9FA]">&quot;I only have 20 minutes&quot;</div>
                  <div className="text-xs text-[#A8C5CA]">Condenses session to 3 core movements with 45s rest.</div>
                </div>
              </button>
              <button type="button" onClick={() => handleApplyAdjustment("low_energy")} className="w-full p-4 rounded-2xl bg-[#142D35] border border-[#28525B] hover:border-[#28DACC] text-left flex items-center gap-3.5">
                <BatteryMedium size={20} className="text-[#FFB020]" />
                <div>
                  <div className="text-sm font-semibold text-[#F4F9FA]">&quot;I&apos;m tired / low energy&quot;</div>
                  <div className="text-xs text-[#A8C5CA]">Deload protocol: reduces sets to 2 and extends rest intervals.</div>
                </div>
              </button>
              <button type="button" onClick={() => handleApplyAdjustment("bodyweight_only")} className="w-full p-4 rounded-2xl bg-[#142D35] border border-[#28525B] hover:border-[#28DACC] text-left flex items-center gap-3.5">
                <Dumbbell size={20} className="text-[#28DA8B]" />
                <div>
                  <div className="text-sm font-semibold text-[#F4F9FA]">&quot;No equipment today&quot;</div>
                  <div className="text-xs text-[#A8C5CA]">Swaps weighted movements for bodyweight regressions.</div>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REPDB EXERCISE MODAL */}
      {selectedExerciseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="relative w-full max-w-xl max-h-[88vh] bg-[#102831] border border-[#28525B] rounded-3xl shadow-2xl flex flex-col overflow-hidden text-[#F4F9FA]">
            <div className="p-5 border-b border-[#28525B] flex items-center justify-between">
              <div>
                <span className="text-[10px] font-mono uppercase text-[#28DACC]">{selectedExerciseModal.category || "Strength"}</span>
                <h3 className="text-lg font-bold text-[#F4F9FA] mt-0.5">{selectedExerciseModal.name}</h3>
              </div>
              <button type="button" onClick={() => setSelectedExerciseModal(null)} className="w-8 h-8 rounded-full bg-[#07151D] border border-[#28525B] flex items-center justify-center text-[#A8C5CA]">
                <X size={16} />
              </button>
            </div>
            <div className="overflow-y-auto p-5 space-y-4">
              {selectedExerciseModal.startImage && selectedExerciseModal.peakImage && (
                <div className="flex items-center justify-center gap-2">
                  <button type="button" onClick={() => setModalImageTab("start")} className={`px-3 py-1 rounded-full text-xs font-semibold ${modalImageTab === "start" ? "bg-[#28DACC] text-[#07151D]" : "bg-[#07151D] text-[#A8C5CA]"}`}>1. Start Position</button>
                  <button type="button" onClick={() => setModalImageTab("peak")} className={`px-3 py-1 rounded-full text-xs font-semibold ${modalImageTab === "peak" ? "bg-[#28DACC] text-[#07151D]" : "bg-[#07151D] text-[#A8C5CA]"}`}>2. Peak Contraction</button>
                </div>
              )}
              <div className="aspect-square max-w-[300px] mx-auto w-full bg-[#D8F1FD] rounded-2xl border border-[#28525B] flex items-center justify-center overflow-hidden">
                {modalImageTab === "start" && selectedExerciseModal.startImage && <img src={selectedExerciseModal.startImage} alt="Start" className="w-full h-full object-contain" />}
                {modalImageTab === "peak" && selectedExerciseModal.peakImage && <img src={selectedExerciseModal.peakImage} alt="Peak" className="w-full h-full object-contain" />}
                {modalImageTab === "main" && selectedExerciseModal.mainImage && <img src={selectedExerciseModal.mainImage} alt={selectedExerciseModal.name} className="w-full h-full object-contain" />}
              </div>
              {selectedExerciseModal.instructions?.length ? (
                <ol className="space-y-1.5 text-xs text-[#F4F9FA]">
                  {selectedExerciseModal.instructions.map((s, i) => (
                    <li key={i}>{i + 1}. {s}</li>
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
