"use client";

import { useCatalogTranslation } from "@/lib/i18n/useCatalogTranslation";
import { useLanguage } from "@/lib/i18n/LanguageContext";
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
import { getExerciseById } from "@/lib/data/exerciseLibrary";
import { TEAM_GARRADAS_METHODOLOGY } from "@/lib/engine/rubenPrograms";
import { FocusModeModal } from "@/components/workout/FocusModeModal";
import { useAuth } from "@/lib/auth/authContext";
import {
  loadOrCreateMemberProgram,
  MemberProgramState,
  recordWorkoutCompletion,
  updateSessionAction
} from "@/lib/member/progressionService";

function WorkoutSessionContent() {
  const { t } = useLanguage();
  const translateExercise = useCatalogTranslation("exercises");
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
      <div className="flex-1 flex items-center justify-center p-6 text-sm text-sr-muted">
        {t("Loading session routine...")}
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
        colors: ["#ff858a", "#ffadb0", "#28DA8B"]
      });
    } catch {}
  };

  return (
    <div className="flex-1 max-w-4xl w-full mx-auto p-4 md:p-6 space-y-6 pb-28 sm:pb-12">
      <div className="pt-safe flex items-center justify-between pb-2 border-b border-sr-line/40">
        <Link
          href="/app/today"
          className="inline-flex items-center gap-1 text-sm font-medium text-sr-accent active:opacity-70"
        >
          <ChevronLeft size={20} />
          <span>{t("Today")}</span>
        </Link>
        <span className="text-[11px] font-mono tracking-widest uppercase text-sr-muted">
          {t("WEEK") + " "} {program.currentWeek} {" " + t("OF") + " "} {program.totalWeeks} {" " + t("· TRAINING LOG") + " "}
        </span>
        <button
          type="button"
          onClick={() => setIsFocusModeOpen(true)}
          className="flex items-center gap-1 px-3 py-1 rounded-full bg-sr-accent/15 text-sr-accent border border-sr-accent/30 text-xs font-semibold hover:bg-sr-accent/25"
        >
          <Sparkles size={12} />
          <span>{t("Focus Mode")}</span>
        </button>
      </div>

      {isBlockedReview && (
        <div className="p-4 rounded-2xl bg-[#FFB020]/15 border border-[#FFB020]/40 text-xs text-[#FFB020] flex items-center gap-2.5">
          <Lock size={16} className="shrink-0" />
          <span>{t("This session is pending coach safety review after your reported physical restriction change. Progression is paused until approved.")}</span>
        </div>
      )}

      {alreadyDoneMessage && !sessionCompleted && (
        <div className="p-4 rounded-2xl bg-[#28DA8B]/15 border border-[#28DA8B]/40 text-xs text-[#28DA8B] flex items-center justify-between gap-2">
          <span>{alreadyDoneMessage}</span>
          <Link href="/app/plan" className="font-bold underline shrink-0">
            {t("View Plan &rarr;")}
          </Link>
        </div>
      )}

      {sessionCompleted ? (
        <div className="ios-glass-card rounded-3xl p-8 border border-sr-line text-center max-w-md mx-auto my-12 animate-fade-in">
          <div className="w-16 h-16 rounded-3xl bg-[#28DA8B]/20 text-[#28DA8B] flex items-center justify-center mx-auto mb-4 border border-[#28DA8B]/40">
            <CheckCircle2 size={32} />
          </div>
          <h2 className="text-2xl font-extrabold text-sr-ink">{t("Workout Completed!")}</h2>
          <p className="text-xs text-sr-muted mt-2 leading-relaxed">
            {t("Your Week") + " "} {program.currentWeek} {" " + t("session has been saved to your training log and analytics.") + " "}
          </p>

          <div className="grid grid-cols-2 gap-3 mt-6 mb-6">
            <div className="bg-sr-panel p-3 rounded-2xl border border-sr-line">
              <div className="text-[10px] text-sr-muted uppercase font-mono">{t("Duration")}</div>
              <div className="text-lg font-bold num-mono text-sr-accent">
                {session.estimatedDuration} {" " + t("min") + " "}
              </div>
            </div>
            <div className="bg-sr-panel p-3 rounded-2xl border border-sr-line">
              <div className="text-[10px] text-sr-muted uppercase font-mono">{t("Exercises")}</div>
              <div className="text-lg font-bold num-mono text-sr-ink">
                {session.exercises.length} {" " + t("Logged") + " "}
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <Link
              href="/app/plan"
              className="w-full h-12 rounded-xl bg-sr-brand text-white text-xs font-bold flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(255,48,56,0.3)]"
            >
              <span>{t("Check Week") + " "} {program.currentWeek} {" " + t("Progression")}</span>
              <ArrowRight size={15} />
            </Link>
            <Link
              href="/app/today"
              className="w-full h-10 rounded-xl bg-sr-panel border border-sr-line text-sr-muted text-xs font-semibold flex items-center justify-center"
            >
              {t("Return to Today Dashboard")}
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="ios-glass-card rounded-3xl p-6 border border-sr-line">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <span className="text-xs font-mono uppercase text-sr-accent">
                  {t("Week") + " "} {program.currentWeek} · {session.dayName}
                </span>
                <h1 className="text-2xl md:text-3xl font-extrabold text-sr-ink mt-1">
                  {t(session.title)}
                </h1>
                <div className="flex items-center gap-4 mt-2 text-xs font-mono text-sr-muted">
                  <span className="flex items-center gap-1 text-sr-accent">
                    <Clock size={13} /> {session.estimatedDuration} {" " + t("min") + " "}
                  </span>
                  <span>·</span>
                  <span className="flex items-center gap-1 text-sr-ink">
                    <Dumbbell size={13} className="text-sr-accent" /> {session.exercises.length} {" " + t("Exercises") + " "}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsFocusModeOpen(true)}
                className="w-full sm:w-auto px-6 h-12 rounded-xl bg-sr-brand text-white text-xs font-bold flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(255,48,56,0.3)] active:scale-95 transition-all"
              >
                <Play size={16} fill="currentColor" />
                <span>{t("Enter Focus Mode")}</span>
              </button>
            </div>
          </div>

          {/* TEAM GARRADAS PRE-WORKOUT PROTOCOL */}
          <div className="ios-glass-card rounded-2xl p-4 border border-sr-accent/30 bg-sr-panel/70 space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-wider text-sr-accent font-bold">
              {t("Team Garradas Pre-Workout & Warm-Up Protocol")}
            </div>
            <ul className="text-xs text-sr-muted space-y-1 list-disc pl-4">
              <li>{t(TEAM_GARRADAS_METHODOLOGY.preWorkoutCardio)}</li>
              <li>{t(TEAM_GARRADAS_METHODOLOGY.jointMobility)}</li>
              <li>{t("Warm-up ramp: 1x 40–50% (12–15 reps) · 1x 60–70% (8–10 reps) · 1x 80% (4–6 reps)")}</li>
              <li>{t(TEAM_GARRADAS_METHODOLOGY.compoundRestLabel)} · {t(TEAM_GARRADAS_METHODOLOGY.isolationRestLabel)}</li>
            </ul>
          </div>

          {/* EXERCISE LOGGING LIST WITH ACTUAL WEIGHT/REPS */}
          <div className="space-y-4">
            <div className="text-xs text-sr-muted font-mono uppercase tracking-wider">
              {t("Working Sets & Performance Recording")}
            </div>

            {session.exercises.map((item, exIdx) => {
              const libEx = getExerciseById(item.exerciseId);
              const startImg = item.startImage || libEx?.startImage || item.image || libEx?.mainImage;
              const peakImg = item.peakImage || libEx?.peakImage;
              const cue = item.instructions?.[0] || libEx?.instructions?.[0];
              return (
              <div
                key={item.exerciseId}
                className="ios-glass-card rounded-2xl p-4 md:p-5 border border-sr-line space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <span className="w-7 h-7 rounded-lg bg-sr-brand text-white text-xs font-mono font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                      {exIdx + 1}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-sr-ink leading-tight">
                        {translateExercise(item.exerciseName)}
                      </h3>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[11px]">
                        <span className="px-2 py-0.5 rounded-md bg-sr-panel border border-sr-line text-sr-accent font-medium capitalize">
                          {t(item.primaryMuscle.charAt(0).toUpperCase() + item.primaryMuscle.slice(1))}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-sr-panel border border-sr-line text-sr-ink font-mono font-bold">
                          {item.sets} × {item.reps}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-sr-panel border border-sr-line text-sr-muted font-mono">
                          {item.restSeconds}{t("s rest")}
                        </span>
                        {item.loadPercent && (
                          <span className="px-2 py-0.5 rounded-md bg-sr-accent/10 border border-sr-accent/30 text-sr-accent font-mono">
                            {item.loadPercent}
                          </span>
                        )}
                        {item.technique && (
                          <span className="px-2 py-0.5 rounded-md bg-sr-raised border border-sr-line text-sr-muted">
                            {item.technique}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Start -> Peak Dual Anatomical Image Strip */}
                {(startImg || peakImg) && (
                  <div className="grid grid-cols-2 gap-2 max-w-sm">
                    {startImg && (
                      <div className="rounded-xl bg-[#D8F1FD] border border-sr-line overflow-hidden">
                        <div className="px-2 py-0.5 bg-black/70 text-[9px] font-mono uppercase text-white">
                          {t("Start")}
                        </div>
                        <img
                          src={startImg}
                          alt={`${translateExercise(item.exerciseName)} Start`}
                          className="w-full h-24 object-contain"
                          loading="lazy"
                        />
                      </div>
                    )}
                    {peakImg && (
                      <div className="rounded-xl bg-[#D8F1FD] border border-sr-line overflow-hidden">
                        <div className="px-2 py-0.5 bg-black/70 text-[9px] font-mono uppercase text-white">
                          {t("Peak")}
                        </div>
                        <img
                          src={peakImg}
                          alt={`${translateExercise(item.exerciseName)} Peak`}
                          className="w-full h-24 object-contain"
                          loading="lazy"
                        />
                      </div>
                    )}
                  </div>
                )}

                {cue && (
                  <p className="text-xs text-sr-muted leading-relaxed">
                    {translateExercise(cue)}
                  </p>
                )}

                {(item.mappingStatus === "unresolved" || item.safetyNote) && (
                  <p className="text-xs text-amber-300 bg-amber-950/30 border border-amber-500/30 rounded-xl px-3 py-2">
                    {item.safetyNote || t("Coach verification noted for this exercise mapping.")}
                  </p>
                )}

                <div className="space-y-2 pt-2 border-t border-sr-line/40">
                  {Array.from({ length: item.sets }).map((_, setIdx) => {
                    const k = `${item.exerciseId}_${setIdx}`;
                    const isDone = completedSets[k];
                    const isWeightApplicable = item.equipmentNeeded !== "bodyweight";
                    return (
                      <div
                        key={setIdx}
                        className={`p-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 transition-colors ${
                          isDone
                            ? "bg-sr-accent/10 border-sr-accent/50 text-sr-accent"
                            : "bg-sr-panel border-sr-line/50"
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
                                ? "bg-sr-brand border-sr-accent text-white"
                                : "border-sr-line bg-sr-canvas"
                            }`}
                          >
                            {isDone && <CheckCircle2 size={13} className="stroke-[3]" />}
                          </div>
                          <span className="text-xs font-mono font-semibold text-sr-ink">
                            {t("Set") + " "} {setIdx + 1}
                          </span>
                        </button>

                        <div className="flex items-center gap-2 text-xs font-mono">
                          {isWeightApplicable && (
                            <input
                              type="number"
                              step="0.5"
                              placeholder={t("kg")}
                              value={setWeights[k] || ""}
                              onChange={(e) => setSetWeights({ ...setWeights, [k]: e.target.value })}
                              className="w-16 h-7 px-2 rounded-lg bg-sr-canvas border border-sr-line text-sr-ink text-center"
                            />
                          )}
                          <input
                            type="text"
                            placeholder={String(item.reps)}
                            value={setReps[k] || ""}
                            onChange={(e) => setSetReps({ ...setReps, [k]: e.target.value })}
                            className="w-20 h-7 px-2 rounded-lg bg-sr-canvas border border-sr-line text-sr-ink text-center"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              );
            })}
          </div>

          <div className="ios-glass-card rounded-2xl p-4 border border-sr-line text-xs text-sr-muted">
            <strong className="text-sr-ink block mb-1">{t("Post-Workout Recovery")}</strong>
            <span>{t(TEAM_GARRADAS_METHODOLOGY.postWorkoutGuidance)} · {t(TEAM_GARRADAS_METHODOLOGY.progressionRule)}</span>
          </div>

          {/* Session RPE & Notes */}
          <div className="ios-glass-card rounded-2xl p-4 border border-sr-line space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono uppercase text-sr-muted">{t("Session Effort (RPE 1–10)")}</span>
              <span className="font-bold text-sr-accent">{rpeRating} / 10</span>
            </div>
            <input
              type="range"
              min={1}
              max={10}
              value={rpeRating}
              onChange={(e) => setRpeRating(Number(e.target.value))}
              className="w-full accent-sr-accent"
            />
            <input
              type="text"
              value={sessionNotes}
              onChange={(e) => setSessionNotes(e.target.value)}
              placeholder={t("Optional session note (e.g., felt strong on pressing movements)")}
              className="w-full h-10 px-3 rounded-xl bg-sr-canvas border border-sr-line text-xs text-sr-ink"
            />
          </div>

          <div className="pt-2 pb-safe">
            <button
              type="button"
              onClick={handleFinishWorkout}
              disabled={isSubmitting || isAlreadyCompleted || isBlockedReview}
              className="w-full h-14 rounded-2xl bg-sr-brand text-white font-bold text-base flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(255,48,56,0.35)] active:scale-[0.98] transition-all hover:bg-sr-brand-hover disabled:opacity-50"
            >
              <CheckCircle2 size={20} className="stroke-[2.5]" />
              <span>
                {isAlreadyCompleted
                  ? t("Already Completed (Week {0})", program.currentWeek)
                  : isSubmitting
                  ? t("Saving Workout Log...")
                  : t("Complete & Log Workout Session")}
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
  const { t } = useLanguage();
  return (
    <Suspense fallback={<div className="p-6 text-sm text-sr-muted">{t("Loading Workout Session...")}</div>}>
      <WorkoutSessionContent />
    </Suspense>
  );
}
