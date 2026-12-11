import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSupabaseUser, getSupabaseAdminClient } from "@/lib/billing/sandboxSecurity";

async function verifyCoachOrAdmin(req: NextRequest) {
  const user = await getAuthenticatedSupabaseUser(req);
  if (!user) return { error: "Authentication required.", status: 401 as const };

  const admin = getSupabaseAdminClient();
  if (!admin) return { error: "Server client unconfigured.", status: 500 as const };

  const { data: profile } = await admin
    .from("profiles")
    .select("role, email")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || (profile.role !== "admin" && profile.role !== "coach")) {
    return { error: "Forbidden: coach or administrator privileges required.", status: 403 as const };
  }

  return { user, profile, admin };
}

export async function GET(req: NextRequest) {
  const auth = await verifyCoachOrAdmin(req);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { admin } = auth;

  const [
    { data: reviews },
    { data: templates },
    { data: rewardRules },
    { data: subscriptions },
    { data: auditEvents },
    { count: totalMembers },
    { count: totalInvites },
    { count: qualifiedReferrals }
  ] = await Promise.all([
    admin.from("plan_review_requests").select("*").order("created_at", { ascending: false }).limit(50),
    admin.from("workout_templates").select("id, title, split, location, review_status, approved_at"),
    admin.from("referral_reward_rules").select("*").order("updated_at", { ascending: false }),
    admin.from("subscriptions").select("user_id, provider, is_sandbox, status, tier_months, current_period_end, updated_at").order("updated_at", { ascending: false }).limit(50),
    admin.from("audit_events").select("*").order("created_at", { ascending: false }).limit(50),
    admin.from("profiles").select("*", { count: "exact", head: true }),
    admin.from("referral_invitations").select("*", { count: "exact", head: true }),
    admin.from("referral_invitations").select("*", { count: "exact", head: true }).in("status", ["qualified", "reward_granted"])
  ]);

  return NextResponse.json({
    reviews: reviews || [],
    templates: templates || [],
    rewardRules: rewardRules || [],
    subscriptions: subscriptions || [],
    auditEvents: auditEvents || [],
    metrics: {
      totalMembers: totalMembers || 0,
      totalInvitations: totalInvites || 0,
      qualifiedReferrals: qualifiedReferrals || 0
    }
  });
}

export async function POST(req: NextRequest) {
  const auth = await verifyCoachOrAdmin(req);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { admin, user } = auth;

  const body = await req.json();
  const { action } = body;

  if (action === "approve_review") {
    const { reviewId, userId, planId, coachNotes } = body;
    const nowIso = new Date().toISOString();

    await admin
      .from("plan_review_requests")
      .update({
        status: "approved",
        coach_notes: coachNotes || "Approved by coach after safety evaluation.",
        reviewed_by: user.id,
        reviewed_at: nowIso
      })
      .eq("id", reviewId);

    if (planId) {
      await admin
        .from("member_workout_plans")
        .update({ status: "active", updated_at: nowIso })
        .eq("id", planId);

      await admin
        .from("workout_session_states")
        .update({ status: "not_started", updated_at: nowIso })
        .eq("plan_id", planId)
        .eq("status", "pending_review");
    }

    if (userId) {
      await admin.from("member_notifications").insert({
        user_id: userId,
        type: "plan_approved",
        title: "Coach Approved Your Modified Plan",
        body: coachNotes || "Your safety review is cleared. All training weeks are unlocked for progression.",
        action_url: "/app/plan"
      });
    }

    await admin.from("audit_events").insert({
      user_id: userId || null,
      actor_id: user.id,
      event_type: "coach_approved_review",
      entity_type: "plan_review_request",
      entity_id: reviewId,
      metadata_json: { planId }
    });

    return NextResponse.json({ ok: true });
  }

  if (action === "simulate_subscription_expiry") {
    // Admin-only staging time utility: expire a sandbox subscription safely
    if ((process.env.APP_ENV === "production" || process.env.NODE_ENV === "production") && process.env.ENABLE_SANDBOX_BILLING !== "true") {
      return NextResponse.json({ error: "Staging simulation is disabled in production." }, { status: 403 });
    }
    const { targetUserId } = body;
    const pastIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    await admin
      .from("subscriptions")
      .update({ status: "canceled", current_period_end: pastIso, updated_at: new Date().toISOString() })
      .eq("user_id", targetUserId)
      .eq("is_sandbox", true);

    await admin
      .from("profiles")
      .update({ membership_status: "expired" })
      .eq("id", targetUserId);

    await admin.from("member_notifications").insert({
      user_id: targetUserId,
      type: "subscription_expired",
      title: "Test Subscription Expired",
      body: "Your staging membership has reached its expiry date. Historical logs remain preserved; renew to unlock future workouts.",
      action_url: "/membership"
    });

    return NextResponse.json({ ok: true, simulatedStatus: "expired" });
  }

  if (action === "update_reward_rule") {
    const { ruleKey, title, rewardValue, isActive } = body;
    await admin
      .from("referral_reward_rules")
      .update({ title, reward_value: rewardValue, is_active: Boolean(isActive), updated_at: new Date().toISOString() })
      .eq("rule_key", ruleKey);

    await admin.from("audit_events").insert({
      actor_id: user.id,
      event_type: "reward_rule_updated",
      entity_type: "referral_reward_rule",
      entity_id: ruleKey,
      metadata_json: { title, rewardValue, isActive }
    });

    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown coach/admin action." }, { status: 400 });
}
