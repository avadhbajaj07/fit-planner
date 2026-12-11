import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedSupabaseUser, getSupabaseAdminClient } from "@/lib/billing/sandboxSecurity";
import { MEAL_DATABASE } from "@/lib/nutrition/database";

async function verifyAdminOnly(req: NextRequest) {
  const user = await getAuthenticatedSupabaseUser(req);
  if (!user) return { error: "Authentication required.", status: 401 as const };

  const admin = getSupabaseAdminClient();
  if (!admin) return { error: "Server database client unconfigured.", status: 500 as const };

  const { data: profile } = await admin
    .from("profiles")
    .select("role, email")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || profile.role !== "admin") {
    return { error: "Forbidden: administrator role required.", status: 403 as const };
  }

  return { user, profile, admin };
}

export async function GET(req: NextRequest) {
  const auth = await verifyAdminOnly(req);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { admin } = auth;

  const [
    { data: profiles },
    { data: workoutLogs },
    { data: exercises },
    { data: recipeOverrides },
    { data: appSettings }
  ] = await Promise.all([
    admin
      .from("profiles")
      .select("id, email, full_name, role, membership_status, membership_tier, created_at, updated_at")
      .order("created_at", { ascending: false })
      .limit(200),
    admin
      .from("workout_logs")
      .select("user_id, completed_at")
      .order("completed_at", { ascending: false })
      .limit(1000),
    admin
      .from("exercises")
      .select("id, name, difficulty, category, primary_muscles, review_status")
      .order("name", { ascending: true })
      .limit(100),
    admin.from("admin_recipe_overrides").select("*"),
    admin.from("app_settings").select("*").order("setting_key", { ascending: true })
  ]);

  const workoutCounts = new Map<string, { count: number; lastAt: string | null }>();
  for (const log of workoutLogs || []) {
    const prev = workoutCounts.get(log.user_id) || { count: 0, lastAt: null };
    prev.count += 1;
    if (!prev.lastAt || log.completed_at > prev.lastAt) prev.lastAt = log.completed_at;
    workoutCounts.set(log.user_id, prev);
  }

  const nowMs = Date.now();
  const sevenDaysAgoMs = nowMs - 7 * 86_400_000;
  const customers = (profiles || []).map((p: any) => {
    const activity = workoutCounts.get(p.id) || { count: 0, lastAt: null };
    return {
      ...p,
      workoutsLoggedCount: activity.count,
      lastWorkoutAt: activity.lastAt
    };
  });

  const customerStats = {
    totalRegistered: customers.length,
    activePaid: customers.filter((c) => c.membership_status === "active").length,
    expiredOrCancelled: customers.filter((c) =>
      c.membership_status === "expired" || c.membership_status === "cancelled"
    ).length,
    freeMembers: customers.filter((c) => c.membership_status === "free" || c.membership_status === "unconfigured").length,
    newLast7Days: customers.filter((c) => new Date(c.created_at).getTime() >= sevenDaysAgoMs).length,
    totalWorkoutsLogged: (workoutLogs || []).length
  };

  const overrideMap = new Map((recipeOverrides || []).map((r) => [r.recipe_id, r]));
  const recipes = MEAL_DATABASE.map((meal) => {
    const ov = overrideMap.get(meal.id);
    return {
      id: meal.id,
      name: meal.name,
      category: meal.category,
      calories: meal.calories,
      proteinG: meal.proteinG,
      isActive: ov ? ov.is_active : true,
      reviewStatus: ov ? ov.review_status : "approved",
      adminNotes: ov?.admin_notes || null
    };
  });

  return NextResponse.json(
    {
      customerStats,
      customers,
      exercises: exercises || [],
      recipes,
      appSettings: appSettings || []
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

const OperationActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("update_exercise_status"),
    exerciseId: z.string().min(1),
    reviewStatus: z.enum(["approved", "pending_review", "rejected"])
  }),
  z.object({
    action: z.literal("update_recipe_override"),
    recipeId: z.string().min(1),
    isActive: z.boolean(),
    reviewStatus: z.enum(["approved", "pending_review", "hidden"]),
    adminNotes: z.string().max(300).optional()
  }),
  z.object({
    action: z.literal("update_app_setting"),
    settingKey: z.string().min(1).max(64),
    valueJson: z.record(z.string(), z.unknown())
  })
]);

export async function POST(req: NextRequest) {
  const auth = await verifyAdminOnly(req);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { admin, user } = auth;

  const parsed = OperationActionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid admin operation." }, { status: 400 });
  }

  const data = parsed.data;
  const nowIso = new Date().toISOString();

  if (data.action === "update_exercise_status") {
    const { error } = await admin
      .from("exercises")
      .update({ review_status: data.reviewStatus, updated_at: nowIso })
      .eq("id", data.exerciseId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await admin.from("audit_events").insert({
      actor_id: user.id,
      event_type: "admin_exercise_updated",
      entity_type: "exercise",
      entity_id: data.exerciseId,
      metadata_json: { reviewStatus: data.reviewStatus }
    });
    return NextResponse.json({ ok: true });
  }

  if (data.action === "update_recipe_override") {
    const { error } = await admin.from("admin_recipe_overrides").upsert(
      {
        recipe_id: data.recipeId,
        is_active: data.isActive,
        review_status: data.reviewStatus,
        admin_notes: data.adminNotes ?? null,
        updated_by: user.id,
        updated_at: nowIso
      },
      { onConflict: "recipe_id" }
    );
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await admin.from("audit_events").insert({
      actor_id: user.id,
      event_type: "admin_recipe_updated",
      entity_type: "recipe",
      entity_id: data.recipeId,
      metadata_json: { isActive: data.isActive, reviewStatus: data.reviewStatus }
    });
    return NextResponse.json({ ok: true });
  }

  const { error } = await admin.from("app_settings").upsert(
    {
      setting_key: data.settingKey,
      value_json: data.valueJson,
      updated_by: user.id,
      updated_at: nowIso
    },
    { onConflict: "setting_key" }
  );
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await admin.from("audit_events").insert({
    actor_id: user.id,
    event_type: "admin_setting_updated",
    entity_type: "app_settings",
    entity_id: data.settingKey,
    metadata_json: { valueJson: data.valueJson }
  });
  return NextResponse.json({ ok: true });
}
