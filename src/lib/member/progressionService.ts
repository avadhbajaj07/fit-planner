import { dbClient as supabase } from "@/lib/db/browserClient";
import { generateWorkoutPlan } from "@/lib/engine/recommendation";
import { AssessmentAnswers, GeneratedPlan, PlannedSession } from "@/lib/engine/types";
import { computeLogStats, LoggedExerciseEntry, PersistedWorkoutLog } from "./analyticsService";

export type SessionStatus =
  | "not_started"
  | "in_progress"
  | "completed"
  | "recovery"
  | "skipped"
  | "rescheduled"
  | "pending_review";

export interface SessionStateRecord {
  planId: string;
  weekNumber: number;
  sessionId: string;
  scheduledDayIndex: number;
  status: SessionStatus;
  skipReason?: string;
  completedExercises: number;
  totalExercises: number;
  startedAt?: string;
  completedAt?: string;
}

export interface ProgramWeekRecord {
  weekNumber: number;
  status: "current" | "locked" | "completed";
  sessions: PlannedSession[];
  monthlyReview?: {
    submittedAt: string;
    difficultyRating: number;
    recoveryRating: number;
    notes: string;
    requestedModification: boolean;
  } | null;
  unlockedAt?: string;
  completedAt?: string;
}

export interface MemberProgramState {
  planId: string;
  plan: GeneratedPlan;
  totalWeeks: number;
  currentWeek: number;
  programStatus: "active" | "paused" | "completed" | "pending_review";
  weeks: ProgramWeekRecord[];
  sessionStates: Record<string, SessionStateRecord>; // key: `${weekNumber}:${sessionId}`
  logs: PersistedWorkoutLog[];
  completedAt?: string;
}

function getScopedStorageKey(base: string, userId?: string | null) {
  return `${base}_${userId || "anon"}`;
}

export function deriveProgramLengthWeeks(answers: AssessmentAnswers): number {
  if (answers.fitnessLevel === "complete_beginner") return 8;
  if (answers.goal === "build_muscle" || answers.goal === "lose_weight") return 12;
  return 12;
}

function buildInitialWeeksAndStates(
  planId: string,
  plan: GeneratedPlan,
  totalWeeks: number,
  requiresReview: boolean
): { weeks: ProgramWeekRecord[]; sessionStates: Record<string, SessionStateRecord> } {
  const weeks: ProgramWeekRecord[] = [];
  const sessionStates: Record<string, SessionStateRecord> = {};

  for (let wk = 1; wk <= totalWeeks; wk++) {
    weeks.push({
      weekNumber: wk,
      status: wk === 1 ? "current" : "locked",
      sessions: plan.weeklySessions,
      unlockedAt: wk === 1 ? new Date().toISOString() : undefined
    });
  }

  // Initialize Week 1 session states
  plan.weeklySessions.forEach((sess, idx) => {
    const status: SessionStatus = sess.isRestDay
      ? "recovery"
      : requiresReview
      ? "pending_review"
      : "not_started";
    sessionStates[`1:${sess.id}`] = {
      planId,
      weekNumber: 1,
      sessionId: sess.id,
      scheduledDayIndex: idx,
      status,
      completedExercises: 0,
      totalExercises: sess.exercises?.length || 0
    };
  });

  return { weeks, sessionStates };
}

