import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSupabaseUser, getSupabaseAdminClient } from "@/lib/billing/sandboxSecurity";
import { analyzeAssessmentChangeImpact } from "@/lib/member/assessmentLabels";
import { generateWorkoutPlan } from "@/lib/engine/recommendation";
import { deriveProgramLengthWeeks } from "@/lib/member/progressionService";

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedSupabaseUser(req);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Server client unconfigured." }, { status: 500 });
  }

  try {
    const { prevAnswers, nextAnswers } = await req.json();
    const impact = analyzeAssessmentChangeImpact(prevAnswers || {}, nextAnswers || {});

    if (impact.changedFields.length === 0) {
      return NextResponse.json({ updated: false, impact });
    }

    // 1. Determine next version number
    const { data: latestVersion } = await admin
      .from("member_assessment_versions")
      .select("version_number")
      .eq("user_id", user.id)
      .order("version_number", { ascending: false })
      .limit(1)
      .maybeSingle();

    const nextVerNum = (latestVersion?.version_number || 1) + 1;

    // 2. Preserve previous answers if version 1 didn't exist yet
    if (!latestVersion && prevAnswers) {
      await admin.from("member_assessment_versions").insert({
        user_id: user.id,
        version_number: 1,
        answers_json: prevAnswers,
        change_summary: "Initial baseline assessment",
        affects_eligibility: false,
        requires_professional_review: false,
        review_status: "approved"
      });
    }

    // 3. Insert new assessment version row
    await admin.from("member_assessment_versions").insert({
      user_id: user.id,
      version_number: nextVerNum,
      answers_json: nextAnswers,
      change_summary: impact.summary,
      affects_eligibility: impact.affectsWorkoutPlan,
      requires_professional_review: impact.requiresProfessionalReview,
      review_status: impact.requiresProfessionalReview ? "pending_review" : "approved"
    });

    // Normalize answers to Team Garradas gym-only methodology
    const normalizedGoal =
      nextAnswers.goal === "lose_weight"
        ? "lose_weight"
        : nextAnswers.goal === "maintain" || nextAnswers.goal === "improve_fitness"
        ? "maintain"
        : "build_muscle";

    const cleanNextAnswers = {
      ...nextAnswers,
      goal: normalizedGoal,
      location: "gym" as const,
      equipment: ["fully_equipped_gym"] as any,
      muscleFocus: [],
      daysPerWeek: Math.min(5, Math.max(2, Number(nextAnswers.daysPerWeek) || 3))
    };

    // 4. Upsert current assessment
    await admin.from("member_assessments").upsert(
      {
        user_id: user.id,
        version: `3.${nextVerNum}`,
        is_completed: true,
        gender: cleanNextAnswers.gender || "male",
        age: cleanNextAnswers.age || 28,
        age_bracket: cleanNextAnswers.ageBracket || "18_29",
        goal: cleanNextAnswers.goal,
        fitness_level: cleanNextAnswers.fitnessLevel || "beginner",
        height_cm: cleanNextAnswers.heightCm,
        weight_kg: cleanNextAnswers.weightKg,
        target_weight_kg: cleanNextAnswers.targetWeightKg,
        location: "gym",
        equipment: ["fully_equipped_gym"],
        days_per_week: cleanNextAnswers.daysPerWeek,
        duration_minutes: cleanNextAnswers.durationMinutes || 60,
        restrictions: cleanNextAnswers.restrictions || ["none"],
        diet_type: cleanNextAnswers.dietType || "flexible",
        muscle_focus: [],
        raw_answers_json: cleanNextAnswers,
        updated_at: new Date().toISOString()
      },
      { onConflict: "user_id" }
    );

    let newPlanId: string | null = null;

    // 5. Re-evaluate workout plan without deleting historical workout_logs
    if (impact.affectsWorkoutPlan) {
      const { data: activePlan } = await admin
        .from("member_workout_plans")
        .select("id, current_week")
        .eq("user_id", user.id)
        .eq("is_active", true)
        .maybeSingle();

      // Archive previous active plan (logs remain permanently tied to workout_logs.plan_id)
      if (activePlan) {
        await admin
          .from("member_workout_plans")
          .update({ is_active: false, status: "archived", updated_at: new Date().toISOString() })
          .eq("id", activePlan.id);
      }

      const regenerated = generateWorkoutPlan(nextAnswers);
      const totalWeeks = deriveProgramLengthWeeks(nextAnswers);
      const preservedWeek = Math.min(activePlan?.current_week || 1, totalWeeks);
      newPlanId = regenerated.id;

      await admin.from("member_workout_plans").insert({
        id: regenerated.id,
        user_id: user.id,
        goal: regenerated.goal,
        fitness_level: regenerated.fitnessLevel,
        split: regenerated.split,
        days_per_week: regenerated.daysPerWeek,
        duration_minutes: regenerated.durationMinutes,
        is_restricted_mode: regenerated.isRestrictedMode,
        safety_notice: regenerated.safetyNotice || null,
        rationale: regenerated.rationale,
        weekly_sessions_json: regenerated.weeklySessions,
        total_weeks: totalWeeks,
        current_week: preservedWeek,
        status: impact.requiresProfessionalReview ? "pending_review" : "active",
        is_active: true
      });

      const weekRows = Array.from({ length: totalWeeks }).map((_, i) => {
        const wk = i + 1;
        return {
          user_id: user.id,
          plan_id: regenerated.id,
          week_number: wk,
          status: wk < preservedWeek ? "completed" : wk === preservedWeek ? "current" : "locked",
          sessions_json: regenerated.weeklySessions,
          unlocked_at: wk <= preservedWeek ? new Date().toISOString() : null
        };
      });
      await admin.from("workout_program_weeks").insert(weekRows);

      await admin.from("workout_session_states").insert(
        regenerated.weeklySessions.map((sess, idx) => ({
          user_id: user.id,
          plan_id: regenerated.id,
          week_number: preservedWeek,
          session_id: sess.id,
          scheduled_day_index: idx,
          status: sess.isRestDay
            ? "recovery"
            : impact.requiresProfessionalReview
            ? "pending_review"
            : "not_started",
          total_exercises: sess.exercises?.length || 0
        }))
      );
    }

    // 6. Create Coach/Admin Plan Review Request if new safety/injury flags were reported
    if (impact.requiresProfessionalReview) {
      await admin.from("plan_review_requests").insert({
        user_id: user.id,
        plan_id: newPlanId,
        trigger_reason: impact.summary,
        safety_flags: impact.safetyFlags,
        status: "pending"
      });

      await admin.from("member_notifications").insert({
        user_id: user.id,
        type: "plan_requires_attention",
        title: "Plan Queued for Safety Review",
        body: "Because you reported a new physical limitation or injury, affected sessions require coach clearance before unlocking progression.",
        action_url: "/app/plan"
      });
    } else if (impact.affectsWorkoutPlan) {
      await admin.from("member_notifications").insert({
        user_id: user.id,
        type: "plan_updated",
        title: "Training Plan Updated",
        body: "Your updated equipment and schedule preferences have been applied while keeping all past workout logs intact.",
        action_url: "/app/plan"
      });
    }

    await admin.from("audit_events").insert({
      user_id: user.id,
      actor_id: user.id,
      event_type: "assessment_preferences_updated",
      entity_type: "assessment",
      metadata_json: impact
    });

    return NextResponse.json({ updated: true, version: nextVerNum, impact, newPlanId });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to update preferences." }, { status: 500 });
  }
}
