import { promises as fs } from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSupabaseUser, getSupabaseAdminClient } from "@/lib/billing/sandboxSecurity";

export async function GET(req: NextRequest) {
  const user = await getAuthenticatedSupabaseUser(req);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Server client unconfigured." }, { status: 500 });
  }

  const [
    { data: profile },
    { data: assessment },
    { data: versions },
    { data: plans },
    { data: logs },
    { data: measurements },
    { data: photos },
    { data: nutritionPrefs },
    { data: subscription },
    { data: referrals },
    { data: notifications }
  ] = await Promise.all([
    admin.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    admin.from("member_assessments").select("*").eq("user_id", user.id).maybeSingle(),
    admin.from("member_assessment_versions").select("*").eq("user_id", user.id).order("version_number", { ascending: false }),
    admin.from("member_workout_plans").select("*").eq("user_id", user.id),
    admin.from("workout_logs").select("*").eq("user_id", user.id).order("completed_at", { ascending: false }),
    admin.from("body_measurements").select("*").eq("user_id", user.id).order("recorded_at", { ascending: false }),
    admin.from("progress_photos").select("id, angle, program_week, milestone, note, taken_at, created_at").eq("user_id", user.id),
    admin.from("member_nutrition_preferences").select("*").eq("user_id", user.id).maybeSingle(),
    admin.from("subscriptions").select("*").eq("user_id", user.id).maybeSingle(),
    admin.from("referral_invitations").select("id, status, created_at").eq("referrer_id", user.id),
    admin.from("member_notifications").select("*").eq("user_id", user.id).order("created_at", { ascending: false })
  ]);

  return NextResponse.json({
    exportedAt: new Date().toISOString(),
    legalBasis: "GDPR Article 20 / Swiss FADP Data Portability",
    profile,
    assessment,
    assessmentVersions: versions || [],
    workoutPlans: plans || [],
    workoutLogs: logs || [],
    bodyMeasurements: measurements || [],
    progressPhotos: photos || [],
    nutritionPreferences: nutritionPrefs,
    subscription,
    referrals: referrals || [],
    notifications: notifications || []
  });
}

export async function DELETE(req: NextRequest) {
  const user = await getAuthenticatedSupabaseUser(req);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Server client unconfigured." }, { status: 500 });
  }

  try {
    // 1. Delete user's private progress photos & avatar from local disk storage
    const storageRoot = process.env.UPLOAD_STORAGE_DIR || path.join(process.cwd(), ".shaperadar_uploads");
    for (const bucket of ["progress-photos", "avatars"]) {
      const userDir = path.join(storageRoot, bucket, user.id);
      await fs.rm(userDir, { recursive: true, force: true }).catch(() => undefined);
    }

    // 2. Record erasure audit event (anonymized)
    await admin.from("audit_events").insert({
      event_type: "gdpr_account_erased",
      entity_type: "user",
      entity_id: user.id,
      metadata_json: { erasedAt: new Date().toISOString() }
    });

    // 3. Delete auth tokens and profile (and clear cookies)
    await admin.from("auth_tokens").delete().eq("user_id", user.id);
    const { error: delErr } = await admin.from("profiles").delete().eq("id", user.id);
    if (delErr) {
      return NextResponse.json({ error: delErr.message }, { status: 500 });
    }

    const res = NextResponse.json({ deleted: true });
    res.cookies.set("sr_session", "", { path: "/", maxAge: 0 });
    res.cookies.set("fit_planner_session", "", { path: "/", maxAge: 0 });
    return res;
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to delete account." }, { status: 500 });
  }
}