export async function loadOrCreateMemberProgram(
  userId: string | undefined,
  isDemo: boolean,
  answers: AssessmentAnswers
): Promise<MemberProgramState> {
  const storageKey = getScopedStorageKey("sr_program_state", userId);
  const logsKey = getScopedStorageKey("sr_workout_logs", userId);

  // 1. Try Supabase first for real authenticated members
  if (supabase && userId && !isDemo) {
    try {
      const { data: planRow } = await supabase
        .from("member_workout_plans")
        .select("*")
        .eq("user_id", userId)
        .eq("is_active", true)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (planRow) {
        const [{ data: weekRows }, { data: stateRows }, { data: logRows }] = await Promise.all([
          supabase
            .from("workout_program_weeks")
            .select("*")
            .eq("user_id", userId)
            .eq("plan_id", planRow.id)
            .order("week_number", { ascending: true }),
          supabase
            .from("workout_session_states")
            .select("*")
            .eq("user_id", userId)
            .eq("plan_id", planRow.id),
          supabase
            .from("workout_logs")
            .select("*")
            .eq("user_id", userId)
            .order("completed_at", { ascending: false })
            .limit(200)
        ]);

        const reconstructedPlan: GeneratedPlan = {
          id: planRow.id,
          createdAt: planRow.created_at,
          goal: planRow.goal,
          fitnessLevel: planRow.fitness_level,
          split: planRow.split,
          daysPerWeek: planRow.days_per_week,
          durationMinutes: planRow.duration_minutes,
          isRestrictedMode: Boolean(planRow.is_restricted_mode),
          safetyNotice: planRow.safety_notice || undefined,
          rationale: planRow.rationale || [],
          weeklySessions: Array.isArray(planRow.weekly_sessions_json) ? planRow.weekly_sessions_json : []
        };

        const totalWeeks = planRow.total_weeks || deriveProgramLengthWeeks(answers);
        const currentWeek = planRow.current_week || 1;

        let weeks: ProgramWeekRecord[] = (weekRows || []).map((w: any) => ({
          weekNumber: w.week_number,
          status: w.status,
          sessions: Array.isArray(w.sessions_json) && w.sessions_json.length > 0
            ? w.sessions_json
            : reconstructedPlan.weeklySessions,
          monthlyReview: w.monthly_review_json || null,
          unlockedAt: w.unlocked_at || undefined,
          completedAt: w.completed_at || undefined
        }));

        const sessionStates: Record<string, SessionStateRecord> = {};
        for (const st of stateRows || []) {
          sessionStates[`${st.week_number}:${st.session_id}`] = {
            planId: st.plan_id,
            weekNumber: st.week_number,
            sessionId: st.session_id,
            scheduledDayIndex: st.scheduled_day_index,
            status: st.status,
            skipReason: st.skip_reason || undefined,
            completedExercises: st.completed_exercises || 0,
            totalExercises: st.total_exercises || 0,
            startedAt: st.started_at || undefined,
            completedAt: st.completed_at || undefined
          };
        }

        // Backfill weeks/session states if migrating an older plan row
        if (weeks.length === 0) {
          const built = buildInitialWeeksAndStates(planRow.id, reconstructedPlan, totalWeeks, false);
          weeks = built.weeks;
          Object.assign(sessionStates, built.sessionStates);
          await supabase.from("workout_program_weeks").upsert(
            weeks.map((w) => ({
              user_id: userId,
              plan_id: planRow.id,
              week_number: w.weekNumber,
              status: w.status,
              sessions_json: w.sessions,
              unlocked_at: w.unlockedAt || null
            })),
            { onConflict: "user_id,plan_id,week_number" }
          );
          await supabase.from("workout_session_states").upsert(
            Object.values(sessionStates).map((s) => ({
              user_id: userId,
              plan_id: s.planId,
              week_number: s.weekNumber,
              session_id: s.sessionId,
              scheduled_day_index: s.scheduledDayIndex,
              status: s.status,
              total_exercises: s.totalExercises
            })),
            { onConflict: "user_id,plan_id,week_number,session_id" }
          );
        }

        const logs: PersistedWorkoutLog[] = (logRows || []).map((l: any) => ({
          id: l.id,
          planId: l.plan_id || undefined,
          weekNumber: l.week_number || 1,
          sessionId: l.session_id,
          sessionTitle: l.session_title,
          durationMinutes: l.duration_minutes,
          status: l.status || "completed",
          rpeRating: l.rpe_rating || undefined,
          notes: l.notes || undefined,
          totalVolumeKg: Number(l.total_volume_kg || 0),
          totalSets: Number(l.total_sets || 0),
          exercises: Array.isArray(l.exercise_logs_json) ? l.exercise_logs_json : [],
          completedAt: l.completed_at
        }));

        const result: MemberProgramState = {
          planId: planRow.id,
          plan: reconstructedPlan,
          totalWeeks,
          currentWeek,
          programStatus: planRow.status || "active",
          weeks,
          sessionStates,
          logs,
          completedAt: planRow.completed_at || undefined
        };

        if (typeof window !== "undefined") {
          localStorage.setItem(storageKey, JSON.stringify(result));
        }
        return result;
      }

      // No active plan in Supabase yet -> create one cleanly!
      const generated = generateWorkoutPlan(answers);
      const totalWeeks = deriveProgramLengthWeeks(answers);
      const { weeks, sessionStates } = buildInitialWeeksAndStates(generated.id, generated, totalWeeks, false);

      await supabase.from("member_workout_plans").insert({
        id: generated.id,
        user_id: userId,
        goal: generated.goal,
        fitness_level: generated.fitnessLevel,
        split: generated.split,
        days_per_week: generated.daysPerWeek,
        duration_minutes: generated.durationMinutes,
        is_restricted_mode: generated.isRestrictedMode,
        safety_notice: generated.safetyNotice || null,
        rationale: generated.rationale,
        weekly_sessions_json: generated.weeklySessions,
        total_weeks: totalWeeks,
        current_week: 1,
        status: "active",
        is_active: true
      });

      await supabase.from("workout_program_weeks").insert(
        weeks.map((w) => ({
          user_id: userId,
          plan_id: generated.id,
          week_number: w.weekNumber,
          status: w.status,
          sessions_json: w.sessions,
          unlocked_at: w.unlockedAt || null
        }))
      );

      await supabase.from("workout_session_states").insert(
        Object.values(sessionStates).map((s) => ({
          user_id: userId,
          plan_id: s.planId,
          week_number: s.weekNumber,
          session_id: s.sessionId,
          scheduled_day_index: s.scheduledDayIndex,
          status: s.status,
          total_exercises: s.totalExercises
        }))
      );

      const created: MemberProgramState = {
        planId: generated.id,
        plan: generated,
        totalWeeks,
        currentWeek: 1,
        programStatus: "active",
        weeks,
        sessionStates,
        logs: []
      };
      if (typeof window !== "undefined") {
        localStorage.setItem(storageKey, JSON.stringify(created));
      }
      return created;
    } catch (e) {
      console.warn("Supabase program sync fallback:", e);
    }
  }

  // 2. Local / Demo fallback
  if (typeof window !== "undefined") {
    const raw = localStorage.getItem(storageKey);
    if (raw) {
      try {
        const parsed: MemberProgramState = JSON.parse(raw);
        const logsRaw = localStorage.getItem(logsKey);
        if (logsRaw) parsed.logs = JSON.parse(logsRaw);
        return parsed;
      } catch {}
    }
  }

  const generated = generateWorkoutPlan(answers);
  const totalWeeks = deriveProgramLengthWeeks(answers);
  const { weeks, sessionStates } = buildInitialWeeksAndStates(generated.id, generated, totalWeeks, false);
  const localState: MemberProgramState = {
    planId: generated.id,
    plan: generated,
    totalWeeks,
    currentWeek: 1,
    programStatus: "active",
    weeks,
    sessionStates,
    logs: []
  };
  if (typeof window !== "undefined") {
    localStorage.setItem(storageKey, JSON.stringify(localState));
  }
  return localState;
}

