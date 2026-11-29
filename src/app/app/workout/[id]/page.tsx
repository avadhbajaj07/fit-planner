"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import confetti from "canvas-confetti";
import {
  ChevronLeft,
  Play,
  CheckCircle2,
  Clock,
  Dumbbell,
  Sparkles,
  ArrowRight,
  Lock
} from "lucide-react";
import { loadAssessmentProgress } from "@/lib/assessment/storage";
import { PlannedSession } from "@/lib/engine/types";
import { FocusModeModal } from "@/components/workout/FocusModeModal";
import { useAuth } from "@/lib/auth/authContext";
import {
  loadOrCreateMemberProgram,
  MemberProgramState,
  recordWorkoutCompletion,
  updateSessionAction
} from "@/lib/member/progressionService";

function WorkoutSessionContent() {
  const params = useParams();
  const sessionId = params ? (params.id as string) : "";
  const { user } = useAuth();

  const [program, setProgram] = useState<MemberProgramState | null>(null);
  const [session, setSession] = useState<PlannedSession | null>(null);
  const [completedSets, setCompletedSets] = useState<Record<string, boolean>>({});
  const [setWeights, setSetWeights] = useState<Record<string, string>>({});
  const [setReps, setSetReps] = useState<Record<string, string>>({});
  const [rpeRating, setRpeRating] = useState<number>(8);
  const [sessionNotes, setSessionNotes] = useState("");
  const [isFocusModeOpen, setIsFocusModeOpen] = useState(false);
  const [sessionCompleted, setSessionCompleted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [alreadyDoneMessage, setAlreadyDoneMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function init() {
      const answers = loadAssessmentProgress();
      const prog = await loadOrCreateMemberProgram(user?.id, Boolean(user?.isDemoAccount), answers);
      if (!active) return;
      setProgram(prog);

      const curWeekObj = prog.weeks.find((w) => w.weekNumber === prog.currentWeek);
      const sessions = curWeekObj?.sessions || prog.plan.weeklySessions;
      const found =
        sessions.find((s) => s.id === sessionId) ||
        sessions.find((s) => !s.isRestDay) ||
        sessions[0];
      setSession(found);

      if (found) {
        const st = prog.sessionStates[`${prog.currentWeek}:${found.id}`];
        if (st?.status === "completed") {
          setAlreadyDoneMessage(
            `This session was already logged and completed for Week ${prog.currentWeek}. Duplicate completion is prevented.`
          );
        }
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [sessionId, user]);

  if (!session || !program) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 text-sm text-[#A8C5CA]">
        Loading session routine...
      </div>
    );
  }

  const currentSt = program.sessionStates[`${program.currentWeek}:${session.id}`];
  const isBlockedReview = currentSt?.status === "pending_review";
  const isAlreadyCompleted = currentSt?.status === "completed";

  const toggleSet = async (exerciseId: string, setIndex: number) => {
    const key = `${exerciseId}_${setIndex}`;
    const nextMap = { ...completedSets, [key]: !completedSets[key] };
    setCompletedSets(nextMap);

    // Count exercises with at least 1 completed set for in_progress persistence
    const doneExercises = session.exercises.filter((ex) =>
      Array.from({ length: ex.sets }).some((_, idx) => Boolean(nextMap[`${ex.exerciseId}_${idx}`]))
    ).length;

    if (doneExercises > 0 && !isAlreadyCompleted) {
      const updated = await updateSessionAction({
        userId: user?.id,
        isDemo: Boolean(user?.isDemoAccount),
        state: program,
        weekNumber: program.currentWeek,
        sessionId: session.id,
        action: "in_progress",
        completedExercises: doneExercises
      });
      setProgram(updated);
    }
  };

  const handleFinishWorkout = async () => {
    if (isSubmitting || isAlreadyCompleted || isBlockedReview) return;
    setIsSubmitting(true);

    const exerciseEntries = session.exercises.map((ex) => ({
      exerciseId: ex.exerciseId,
      exerciseName: ex.exerciseName,
      equipmentNeeded: ex.equipmentNeeded,
      sets: Array.from({ length: ex.sets }).map((_, idx) => {
        const k = `${ex.exerciseId}_${idx}`;
        const w = parseFloat(setWeights[k] || "0");
        return {
          setNumber: idx + 1,
          completed: Boolean(completedSets[k]) || Object.keys(completedSets).length === 0,
          reps: setReps[k] || ex.reps,
          weightKg: !isNaN(w) && w > 0 ? w : undefined
        };
      })
    }));

    const { nextState, duplicatePrevented } = await recordWorkoutCompletion({
      userId: user?.id,
      isDemo: Boolean(user?.isDemoAccount),
      state: program,
      weekNumber: program.currentWeek,
      session,
      exercises: exerciseEntries,
      durationMinutes: session.estimatedDuration || 40,
      rpeRating,
      notes: sessionNotes.trim() || undefined
    });

    setProgram(nextState);
    setIsSubmitting(false);

    if (duplicatePrevented) {
      setAlreadyDoneMessage("Already recorded for this training week.");
      return;
    }

    setSessionCompleted(true);
    try {
      confetti({
        particleCount: 70,
        spread: 80,
        origin: { y: 0.6 },
        colors: ["#28DACC", "#41E9DC", "#28DA8B"]
      });
    } catch {}
  };

  return (
    <div className="flex-1 max-w-4xl w-full mx-auto p-4 md:p-6 space-y-6 pb-28 sm:pb-12">
      <div className="pt-safe flex items-center justify-between pb-2 border-b border-[#28525B]/40">
        <Link
          href="/app/today"
          className="inline-flex items-center gap-1 text-sm font-medium text-[#28DACC] active:opacity-70"
        >
          <ChevronLeft size={20} />
          <span>Today</span>
        </Link>
        <span className="text-[11px] font-mono tracking-widest uppercase text-[#A8C5CA]">
          WEEK {program.currentWeek} OF {program.totalWeeks} · TRAINING LOG
        </span>
        <button
          type="button"
          onClick={() => setIsFocusModeOpen(true)}
          className="flex items-center gap-1 px-3 py-1 rounded-full bg-[#28DACC]/15 text-[#28DACC] border border-[#28DACC]/30 text-xs font-semibold hover:bg-[#28DACC]/25"
        >
          <Sparkles size={12} />
          <span>Focus Mode</span>
        </button>
      </div>

      {isBlockedReview && (
        <div className="p-4 rounded-2xl bg-[#FFB020]/15 border border-[#FFB020]/40 text-xs text-[#FFB020] flex items-center gap-2.5">
          <Lock size={16} className="shrink-0" />
          <span>This session is pending coach safety review after your reported physical restriction change. Progression is paused until approved.</span>
        </div>
      )}

      {alreadyDoneMessage && !sessionCompleted && (
        <div className="p-4 rounded-2xl bg-[#28DA8B]/15 border border-[#28DA8B]/40 text-xs text-[#28DA8B] flex items-center justify-between gap-2">
          <span>{alreadyDoneMessage}</span>
          <Link href="/app/plan" className="font-bold underline shrink-0">
            View Plan &rarr;
          </Link>
        </div>
      )}

      {sessionCompleted ? (
        <div className="ios-glass-card rounded-3xl p-8 border border-[#28525B] text-center max-w-md mx-auto my-12 animate-fade-in">
          <div className="w-16 h-16 rounded-3xl bg-[#28DA8B]/20 text-[#28DA8B] flex items-center justify-center mx-auto mb-4 border border-[#28DA8B]/40">
            <CheckCircle2 size={32} />
          </div>
          <h2 className="text-2xl font-extrabold text-[#F4F9FA]">Workout Completed!</h2>
          <p className="text-xs text-[#A8C5CA] mt-2 leading-relaxed">
            Your Week {program.currentWeek} session has been saved to your training log and analytics.
          </p>

          <div className="grid grid-cols-2 gap-3 mt-6 mb-6">
            <div className="bg-[#102831] p-3 rounded-2xl border border-[#28525B]">
              <div className="text-[10px] text-[#A8C5CA] uppercase font-mono">Duration</div>
              <div className="text-lg font-bold num-mono text-[#28DACC]">
                {session.estimatedDuration} min
              </div>
            </div>
            <div className="bg-[#102831] p-3 rounded-2xl border border-[#28525B]">
              <div className="text-[10px] text-[#A8C5CA] uppercase font-mono">Exercises</div>
              <div className="text-lg font-bold num-mono text-[#F4F9FA]">
                {session.exercises.length} Logged
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <Link
              href="/app/plan"
              className="w-full h-12 rounded-xl bg-[#28DACC] text-[#07151D] text-xs font-bold flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(40,218,204,0.3)]"
            >
              <span>Check Week {program.currentWeek} Progression</span>
              <ArrowRight size={15} />
            </Link>
            <Link
              href="/app/today"
              className="w-full h-10 rounded-xl bg-[#102831] border border-[#28525B] text-[#A8C5CA] text-xs font-semibold flex items-center justify-center"
            >
              Return to Today Dashboard
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="ios-glass-card rounded-3xl p-6 border border-[#28525B]">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <span className="text-xs font-mono uppercase text-[#28DACC]">
                  Week {program.currentWeek} · {session.dayName}
                </span>
                <h1 className="text-2xl md:text-3xl font-extrabold text-[#F4F9FA] mt-1">
                  {session.title}
                </h1>
                <div className="flex items-center gap-4 mt-2 text-xs font-mono text-[#A8C5CA]">
                  <span className="flex items-center gap-1 text-[#28DACC]">
                    <Clock size={13} /> {session.estimatedDuration} min
                  </span>
                  <span>·</span>
                  <span className="flex items-center gap-1 text-[#F4F9FA]">
                    <Dumbbell size={13} className="text-[#28DACC]" /> {session.exercises.length} Exercises
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsFocusModeOpen(true)}
                className="w-full sm:w-auto px-6 h-12 rounded-xl bg-[#28DACC] text-[#07151D] text-xs font-bold flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(40,218,204,0.3)] active:scale-95 transition-all"
              >
                <Play size={16} fill="currentColor" />
                <span>Enter Focus Mode</span>
              </button>
            </div>
          </div>

          {/* EXERCISE LOGGING LIST WITH ACTUAL WEIGHT/REPS */}
          <div className="space-y-4">
            <div className="text-xs text-[#A8C5CA] font-mono uppercase tracking-wider">
              Working Sets &amp; Performance Recording
            </div>

            {session.exercises.map((item, exIdx) => (
              <div
                key={item.exerciseId}
                className="ios-glass-card rounded-2xl p-4 md:p-5 border border-[#28525B]"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-start gap-3">
                    {item.image && (
                      <div className="w-14 h-14 rounded-xl bg-[#D8F1FD] border border-[#28525B] overflow-hidden flex items-center justify-center shrink-0">
                        <img
                          src={item.image}
                          alt={item.exerciseName}
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                      </div>
                    )}
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-md bg-[#102831] text-[10px] font-mono font-bold text-[#28DACC] flex items-center justify-center border border-[#28525B]">
                          {exIdx + 1}
                        </span>
                        <h3 className="text-base font-bold text-[#F4F9FA]">{item.exerciseName}</h3>
                      </div>
                      <div className="text-xs text-[#A8C5CA] mt-0.5">
                        <span className="capitalize">{item.primaryMuscle}</span> ·{" "}
                        <span className="capitalize">{item.equipmentNeeded.replace(/_/g, " ")}</span>
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-mono text-[#28DACC]">{item.restSeconds}s rest</span>
                </div>

                <div className="space-y-2 mt-3 pt-3 border-t border-[#28525B]/40">
                  {Array.from({ length: item.sets }).map((_, setIdx) => {
                    const k = `${item.exerciseId}_${setIdx}`;
                    const isDone = completedSets[k];
                    const isWeightApplicable = item.equipmentNeeded !== "bodyweight";
                    return (
                      <div
                        key={setIdx}
                        className={`p-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 transition-colors ${
                          isDone
                            ? "bg-[#28DACC]/10 border-[#28DACC]/50 text-[#28DACC]"
                            : "bg-[#102831] border-[#28525B]/50"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleSet(item.exerciseId, setIdx)}
                          className="flex items-center gap-2.5 text-left"
                        >
                          <div
                            className={`w-5 h-5 rounded-md border flex items-center justify-center ${
                              isDone
                                ? "bg-[#28DACC] border-[#28DACC] text-[#07151D]"
                                : "border-[#28525B] bg-[#07151D]"
                            }`}
                          >
                            {isDone && <CheckCircle2 size={13} className="stroke-[3]" />}
                          </div>
                          <span className="text-xs font-mono font-semibold text-[#F4F9FA]">
                            Set {setIdx + 1}
                          </span>
                        </button>

                        <div className="flex items-center gap-2 text-xs font-mono">
                          {isWeightApplicable && (
                            <input
                              type="number"
                              step="0.5"
                              placeholder="kg"
                              value={setWeights[k] || ""}
                              onChange={(e) => setSetWeights({ ...setWeights, [k]: e.target.value })}
                              className="w-16 h-7 px-2 rounded-lg bg-[#07151D] border border-[#28525B] text-[#F4F9FA] text-center"
                            />
                          )}
                          <input
                            type="text"
                            placeholder={String(item.reps)}
                            value={setReps[k] || ""}
                            onChange={(e) => setSetReps({ ...setReps, [k]: e.target.value })}
                            className="w-20 h-7 px-2 rounded-lg bg-[#07151D] border border-[#28525B] text-[#F4F9FA] text-center"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Session RPE & Notes */}
          <div className="ios-glass-card rounded-2xl p-4 border border-[#28525B] space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono uppercase text-[#A8C5CA]">Session Effort (RPE 1–10)</span>
              <span className="font-bold text-[#28DACC]">{rpeRating} / 10</span>
            </div>
            <input
              type="range"
              min={1}
              max={10}
              value={rpeRating}
              onChange={(e) => setRpeRating(Number(e.target.value))}
              className="w-full accent-[#28DACC]"
            />
            <input
              type="text"
              value={sessionNotes}
              onChange={(e) => setSessionNotes(e.target.value)}
              placeholder="Optional session note (e.g., felt strong on pressing movements)"
              className="w-full h-10 px-3 rounded-xl bg-[#07151D] border border-[#28525B] text-xs text-[#F4F9FA]"
            />
          </div>

          <div className="pt-2 pb-safe">
            <button
              type="button"
              onClick={handleFinishWorkout}
              disabled={isSubmitting || isAlreadyCompleted || isBlockedReview}
              className="w-full h-14 rounded-2xl bg-[#28DACC] text-[#07151D] font-bold text-base flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(40,218,204,0.35)] active:scale-[0.98] transition-all hover:bg-[#41E9DC] disabled:opacity-50"
            >
              <CheckCircle2 size={20} className="stroke-[2.5]" />
              <span>
                {isAlreadyCompleted
                  ? `Already Completed (Week ${program.currentWeek})`
                  : isSubmitting
                  ? "Saving Workout Log..."
                  : "Complete & Log Workout Session"}
              </span>
            </button>
          </div>
        </>
      )}

      <FocusModeModal
        exercises={session.exercises}
        isOpen={isFocusModeOpen}
        onClose={() => setIsFocusModeOpen(false)}
        onCompleteSession={() => {
          setIsFocusModeOpen(false);
          handleFinishWorkout();
        }}
      />
    </div>
  );
}

export default function WorkoutSessionPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-[#A8C5CA]">Loading Workout Session...</div>}>
      <WorkoutSessionContent />
    </Suspense>
  );
}
