import {
  AssessmentAnswers,
  FitnessLevel,
  Gender,
  GeneratedPlan,
  Goal,
  MuscleGroup,
  PlannedExercise,
  PlannedSession,
  RestrictionType,
  WorkoutSplit
} from "./types";
import { getExerciseById } from "../data/exerciseLibrary";
import { normalizeMethodologyGoal } from "../nutrition/mifflinStJeor";
import {
  RUBEN_PROGRAMS,
  TEAM_GARRADAS_METHODOLOGY,
  type RubenDivisionCode,
  type RubenProgramDefinition,
  type RubenProgramExercise
} from "./rubenPrograms";

const ADVANCED_TECHNIQUE_PATTERN =
  /drop|rest-pause|eccentric|pyramid|bi-set|tri-set|set 21|failure|slow negative/i;

function isBeginnerLevel(level?: FitnessLevel): boolean {
  return level === "complete_beginner" || level === "beginner";
}

function getEffectiveDaysPerWeek(days: number, level: FitnessLevel): number {
  const clamped = Math.min(Math.max(Math.round(days || 3), 2), 5);
  // Protect beginners from overtraining on 5-day advanced splits
  if (isBeginnerLevel(level) && clamped >= 5) return 4;
  return clamped;
}

/**
 * Determines Team Garradas split deterministically from weekly frequency, experience, and optional program choice:
 * - AB: 2 days (Beginner; also supports 4-day Beginner A/B rotation)
 * - Full Body: 3 days (Beginner & Intermediate option)
 * - ABC: 3 days (Intermediate)
 * - Push / Pull / Legs: 3 days (Reference / Advanced)
 * - ABCD: 4 days (Intermediate & Advanced)
 * - ABCDE: 5 days (Advanced)
 */
export function determineSplit(
  daysPerWeek = 3,
  fitnessLevel: FitnessLevel | string = "beginner",
  preferredProgramCode?: RubenDivisionCode
): WorkoutSplit {
  const level = (fitnessLevel || "beginner") as FitnessLevel;
  const days = Math.min(Math.max(Math.round(daysPerWeek || 3), 2), 6);

  if (preferredProgramCode === "ppl_reference") return "push_pull_legs";
  if (preferredProgramCode === "full_body" && days === 3 && level !== "advanced") return "full_body";
  if (preferredProgramCode === "abc" && days === 3 && !isBeginnerLevel(level)) return "abc";

  if (days === 2) return "ab";
  if (days === 3) {
    if (isBeginnerLevel(level)) return "full_body";
    if (level === "intermediate") return "abc";
    return "push_pull_legs";
  }
  if (days === 4) {
    return isBeginnerLevel(level) ? "ab" : "abcd";
  }
  if (level === "advanced") return "abcde";
  if (level === "intermediate") return "abcd";
  return "ab";
}

export function selectRubenProgram(
  daysPerWeek: number,
  fitnessLevel: FitnessLevel = "beginner",
  gender: Gender = "male",
  preferredProgramCode?: RubenDivisionCode
): RubenProgramDefinition {
  const split = determineSplit(daysPerWeek, fitnessLevel, preferredProgramCode);
  const preferFemale = gender === "female";

  const pickByCode = (code: RubenDivisionCode): RubenProgramDefinition => {
    const matches = RUBEN_PROGRAMS.filter((p) => p.code === code);
    if (preferFemale) {
      return matches.find((p) => p.gender === "female") || matches.find((p) => p.gender === "unisex") || matches[0];
    }
    return matches.find((p) => p.gender === "male") || matches.find((p) => p.gender === "unisex") || matches[0];
  };

  switch (split) {
    case "ab":
      return pickByCode("ab");
    case "full_body":
      return pickByCode("full_body");
    case "abc":
      return pickByCode("abc");
    case "abcd":
      return pickByCode("abcd");
    case "abcde":
      return pickByCode("abcde");
    case "push_pull_legs":
    default:
      return RUBEN_PROGRAMS.find((p) => p.id === "ruben_ppl_reference_3d") || pickByCode("abc");
  }
}