export function saveLocalProgramState(userId: string | undefined, state: MemberProgramState) {
  if (typeof window === "undefined") return;
  localStorage.setItem(getScopedStorageKey("sr_program_state", userId), JSON.stringify(state));
  localStorage.setItem(getScopedStorageKey("sr_workout_logs", userId), JSON.stringify(state.logs));
}

export function getWeekCompletionSummary(state: MemberProgramState, weekNum = state.currentWeek) {
  const week = state.weeks.find((w) => w.weekNumber === weekNum);
  const sessions = week?.sessions || state.plan.weeklySessions;
  const required = sessions.filter((s) => !s.isRestDay);
  let completedCount = 0;
  let skippedCount = 0;
  let inProgressCount = 0;
  let blockedReviewCount = 0;

  for (const s of required) {
    const st = state.sessionStates[`${weekNum}:${s.id}`];
    if (st?.status === "completed") completedCount++;
    else if (st?.status === "skipped") skippedCount++;
    else if (st?.status === "in_progress") inProgressCount++;
    else if (st?.status === "pending_review") blockedReviewCount++;
  }

  const scheduled = required.length;
  const satisfied = completedCount + skippedCount;
  const remaining = Math.max(0, scheduled - satisfied);
  const completionPct = scheduled > 0 ? Math.round((completedCount / scheduled) * 100) : 0;
  const eligibleForNextWeek =
    scheduled > 0 && remaining === 0 && blockedReviewCount === 0 && state.programStatus === "active";

  return {
    weekNumber: weekNum,
    scheduled,
    completed: completedCount,
    skipped: skippedCount,
    inProgress: inProgressCount,
    remaining,
    blockedReviewCount,
    completionPct,
    eligibleForNextWeek
  };
}

