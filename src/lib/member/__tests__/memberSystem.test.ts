import { describe, it, expect, vi, beforeEach } from "vitest";
import { analyzeAssessmentChangeImpact } from "../assessmentLabels";
import {
  buildProgressTimeSeries,
  computeLogStats,
  extractExerciseRecords,
  PersistedWorkoutLog
} from "../analyticsService";
import {
  getWeekCompletionSummary,
  MemberProgramState,
  recordWorkoutCompletion,
  unlockNextProgramWeek
} from "../progressionService";
import { generateWorkoutPlan } from "../../engine/recommendation";

describe("Member Experience, Progression & Analytics Engine", () => {
  beforeEach(() => {
    const store: Record<string, string> = {};
    vi.stubGlobal("window", {});
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store[k] || null,
      setItem: (k: string, v: string) => {
        store[k] = v;
      },
      removeItem: (k: string) => {
        delete store[k];
      }
    });
  });

  it("detects workout plan impact & safety review when a new injury is added", () => {
    const prev = { goal: "build_muscle" as const, equipment: ["bodyweight" as const], restrictions: ["none" as const] };
    const next = { goal: "build_muscle" as const, equipment: ["bodyweight" as const], restrictions: ["knee" as const] };
    const impact = analyzeAssessmentChangeImpact(prev, next);

    expect(impact.affectsWorkoutPlan).toBe(true);
    expect(impact.requiresProfessionalReview).toBe(true);
    expect(impact.safetyFlags).toContain("injury_knee");
  });

  it("returns empty analytics chart series when member has zero workout logs", () => {
    expect(buildProgressTimeSeries([], "7d")).toEqual([]);
    expect(buildProgressTimeSeries([], "30d")).toEqual([]);
    expect(buildProgressTimeSeries([], "12w")).toEqual([]);
  });

  it("extracts exercise PRs strictly per exercise+equipment without conflating variations", () => {
    const logs: PersistedWorkoutLog[] = [
      {
        id: "l1",
        weekNumber: 1,
        sessionId: "s1",
        sessionTitle: "Upper",
        durationMinutes: 40,
        status: "completed",
        totalVolumeKg: 1000,
        totalSets: 4,
        completedAt: "2026-11-28T10:00:00Z",
        exercises: [
          {
            exerciseId: "pushup",
            exerciseName: "Push-Up",
            equipmentNeeded: "bodyweight",
            sets: [{ setNumber: 1, completed: true, reps: 15 }]
          },
          {
            exerciseId: "bench",
            exerciseName: "Bench Press",
            equipmentNeeded: "barbell",
            sets: [{ setNumber: 1, completed: true, reps: 8, weightKg: 80 }]
          }
        ]
      }
    ];
    const prs = extractExerciseRecords(logs);
    expect(prs.length).toBe(2);
    const benchPr = prs.find((p) => p.exerciseId === "bench");
    expect(benchPr?.metricType).toBe("weight_reps");
    expect(benchPr?.bestWeightKg).toBe(80);
    const pushPr = prs.find((p) => p.exerciseId === "pushup");
    expect(pushPr?.metricType).toBe("reps_only");
    expect(pushPr?.bestReps).toBe(15);
  });

  it("enforces idempotent workout completion and blocks duplicate Week 2 unlock", async () => {
    const plan = generateWorkoutPlan({
      goal: "build_muscle",
      fitnessLevel: "beginner",
      location: "home",
      equipment: ["bodyweight"],
      daysPerWeek: 2,
      durationMinutes: 30
    });

    const workoutSessions = plan.weeklySessions.filter((s) => !s.isRestDay);
    const sessionStates: MemberProgramState["sessionStates"] = {};
    plan.weeklySessions.forEach((s, idx) => {
      sessionStates[`1:${s.id}`] = {
        planId: plan.id,
        weekNumber: 1,
        sessionId: s.id,
        scheduledDayIndex: idx,
        status: s.isRestDay ? "recovery" : "not_started",
        completedExercises: 0,
        totalExercises: s.exercises.length
      };
    });

    let state: MemberProgramState = {
      planId: plan.id,
      plan,
      totalWeeks: 8,
      currentWeek: 1,
      programStatus: "active",
      weeks: [
        { weekNumber: 1, status: "current", sessions: plan.weeklySessions },
        { weekNumber: 2, status: "locked", sessions: plan.weeklySessions }
      ],
      sessionStates,
      logs: []
    };

    // Cannot unlock Week 2 before completing Week 1 sessions
    const blockedUnlock = await unlockNextProgramWeek({ isDemo: true, state });
    expect(blockedUnlock.error).toBeDefined();
    expect(blockedUnlock.nextState.currentWeek).toBe(1);

    // Complete first session
    const firstSess = workoutSessions[0];
    const c1 = await recordWorkoutCompletion({
      isDemo: true,
      state,
      weekNumber: 1,
      session: firstSess,
      exercises: [],
      durationMinutes: 30
    });
    expect(c1.duplicatePrevented).toBe(false);
    state = c1.nextState;

    // Duplicate click on same session is idempotent
    const dup = await recordWorkoutCompletion({
      isDemo: true,
      state,
      weekNumber: 1,
      session: firstSess,
      exercises: [],
      durationMinutes: 30
    });
    expect(dup.duplicatePrevented).toBe(true);
    expect(dup.nextState.logs.length).toBe(1);

    // Complete remaining required Week 1 sessions
    for (const s of workoutSessions.slice(1)) {
      const res = await recordWorkoutCompletion({
        isDemo: true,
        state,
        weekNumber: 1,
        session: s,
        exercises: [],
        durationMinutes: 30
      });
      state = res.nextState;
    }

    const summary = getWeekCompletionSummary(state, 1);
    expect(summary.eligibleForNextWeek).toBe(true);

    // Now Week 2 unlocks cleanly!
    const unlocked = await unlockNextProgramWeek({ isDemo: true, state });
    expect(unlocked.error).toBeUndefined();
    expect(unlocked.nextState.currentWeek).toBe(2);
    expect(unlocked.nextState.weeks[0].status).toBe("completed");
    expect(unlocked.nextState.weeks[1].status).toBe("current");
  });

  it("computes total sets and volume accurately", () => {
    const stats = computeLogStats([
      {
        exerciseId: "sq",
        exerciseName: "Squat",
        sets: [
          { setNumber: 1, completed: true, reps: 10, weightKg: 100 },
          { setNumber: 2, completed: false, reps: 10, weightKg: 100 }
        ]
      }
    ]);
    expect(stats.totalSets).toBe(1);
    expect(stats.totalVolumeKg).toBe(1000);
  });
});