export function calculateExerciseCount(durationMinutes = 55): number {
  if (durationMinutes <= 30) return 5;
  if (durationMinutes <= 45) return 6;
  return 8;
}

/**
 * Enriches a PlannedExercise with licensed RepDB WebP illustrations, instructions, and attribution.
 */
export function enrichWithRepDb(ex: PlannedExercise): PlannedExercise {
  const master = getExerciseById(ex.exerciseId);
  if (!master) {
    return {
      ...ex,
      image: "/images/flat/chest-press-machine-start.webp",
      attribution: "Exercise data by RepDB (repdb.co)"
    };
  }
  return {
    ...ex,
    image: master.mainImage || master.startImage || master.peakImage,
    startImage: master.startImage,
    peakImage: master.peakImage,
    mainImage: master.mainImage,
    instructions: ex.instructions?.length ? ex.instructions : master.instructions,
    attribution: master.attribution || "Exercise data by RepDB (repdb.co)"
  };
}

interface RestrictionSubstitution {
  repdbId: string;
  englishName: string;
  mechanic: "compound" | "isolation";
  safetyNote: string;
}

const BACK_SAFE_SWAPS: Record<string, RestrictionSubstitution> = {
  squat: {
    repdbId: "leg-press",
    englishName: "45° Leg Press (Back-Supported)",
    mechanic: "compound",
    safetyNote: "Replaces axial barbell squat for lower-back protection; keep lower spine flat against pad."
  },
  deadlift: {
    repdbId: "barbell-glute-bridge",
    englishName: "Glute Bridge / Supported Hip Thrust",
    mechanic: "compound",
    safetyNote: "Substituted for conventional deadlift due to back limitation; flag for coach form review."
  },
  "stiff-leg-deadlift": {
    repdbId: "seated-leg-curl",
    englishName: "Seated Leg Curl",
    mechanic: "isolation",
    safetyNote: "Replaces loaded spinal hinge with machine hamstring isolation."
  },
  "dumbbell-romanian-deadlift": {
    repdbId: "leg-curl",
    englishName: "Lying Leg Curl",
    mechanic: "isolation",
    safetyNote: "Replaces dumbbell hinge due to lower-back restriction."
  },
  "barbell-row": {
    repdbId: "chest-supported-machine-row",
    englishName: "Chest-Supported Machine Row",
    mechanic: "compound",
    safetyNote: "Replaces unsupported bent-over row to offload lumbar spine."
  },
  "good-morning": {
    repdbId: "seated-leg-curl",
    englishName: "Seated Leg Curl",
    mechanic: "isolation",
    safetyNote: "High spinal shear exercise removed for back safety."
  }
};

const KNEE_SAFE_SWAPS: Record<string, RestrictionSubstitution> = {
  squat: {
    repdbId: "hip-thrust",
    englishName: "Barbell / Machine Hip Thrust",
    mechanic: "compound",
    safetyNote: "Replaces deep knee flexion squat to protect knee joint; requires coach clearance."
  },
  "bulgarian-split-squat": {
    repdbId: "hip-abduction",
    englishName: "Machine Hip Abduction",
    mechanic: "isolation",
    safetyNote: "Replaces unilateral knee lunge with zero-shear glute machine work."
  },
  "db-lunge": {
    repdbId: "barbell-glute-bridge",
    englishName: "Glute Bridge",
    mechanic: "compound",
    safetyNote: "Replaces lunges to reduce patellar tendon load."
  },
  "barbell-lunge": {
    repdbId: "barbell-glute-bridge",
    englishName: "Glute Bridge",
    mechanic: "compound",
    safetyNote: "Replaces barbell lunges due to reported knee restriction."
  },
  "smith-machine-split-squat": {
    repdbId: "hip-abduction",
    englishName: "Machine Hip Abduction",
    mechanic: "isolation",
    safetyNote: "Replaces split squat for knee protection."
  },
  "hack-squat": {
    repdbId: "seated-leg-curl",
    englishName: "Seated Leg Curl",
    mechanic: "isolation",
    safetyNote: "Replaces heavy hack squat due to knee restriction."
  },
  "leg-extension": {
    repdbId: "seated-leg-curl",
    englishName: "Seated Leg Curl (Hamstring Stabilization)",
    mechanic: "isolation",
    safetyNote: "Substituted full leg extension to minimize anterior knee shear."
  }
};

