import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSupabaseUser, getSupabaseAdminClient } from "@/lib/billing/sandboxSecurity";

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedSupabaseUser(req);
  if (!user || !user.email) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Server client unconfigured." }, { status: 500 });
  }

  const { referralCode } = await req.json();
  const cleanCode = String(referralCode || "").trim().toUpperCase();
  if (!cleanCode) {
    return NextResponse.json({ error: "Referral code is required." }, { status: 400 });
  }

  // 1. Check if current user already has attribution (duplicate prevention)
  const { data: currentProfile } = await admin
    .from("profiles")
    .select("id, referral_code, referred_by")
    .eq("id", user.id)
    .maybeSingle();

  if (currentProfile?.referred_by) {
    return NextResponse.json({ attributed: false, reason: "User already attributed." }, { status: 409 });
  }

  // 2. Find referrer by code
  const { data: referrer } = await admin
    .from("profiles")
    .select("id, email, referral_code")
    .eq("referral_code", cleanCode)
    .maybeSingle();

  if (!referrer) {
    return NextResponse.json({ attributed: false, error: "Invalid referral code." }, { status: 404 });
  }

  // 3. Prevent self-referral
  if (referrer.id === user.id || referrer.email?.toLowerCase() === user.email.toLowerCase()) {
    await admin.from("audit_events").insert({
      user_id: user.id,
      actor_id: user.id,
      event_type: "referral_self_rejected",
      entity_type: "referral",
      metadata_json: { referralCode: cleanCode }
    });
    return NextResponse.json({ attributed: false, error: "Self-referrals are not permitted." }, { status: 400 });
  }

  // 4. Verify invitee's email verification state before granting qualified reward
  const isVerified = Boolean(user.email_confirmed_at || user.confirmed_at);
  const nextInviteStatus = isVerified ? "qualified" : "registered";

  // 5. Link referred_by on invitee profile
  await admin.from("profiles").update({ referred_by: referrer.id }).eq("id", user.id);

  // 6. Upsert referral invitation record
  const { data: existingInv } = await admin
    .from("referral_invitations")
    .select("id")
    .eq("referrer_id", referrer.id)
    .eq("invitee_email", user.email.toLowerCase())
    .maybeSingle();

  let invitationId = existingInv?.id;
  if (invitationId) {
    await admin
      .from("referral_invitations")
      .update({
        status: nextInviteStatus,
        invitee_user_id: user.id,
        updated_at: new Date().toISOString()
      })
      .eq("id", invitationId);
  } else {
    const { data: insertedInv } = await admin
      .from("referral_invitations")
      .insert({
        referrer_id: referrer.id,
        invitee_email: user.email.toLowerCase(),
        referral_code: cleanCode,
        status: nextInviteStatus,
        invitee_user_id: user.id
      })
      .select("id")
      .single();
    invitationId = insertedInv?.id;
  }

  // 7. Grant configurable TEST reward only if verified & not previously granted
  if (isVerified && invitationId) {
    const { data: rule } = await admin
      .from("referral_reward_rules")
      .select("*")
      .eq("is_active", true)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const rewardLabel = rule?.title || "TEST Reward: +14 Days Extension";
    const rewardType = rule?.reward_type || "membership_extension";
    const isTestReward = rule?.is_test_mode ?? true;

    const { error: rewardErr } = await admin.from("referral_rewards").insert({
      user_id: referrer.id,
      invitation_id: invitationId,
      reward_type: rewardType,
      reward_label: rewardLabel,
      is_test_reward: isTestReward,
      status: "granted",
      granted_at: new Date().toISOString()
    });

    if (!rewardErr) {
      await admin
        .from("referral_invitations")
        .update({ status: "reward_granted", updated_at: new Date().toISOString() })
        .eq("id", invitationId);

      await admin.from("member_notifications").upsert(
        {
          user_id: referrer.id,
          type: "referral_reward_earned",
          title: "Referral Reward Earned",
          body: `Your invited friend verified their ShapeRadar account. ${rewardLabel} has been added to your rewards.`,
          action_url: "/app/referrals",
          dedupe_key: `ref_reward_${invitationId}`
        },
        { onConflict: "user_id,dedupe_key" }
      );
    }
  }

  await admin.from("audit_events").insert({
    user_id: referrer.id,
    actor_id: user.id,
    event_type: "referral_attributed",
    entity_type: "referral_invitation",
    entity_id: invitationId,
    metadata_json: { status: nextInviteStatus }
  });

  return NextResponse.json({ attributed: true, status: nextInviteStatus });
}
