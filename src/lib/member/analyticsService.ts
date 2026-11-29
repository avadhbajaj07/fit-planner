export interface LoggedSetEntry {
  setNumber: number;
  completed: boolean;
  reps?: string | number;
  weightKg?: number;
  durationSec?: number;
}

export interface LoggedExerciseEntry {
  exerciseId: string;
  exerciseName: string;
  equipmentNeeded?: string;
  sets: LoggedSetEntry[];
}

export interface PersistedWorkoutLog {
  id: string;
  planId?: string;
  weekNumber: number;
  sessionId: string;
  sessionTitle: string;
  durationMinutes: number;
  status: "completed" | "partial";
  rpeRating?: number;
  notes?: string;
  totalVolumeKg: number;
  totalSets: number;
  exercises: LoggedExerciseEntry[];
  completedAt: string;
}

export interface TimeSeriesPoint {
  label: string;
  dateKey: string;
  completedSessions: number;
  totalSets: number;
  durationMinutes: number;
  volumeKg: number;
}

export interface ExercisePrRecord {
  key: string; // `${exerciseId}::${equipment}` to never mix incomparable equipment
  exerciseId: string;
  exerciseName: string;
  equipment: string;
  metricType: "weight_reps" | "reps_only";
  bestWeightKg: number | null;
  bestReps: number;
  sessionsCount: number;
  lastPerformedAt: string;
  history: {
    date: string;
    weightKg: number | null;
    reps: number;
    completedSets: number;
  }[];
}

export function computeLogStats(exercises: LoggedExerciseEntry[]) {
  let totalSets = 0;
  let totalVolumeKg = 0;

  for (const ex of exercises || []) {
    for (const s of ex.sets || []) {
      if (s.completed) {
        totalSets += 1;
        const w = typeof s.weightKg === "number" && s.weightKg > 0 ? s.weightKg : 0;
        const rStr = String(s.reps ?? "0");
        const rMatch = rStr.match(/\d+/);
        const r = rMatch ? parseInt(rMatch[0], 10) : 0;
        if (w > 0 && r > 0) {
          totalVolumeKg += w * r;
        }
      }
    }
  }

  return { totalSets, totalVolumeKg: Math.round(totalVolumeKg) };
}

export function buildProgressTimeSeries(
  logs: PersistedWorkoutLog[],
  range: "7d" | "30d" | "12w"
): TimeSeriesPoint[] {
  if (!logs || logs.length === 0) return [];

  const now = new Date();
  const daysBack = range === "7d" ? 7 : range === "30d" ? 30 : 84;
  const cutoff = new Date(now.getTime() - daysBack * 24 * 60 * 60 * 1000);
  const filtered = logs.filter((l) => new Date(l.completedAt) >= cutoff);

  if (filtered.length === 0) return [];

  if (range === "12w") {
    const byWeek = new Map<number, TimeSeriesPoint>();
    for (const l of filtered) {
      const wk = l.weekNumber || 1;
      const existing = byWeek.get(wk) || {
        label: `W${wk}`,
        dateKey: `week_${wk}`,
        completedSessions: 0,
        totalSets: 0,
        durationMinutes: 0,
        volumeKg: 0
      };
      existing.completedSessions += 1;
      existing.totalSets += l.totalSets || 0;
      existing.durationMinutes += l.durationMinutes || 0;
      existing.volumeKg += l.totalVolumeKg || 0;
      byWeek.set(wk, existing);
    }
    return Array.from(byWeek.values()).sort((a, b) =>
      parseInt(a.label.slice(1), 10) - parseInt(b.label.slice(1), 10)
    );
  }

  const byDay = new Map<string, TimeSeriesPoint>();
  const chronological = [...filtered].sort(
    (a, b) => new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime()
  );

  for (const l of chronological) {
    const d = new Date(l.completedAt);
    const dateKey = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-GB", { month: "short", day: "numeric" });
    const existing = byDay.get(dateKey) || {
      label,
      dateKey,
      completedSessions: 0,
      totalSets: 0,
      durationMinutes: 0,
      volumeKg: 0
    };
    existing.completedSessions += 1;
    existing.totalSets += l.totalSets || 0;
    existing.durationMinutes += l.durationMinutes || 0;
    existing.volumeKg += l.totalVolumeKg || 0;
    byDay.set(dateKey, existing);
  }

  return Array.from(byDay.values());
}

export function extractExerciseRecords(logs: PersistedWorkoutLog[]): ExercisePrRecord[] {
  const map = new Map<string, ExercisePrRecord>();
  const chronological = [...(logs || [])].sort(
    (a, b) => new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime()
  );

  for (const log of chronological) {
    for (const ex of log.exercises || []) {
      const completedSets = (ex.sets || []).filter((s) => s.completed);
      if (completedSets.length === 0) continue;

      const equip = (ex.equipmentNeeded || "standard").toLowerCase();
      const key = `${ex.exerciseId}::${equip}`;

      let maxWeightInSession: number | null = null;
      let maxRepsInSession = 0;

      for (const s of completedSets) {
        const w = typeof s.weightKg === "number" && s.weightKg > 0 ? s.weightKg : null;
        const rMatch = String(s.reps ?? "0").match(/\d+/);
        const r = rMatch ? parseInt(rMatch[0], 10) : 0;
        if (w !== null && (maxWeightInSession === null || w > maxWeightInSession)) {
          maxWeightInSession = w;
        }
        if (r > maxRepsInSession) {
          maxRepsInSession = r;
        }
      }

      const existing = map.get(key) || {
        key,
        exerciseId: ex.exerciseId,
        exerciseName: ex.exerciseName,
        equipment: equip,
        metricType: maxWeightInSession !== null ? "weight_reps" : "reps_only",
        bestWeightKg: null,
        bestReps: 0,
        sessionsCount: 0,
        lastPerformedAt: log.completedAt,
        history: []
      };

      if (maxWeightInSession !== null) {
        existing.metricType = "weight_reps";
        if (existing.bestWeightKg === null || maxWeightInSession > existing.bestWeightKg) {
          existing.bestWeightKg = maxWeightInSession;
        }
      }
      if (maxRepsInSession > existing.bestReps) {
        existing.bestReps = maxRepsInSession;
      }

      existing.sessionsCount += 1;
      existing.lastPerformedAt = log.completedAt;
      existing.history.push({
        date: new Date(log.completedAt).toLocaleDateString("en-GB", { month: "short", day: "numeric" }),
        weightKg: maxWeightInSession,
        reps: maxRepsInSession,
        completedSets: completedSets.length
      });

      map.set(key, existing);
    }
  }

  return Array.from(map.values()).sort((a, b) => b.sessionsCount - a.sessionsCount);
}