const SHOULDER_SAFE_SWAPS: Record<string, RestrictionSubstitution> = {
  ohp: {
    repdbId: "chest-press-machine",
    englishName: "Neutral-Grip Machine Chest Press",
    mechanic: "compound",
    safetyNote: "Replaces overhead barbell press to protect glenohumeral joint."
  },
  "dumbbell-shoulder-press": {
    repdbId: "cable-external-rotation",
    englishName: "Cable External Rotation + Light Lateral Control",
    mechanic: "isolation",
    safetyNote: "Swapped overhead press for scapular stability due to shoulder limitation."
  },
  "seated-smith-machine-shoulder-press": {
    repdbId: "cable-external-rotation",
    englishName: "Cable Shoulder External Rotation",
    mechanic: "isolation",
    safetyNote: "Removed fixed-path overhead pressing for shoulder safety."
  },
  dips: {
    repdbId: "tricep-pushdown",
    englishName: "Cable Triceps Pushdown",
    mechanic: "isolation",
    safetyNote: "Replaces deep shoulder-extension dips with elbow-only cable pushdown."
  },
  "decline-bench-press-barbell": {
    repdbId: "chest-press-machine",
    englishName: "Neutral-Grip Machine Chest Press",
    mechanic: "compound",
    safetyNote: "Replaces decline barbell press with guided neutral machine path."
  }
};

function adaptExerciseForMember(
  src: RubenProgramExercise,
  level: FitnessLevel,
  restrictions: RestrictionType[],
  reviewReasons: Set<string>
): PlannedExercise {
  const activeRestrictions = restrictions.filter((r) => r !== "none");
  let repdbId = src.repdbId;
  let englishName = src.englishName;
  let mechanic = src.mechanic;
  let safetyNote: string | undefined;

  for (const r of activeRestrictions) {
    const swapMap =
      r === "back" ? BACK_SAFE_SWAPS : r === "knee" ? KNEE_SAFE_SWAPS : r === "shoulder" ? SHOULDER_SAFE_SWAPS : null;
    if (swapMap && swapMap[repdbId]) {
      const sub = swapMap[repdbId];
      reviewReasons.add(`Substituted "${src.englishName}" due to reported ${r} limitation — coach review recommended.`);
      repdbId = sub.repdbId;
      englishName = sub.englishName;
      mechanic = sub.mechanic;
      safetyNote = sub.safetyNote;
      break;
    }
  }

  if (activeRestrictions.length > 0 && !safetyNote) {
    const master = getExerciseById(repdbId);
    if (master && activeRestrictions.some((r) => master.contraindications.includes(r))) {
      safetyNote = `Coach review recommended for ${activeRestrictions.join("/")} sensitivity: reduce load 20% and limit painful range of motion.`;
      reviewReasons.add(`Monitor "${englishName}" for reported ${activeRestrictions.join("/")} restriction.`);
    }
  }

  if (src.mappingStatus === "unresolved") {
    reviewReasons.add(`Verify regional exercise mapping "${src.originalNamePt}" -> "${englishName}" during coach check.`);
  }

  // Gate advanced techniques strictly by experience (beginners stay on controlled normal technique)
  let technique = src.technique;
  let techniqueDowngradedFrom: string | undefined;
  if (isBeginnerLevel(level) && ADVANCED_TECHNIQUE_PATTERN.test(technique)) {
    techniqueDowngradedFrom = technique;
    technique = "Controlled normal execution (technique foundation)";
  }

  // Team Garradas exact rest rule: Compound 90–120s (105s), Isolation 45–60s (55s)
  const restSeconds = mechanic === "compound" ? 105 : 55;
  const master = getExerciseById(repdbId);

  const planned: PlannedExercise = {
    exerciseId: repdbId,
    exerciseName: englishName,
    originalNamePt: src.originalNamePt,
    sets: src.sets,
    reps: src.reps,
    loadPercent: src.loadPercent,
    technique,
    techniqueDowngradedFrom,
    mechanic,
    restSeconds,
    primaryMuscle: (master?.primaryMuscles[0] || src.primaryMuscle) as MuscleGroup,
    equipmentNeeded: "fully_equipped_gym",
    safetyNote: safetyNote || master?.safetyNotes,
    instructions: master?.instructions,
    alternatives: master?.alternativeExerciseIds || [],
    mappingStatus: src.mappingStatus
  };

  return enrichWithRepDb(planned);
}

