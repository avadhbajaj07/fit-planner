import { PlannedSession, PlannedExercise } from "./types";
import { getExerciseById } from "../data/exerciseLibrary";

export type AdjustmentType = "short_time" | "low_energy" | "machine_only" | "bodyweight_only";

/**
 * Dynamically adjusts a planned gym session without abandoning Team Garradas progression principles.
 */
export function adjustSession(
  session: PlannedSession,
  type: AdjustmentType
): PlannedSession {
  if (session.isRestDay) return session;

  const adjusted: PlannedSession = JSON.parse(JSON.stringify(session));

  switch (type) {
    case "short_time": {
      // Condense session by retaining top 4 primary compound/core exercises and reducing sets to 2–3
      adjusted.estimatedDuration = 30;
      adjusted.title = `${session.title} (30-Min Express Gym)`;
      adjusted.exercises = adjusted.exercises.slice(0, 4).map((ex) => ({
        ...ex,
        sets: Math.min(ex.sets, 3),
        restSeconds: ex.mechanic === "isolation" ? 45 : 90
      }));
      break;
    }

    case "low_energy": {
      // Recovery day: drop 1 working set, strip high-intensity techniques, and add +15s rest
      adjusted.title = `${session.title} (Controlled Recovery)`;
      adjusted.exercises = adjusted.exercises.map((ex) => ({
        ...ex,
        sets: Math.max(2, ex.sets - 1),
        technique: "Controlled normal execution (deloaded intensity)",
        restSeconds: ex.restSeconds + 15
      }));
      break;
    }

    case "machine_only":
    case "bodyweight_only": {
      // Joint-friendly guided machine / cable gym focus
      adjusted.title = `${session.title} (Guided Machines & Cables)`;
      const fallbackMap: Record<string, { id: string; name: string; mechanic: "compound" | "isolation" }> = {
        chest: { id: "chest-press-machine", name: "Machine Chest Press", mechanic: "compound" },
        back: { id: "chest-supported-machine-row", name: "Chest-Supported Machine Row", mechanic: "compound" },
        shoulders: { id: "machine-reverse-fly", name: "Machine Reverse Fly / Lateral", mechanic: "isolation" },
        arms: { id: "tricep-pushdown", name: "Cable Tricep Pushdown", mechanic: "isolation" },
        legs: { id: "leg-press", name: "45° Leg Press", mechanic: "compound" },
        core: { id: "cable-crunch", name: "Cable Crunch", mechanic: "isolation" }
      };

      adjusted.exercises = adjusted.exercises.map((ex): PlannedExercise => {
        const master = getExerciseById(ex.exerciseId);
        const eq = master?.rawEquipment || "";
        if (eq.includes("machine") || eq.includes("cable") || eq.includes("leg_press") || eq.includes("leg_extension") || eq.includes("leg_curl") || eq.includes("pec_deck")) {
          return ex;
        }
        const swap = fallbackMap[ex.primaryMuscle] || fallbackMap.chest;
        const swapMaster = getExerciseById(swap.id);
        return {
          ...ex,
          exerciseId: swap.id,
          exerciseName: swap.name,
          mechanic: swap.mechanic,
          restSeconds: swap.mechanic === "compound" ? 105 : 55,
          equipmentNeeded: "fully_equipped_gym",
          image: swapMaster?.mainImage || swapMaster?.startImage || ex.image,
          startImage: swapMaster?.startImage || ex.startImage,
          peakImage: swapMaster?.peakImage || ex.peakImage,
          mainImage: swapMaster?.mainImage || ex.mainImage,
          instructions: swapMaster?.instructions || ex.instructions,
          safetyNote: "Guided machine/cable substitution to minimize joint stabilization stress."
        };
      });
      break;
    }
  }

  return adjusted;
}