export async function recordWorkoutCompletion(params: {
  userId?: string;
  isDemo: boolean;
  state: MemberProgramState;
  weekNumber: number;
  session: PlannedSession;
  exercises: LoggedExerciseEntry[];
  durationMinutes: number;
  rpeRating?: number;
  notes?: string;
}): Promise<{ nextState: MemberProgramState; duplicatePrevented: boolean }> {
  const { userId, isDemo, state, weekNumber, session, exercises, durationMinutes, rpeRating, notes } = params;
  const key = `${weekNumber}:${session.id}`;
  const currentSt = state.sessionStates[key];

  // Idempotency guard: prevent duplicate completion if already completed for this week+session
  if (currentSt?.status === "completed") {
    return { nextState: state, duplicatePrevented: true };
  }

  const { totalSets, totalVolumeKg } = computeLogStats(exercises);
  const nowIso = new Date().toISOString();
  const newLog: PersistedWorkoutLog = {
    id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    planId: state.planId,
    weekNumber,
    sessionId: session.id,
    sessionTitle: session.title,
    durationMinutes,
    status: "completed",
    rpeRating,
    notes,
    totalVolumeKg,
    totalSets,
    exercises,
    completedAt: nowIso
  };

  const nextStates = {
    ...state.sessionStates,
    [key]: {
      ...(currentSt || {
        planId: state.planId,
        weekNumber,
        sessionId: session.id,
        scheduledDayIndex: 0,
        totalExercises: session.exercises.length
      }),
      status: "completed" as SessionStatus,
      completedExercises: session.exercises.length,
      completedAt: nowIso
    }
  };

  const nextState: MemberProgramState = {
    ...state,
    sessionStates: nextStates,
    logs: [newLog, ...state.logs]
  };

  saveLocalProgramState(userId, nextState);

  if (supabase && userId && !isDemo) {
    try {
      await Promise.all([
        supabase.from("workout_session_states").upsert(
          {
            user_id: userId,
            plan_id: state.planId,
            week_number: weekNumber,
            session_id: session.id,
            scheduled_day_index: nextStates[key].scheduledDayIndex,
            status: "completed",
            completed_exercises: session.exercises.length,
            total_exercises: session.exercises.length,
            completed_at: nowIso,
            updated_at: nowIso
          },
          { onConflict: "user_id,plan_id,week_number,session_id" }
        ),
        supabase.from("workout_logs").insert({
          user_id: userId,
          plan_id: state.planId,
          week_number: weekNumber,
          session_id: session.id,
          session_title: session.title,
          duration_minutes: durationMinutes,
          status: "completed",
          rpe_rating: rpeRating || null,
          notes: notes || null,
          total_volume_kg: totalVolumeKg,
          total_sets: totalSets,
          exercise_logs_json: exercises,
          completed_at: nowIso
        })
      ]);

      // Notify member of completion or week readiness
      const summary = getWeekCompletionSummary(nextState, weekNumber);
      await supabase.from("member_notifications").upsert(
        {
          user_id: userId,
          type: summary.eligibleForNextWeek ? "week_completed" : "workout_completed",
          title: summary.eligibleForNextWeek
            ? `Week ${weekNumber} Completed!`
            : `Workout Completed: ${session.title}`,
          body: summary.eligibleForNextWeek
            ? `You finished all scheduled workouts in Week ${weekNumber}. Unlock Week ${weekNumber + 1} on your Plan page.`
            : `${totalSets} sets logged (${durationMinutes} min). Keep building momentum!`,
          action_url: summary.eligibleForNextWeek ? "/app/plan" : "/app/progress",
          dedupe_key: summary.eligibleForNextWeek
            ? `week_done_${state.planId}_${weekNumber}`
            : `wk_done_${state.planId}_${weekNumber}_${session.id}`
        },
        { onConflict: "user_id,dedupe_key" }
      );
    } catch (err) {
      console.warn("Supabase completion sync error:", err);
    }
  }

  return { nextState, duplicatePrevented: false };
}