/**
 * Pure deterministic Team Garradas gym-only recommendation engine.
 * Preserves Ruben's exact exercise order, sets, reps, load %, techniques, and Male/Female splits.
 */
export function generateWorkoutPlan(input: AssessmentAnswers): GeneratedPlan {
  const goal: Goal = normalizeMethodologyGoal(input.goal);
  const fitnessLevel: FitnessLevel = input.fitnessLevel || "beginner";
  const gender: Gender = input.gender || "male";
  const daysPerWeek = getEffectiveDaysPerWeek(input.daysPerWeek || 3, fitnessLevel);
  const duration = input.durationMinutes || 60;
  const restrictions: RestrictionType[] =
    input.restrictions && input.restrictions.length > 0 ? input.restrictions : ["none"];
  const hasActiveRestrictions = restrictions.some((r) => r !== "none");

  const selectedProgram = selectRubenProgram(
    daysPerWeek,
    fitnessLevel,
    gender,
    input.preferredProgramCode
  );
  const reviewReasons = new Set<string>();

  if (hasActiveRestrictions) {
    reviewReasons.add(
      `Reported physical limitation(s): ${restrictions.filter((r) => r !== "none").join(", ")}.`
    );
  }
  if (input.daysPerWeek && input.daysPerWeek >= 5 && isBeginnerLevel(fitnessLevel)) {
    reviewReasons.add("Beginner requested 5+ days/week — capped to beginner-safe AB rotation with recovery days.");
  }

  const dayNames = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const trainingDayIndices =
    daysPerWeek === 2
      ? [0, 3] // Mon, Thu (2d AB)
      : daysPerWeek === 3
      ? [0, 2, 4] // Mon, Wed, Fri (Full Body / ABC / PPL)
      : daysPerWeek === 4
      ? [0, 1, 3, 4] // Mon, Tue, Thu, Fri (ABCD or Beginner AB x2)
      : [0, 1, 2, 3, 4]; // Mon–Fri (ABCDE 5d)

  const weeklySessions: PlannedSession[] = [];
  let sessionCursor = 0;

  for (let dayIdx = 0; dayIdx < 7; dayIdx++) {
    const dayName = dayNames[dayIdx];
    if (!trainingDayIndices.includes(dayIdx)) {
      weeklySessions.push({
        id: `session_day_${dayIdx + 1}`,
        dayNumber: dayIdx + 1,
        dayName,
        title: "Rest & Active Recovery (Optional Light Walk / Mobility)",
        focusMuscles: [],
        estimatedDuration: 0,
        isRestDay: true,
        warmupMinutes: 0,
        exercises: []
      });
      continue;
    }

    const templateSession = selectedProgram.sessions[sessionCursor % selectedProgram.sessions.length];
    sessionCursor++;

    const adaptedExercises = templateSession.exercises.map((src) =>
      adaptExerciseForMember(src, fitnessLevel, restrictions, reviewReasons)
    );

    const focusMuscles = Array.from(
      new Set(adaptedExercises.map((e) => e.primaryMuscle))
    ) as MuscleGroup[];

    weeklySessions.push({
      id: `session_day_${dayIdx + 1}`,
      dayNumber: dayIdx + 1,
      dayName,
      title: templateSession.dayLabel,
      focusMuscles,
      estimatedDuration: duration,
      isRestDay: false,
      warmupMinutes: 10,
      warmupGuidance: [
        TEAM_GARRADAS_METHODOLOGY.preWorkoutCardio,
        TEAM_GARRADAS_METHODOLOGY.jointMobility,
        ...TEAM_GARRADAS_METHODOLOGY.warmupSets
      ],
      postWorkoutGuidance: TEAM_GARRADAS_METHODOLOGY.postWorkoutGuidance,
      exercises: adaptedExercises
    });
  }

  const requiresCoachReview = reviewReasons.size > 0;
  const rationale: string[] = [
    `Selected ${selectedProgram.title} strictly following Team Garradas gym methodology (${daysPerWeek} days/week, ${fitnessLevel.replace(/_/g, " ")}, ${gender === "female" ? "Female" : "Male"} program variation).`,
    "Exercise order, sets, repetition brackets, load percentages, and execution techniques are preserved from Ruben Garradas's approved plan.",
    `${TEAM_GARRADAS_METHODOLOGY.compoundRestLabel} | ${TEAM_GARRADAS_METHODOLOGY.isolationRestLabel}.`,
    TEAM_GARRADAS_METHODOLOGY.progressionRule
  ];

  if (goal === "lose_weight") {
    rationale.push("Paired with Mifflin-St Jeor Weight Loss target (TDEE − 300 kcal, 2 g/kg protein, 0.8 g/kg fat).");
  } else if (goal === "build_muscle") {
    rationale.push("Paired with Mifflin-St Jeor Muscle Gain target (TDEE + 300 kcal, 2 g/kg protein, 0.8 g/kg fat).");
  } else {
    rationale.push("Paired with Mifflin-St Jeor Maintenance target (TDEE, 2 g/kg protein, 0.8 g/kg fat).");
  }

  if (isBeginnerLevel(fitnessLevel)) {
    rationale.push("Advanced techniques (drop sets, rest-pause, slow negatives) are restricted at beginner level to prioritize form mastery.");
  }

  const safetyNotice = requiresCoachReview
    ? `Safety & Coach Review Notice: ${Array.from(reviewReasons).join(" ")} Please consult a qualified coach or physician before loading restricted joints.`
    : undefined;

  return {
    id: `plan_tg_${Date.now().toString(36)}`,
    createdAt: new Date().toISOString(),
    programId: selectedProgram.id,
    programCode: selectedProgram.code,
    goal,
    fitnessLevel,
    split: determineSplit(daysPerWeek, fitnessLevel, input.preferredProgramCode),
    daysPerWeek,
    durationMinutes: duration,
    isRestrictedMode: hasActiveRestrictions,
    requiresCoachReview,
    reviewReasons: Array.from(reviewReasons),
    safetyNotice,
    methodology: {
      preWorkoutCardio: TEAM_GARRADAS_METHODOLOGY.preWorkoutCardio,
      jointMobility: TEAM_GARRADAS_METHODOLOGY.jointMobility,
      warmupSets: [...TEAM_GARRADAS_METHODOLOGY.warmupSets],
      progressionRule: TEAM_GARRADAS_METHODOLOGY.progressionRule,
      compoundRestLabel: TEAM_GARRADAS_METHODOLOGY.compoundRestLabel,
      isolationRestLabel: TEAM_GARRADAS_METHODOLOGY.isolationRestLabel,
      postWorkoutGuidance: TEAM_GARRADAS_METHODOLOGY.postWorkoutGuidance
    },
    rationale,
    weeklySessions
  };
}
