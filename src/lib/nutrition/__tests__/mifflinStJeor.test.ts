import { describe, it, expect } from "vitest";
import {
  calculateMifflinStJeorNutrition,
  evaluateDietAdjustment,
  activityFactorFromLevel
} from "../mifflinStJeor";

describe("Mifflin-St Jeor Nutrition Engine (mifflinstjeor.com/pt)", () => {
  it("computes exact Mifflin-St Jeor BMR and TDEE across activity factors 1.2–1.9", () => {
    const factors = [1.2, 1.375, 1.55, 1.725, 1.9] as const;
    for (const f of factors) {
      expect(activityFactorFromLevel(f)).toBe(f);
    }

    // Men: 10*80 + 6.25*180 - 5*30 + 5 = 800 + 1125 - 150 + 5 = 1780
    const maleRes = calculateMifflinStJeorNutrition({
      gender: "male",
      age: 30,
      heightCm: 180,
      weightKg: 80,
      activityLevel: 1.55,
      goal: "maintain"
    });
    expect(maleRes.bmr).toBe(1780);
    expect(maleRes.tdee).toBe(Math.round(1780 * 1.55));
    expect(maleRes.targetCalories).toBe(maleRes.tdee);
    expect(maleRes.proteinG).toBe(160); // 2.0 g/kg
    expect(maleRes.fatG).toBe(64); // 0.8 g/kg

    // Women: 10*60 + 6.25*165 - 5*28 - 161 = 600 + 1031.25 - 140 - 161 = 1330.25 -> 1330
    const femaleRes = calculateMifflinStJeorNutrition({
      gender: "female",
      age: 28,
      heightCm: 165,
      weightKg: 60,
      activityLevel: "lightly_active",
      goal: "lose_weight"
    });
    expect(femaleRes.bmr).toBe(1330);
    expect(femaleRes.activityFactor).toBe(1.375);
    expect(femaleRes.goalCalorieDelta).toBe(-300);
    expect(femaleRes.targetCalories).toBe(femaleRes.tdee - 300);
  });

  it("never auto-applies ±300 kcal changes and respects 14-day windows and adherence thresholds", () => {
    const shortWindow = evaluateDietAdjustment({
      goal: "lose_weight",
      weightHistory: [
        { date: "2026-11-01T00:00:00Z", weightKg: 80 },
        { date: "2026-11-05T00:00:00Z", weightKg: 80 }
      ],
      dietAdherencePct: 90,
      workoutAdherencePct: 90,
      currentTargetCalories: 2300,
      currentCarbsG: 260
    });
    expect(shortWindow.status).toBe("hold");
    expect(shortWindow.autoApplyAllowed).toBe(false);

    const lowAdherence = evaluateDietAdjustment({
      goal: "lose_weight",
      weightHistory: [
        { date: "2026-11-01T00:00:00Z", weightKg: 80 },
        { date: "2026-11-20T00:00:00Z", weightKg: 80 }
      ],
      dietAdherencePct: 50,
      workoutAdherencePct: 80,
      currentTargetCalories: 2300,
      currentCarbsG: 260
    });
    expect(lowAdherence.status).toBe("hold");

    const plateauCut = evaluateDietAdjustment({
      goal: "lose_weight",
      weightHistory: [
        { date: "2026-11-01T00:00:00Z", weightKg: 80 },
        { date: "2026-11-20T00:00:00Z", weightKg: 80 }
      ],
      dietAdherencePct: 92,
      workoutAdherencePct: 90,
      currentTargetCalories: 2300,
      currentCarbsG: 260
    });
    expect(plateauCut.status).toBe("adjust_recommended");
    expect(plateauCut.recommendedDeltaKcal).toBe(-300);
    expect(plateauCut.recommendedCarbDeltaG).toBe(-75);
    expect(plateauCut.autoApplyAllowed).toBe(false);
  });
});