export async function unlockNextProgramWeek(params: {
  userId?: string;
  isDemo: boolean;
  state: MemberProgramState;
}): Promise<{ nextState: MemberProgramState; error?: string }> {
  const { userId, isDemo, state } = params;
  const summary = getWeekCompletionSummary(state, state.currentWeek);

  if (!summary.eligibleForNextWeek) {
    return {
      nextState: state,
      error:
        summary.blockedReviewCount > 0
          ? "Safety review is pending before unlocking the next week."
          : `Complete or resolve all ${summary.remaining} remaining scheduled session(s) in Week ${state.currentWeek} first.`
    };
  }

  const nowIso = new Date().toISOString();
  const nextWkNum = state.currentWeek + 1;
  const isFinal = state.currentWeek >= state.totalWeeks;

  const updatedWeeks: ProgramWeekRecord[] = state.weeks.map((w) => {
    if (w.weekNumber === state.currentWeek) {
      return { ...w, status: "completed", completedAt: nowIso };
    }
    if (!isFinal && w.weekNumber === nextWkNum) {
      return { ...w, status: "current", unlockedAt: nowIso };
    }
    return w;
  });

  const nextStates = { ...state.sessionStates };
  if (!isFinal) {
    const nextWeekObj = updatedWeeks.find((w) => w.weekNumber === nextWkNum);
    (nextWeekObj?.sessions || state.plan.weeklySessions).forEach((sess, idx) => {
      const k = `${nextWkNum}:${sess.id}`;
      if (!nextStates[k]) {
        nextStates[k] = {
          planId: state.planId,
          weekNumber: nextWkNum,
          sessionId: sess.id,
          scheduledDayIndex: idx,
          status: sess.isRestDay ? "recovery" : "not_started",
          completedExercises: 0,
          totalExercises: sess.exercises?.length || 0
        };
      }
    });
  }

  const nextState: MemberProgramState = {
    ...state,
    currentWeek: isFinal ? state.currentWeek : nextWkNum,
    programStatus: isFinal ? "completed" : "active",
    completedAt: isFinal ? nowIso : undefined,
    weeks: updatedWeeks,
    sessionStates: nextStates
  };

  saveLocalProgramState(userId, nextState);

  if (supabase && userId && !isDemo) {
    try {
      await Promise.all([
        supabase
          .from("member_workout_plans")
          .update({
            current_week: nextState.currentWeek,
            status: nextState.programStatus,
            completed_at: nextState.completedAt || null,
            updated_at: nowIso
          })
          .eq("id", state.planId),
        supabase
          .from("workout_program_weeks")
          .update({ status: "completed", completed_at: nowIso, updated_at: nowIso })
          .eq("user_id", userId)
          .eq("plan_id", state.planId)
          .eq("week_number", state.currentWeek),
        !isFinal
          ? supabase
              .from("workout_program_weeks")
              .update({ status: "current", unlocked_at: nowIso, updated_at: nowIso })
              .eq("user_id", userId)
              .eq("plan_id", state.planId)
              .eq("week_number", nextWkNum)
          : Promise.resolve(),
        !isFinal
          ? supabase.from("workout_session_states").upsert(
              (updatedWeeks.find((w) => w.weekNumber === nextWkNum)?.sessions || state.plan.weeklySessions).map(
                (sess, idx) => ({
                  user_id: userId,
                  plan_id: state.planId,
                  week_number: nextWkNum,
                  session_id: sess.id,
                  scheduled_day_index: idx,
                  status: sess.isRestDay ? "recovery" : "not_started",
                  total_exercises: sess.exercises?.length || 0
                })
              ),
              { onConflict: "user_id,plan_id,week_number,session_id" }
            )
          : Promise.resolve()
      ]);

      await supabase.from("member_notifications").upsert(
        {
          user_id: userId,
          type: isFinal ? "program_completed" : "week_unlocked",
          title: isFinal ? "Program Completed!" : `Week ${nextWkNum} Unlocked`,
          body: isFinal
            ? `Congratulations on completing your ${state.totalWeeks}-week training block.`
            : `Week ${nextWkNum} of ${state.totalWeeks} is now active in your training plan.`,
          action_url: "/app/plan",
          dedupe_key: isFinal ? `prog_done_${state.planId}` : `wk_unlocked_${state.planId}_${nextWkNum}`
        },
        { onConflict: "user_id,dedupe_key" }
      );
    } catch (err) {
      console.warn("Supabase week unlock error:", err);
    }
  }

  return { nextState };
}

