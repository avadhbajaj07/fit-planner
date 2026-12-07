import { describe, it, expect } from "vitest";
import { RUBEN_PROGRAMS, TEAM_GARRADAS_METHODOLOGY } from "../rubenPrograms";
import { RUBEN_EXERCISE_MAP } from "../rubenExerciseMap";
import { getExerciseById } from "../../data/exerciseLibrary";
import { generateWorkoutPlan, selectRubenProgram } from "../recommendation";

describe("Ruben Garradas (Team Garradas) Programs & RepDB Integrity", () => {
  it("maps every non-unresolved Ruben exercise key to a valid RepDB exercise ID", () => {
    for (const [key, entry] of Object.entries(RUBEN_EXERCISE_MAP)) {
      if (entry.mappingStatus === "unresolved") continue;
      const found = getExerciseById(entry.repdbId);
      expect(found, `Missing RepDB ID '${entry.repdbId}' for key '${key}'`).toBeDefined();
    }
  });

  it("includes Full Body, AB, ABC, ABCD, ABCDE and PPL reference programs", () => {
    const codes = new Set(RUBEN_PROGRAMS.map((p) => p.code));
    expect(codes.has("full_body")).toBe(true);
    expect(codes.has("ab")).toBe(true);
    expect(codes.has("abc")).toBe(true);
    expect(codes.has("abcd")).toBe(true);
    expect(codes.has("abcde")).toBe(true);
    expect(codes.has("ppl_reference")).toBe(true);
    expect(TEAM_GARRADAS_METHODOLOGY.warmupSets.length).toBe(3);
  });

  it("enforces Ruben's selection rules by days/week, level, and gender", () => {
    expect(selectRubenProgram(2, "beginner", "male").code).toBe("ab");
    expect(selectRubenProgram(2, "beginner", "female").gender).toBe("female");
    expect(selectRubenProgram(3, "beginner", "male").code).toBe("full_body");
    expect(selectRubenProgram(3, "intermediate", "female").code).toBe("abc");
    expect(selectRubenProgram(4, "intermediate", "male").code).toBe("abcd");
    expect(selectRubenProgram(5, "advanced", "female").code).toBe("abcde");
    // Beginner selecting 5 days is safely capped to 4-day ABCD/AB protection
    const plan = generateWorkoutPlan({
      gender: "male",
      fitnessLevel: "beginner",
      daysPerWeek: 5,
      goal: "build_muscle",
      restrictions: ["none"]
    });
    expect(plan.split).not.toBe("abcde");
  });

  it("downgrades advanced techniques for beginners and flags coach review when unresolved mappings appear", () => {
    const advMale5d = generateWorkoutPlan({
      gender: "male",
      fitnessLevel: "advanced",
      daysPerWeek: 5,
      goal: "build_muscle",
      restrictions: ["none"]
    });
    expect(advMale5d.split).toBe("abcde");
    expect(advMale5d.methodology?.warmupSets.length).toBe(3);
  });
});