export async function updateSessionAction(params: {
  userId?: string;
  isDemo: boolean;
  state: MemberProgramState;
  weekNumber: number;
  sessionId: string;
  action: "skip" | "reschedule" | "in_progress";
  skipReason?: string;
  newDayIndex?: number;
  completedExercises?: number;
}): Promise<MemberProgramState> {
  const { userId, isDemo, state, weekNumber, sessionId, action, skipReason, newDayIndex, completedExercises } = params;
  const k = `${weekNumber}:${sessionId}`;
  const cur = state.sessionStates[k] || {
    planId: state.planId,
    weekNumber,
    sessionId,
    scheduledDayIndex: 0,
    status: "not_started" as SessionStatus,
    completedExercises: 0,
    totalExercises: 0
  };

  const nowIso = new Date().toISOString();
  const updated: SessionStateRecord = {
    ...cur,
    status:
      action === "skip"
        ? "skipped"
        : action === "reschedule"
        ? "rescheduled"
        : cur.status === "completed"
        ? "completed"
        : "in_progress",
    skipReason: action === "skip" ? skipReason || "Schedule conflict" : cur.skipReason,
    scheduledDayIndex: action === "reschedule" && newDayIndex !== undefined ? newDayIndex : cur.scheduledDayIndex,
    completedExercises: completedExercises ?? cur.completedExercises,
    startedAt: cur.startedAt || nowIso
  };

  const nextState: MemberProgramState = {
    ...state,
    sessionStates: { ...state.sessionStates, [k]: updated }
  };

  saveLocalProgramState(userId, nextState);

  if (supabase && userId && !isDemo) {
    await supabase.from("workout_session_states").upsert(
      {
        user_id: userId,
        plan_id: state.planId,
        week_number: weekNumber,
        session_id: sessionId,
        scheduled_day_index: updated.scheduledDayIndex,
        status: updated.status,
        skip_reason: updated.skipReason || null,
        completed_exercises: updated.completedExercises,
        total_exercises: updated.totalExercises,
        started_at: updated.startedAt || null,
        updated_at: nowIso
      },
      { onConflict: "user_id,plan_id,week_number,session_id" }
    );
  }

  return nextState;
}
