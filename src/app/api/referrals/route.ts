import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedSupabaseUser, getSupabaseAdminClient } from "@/lib/billing/sandboxSecurity";
import { sendTransactionalEmail } from "@/lib/email/resendClient";

const InviteSchema = z.object({
  friendEmail: z.string().email()
});

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!domain) return "friend";
  const prefix = local.slice(0, 2);
  return `${prefix}***@${domain}`;
}

export async function GET(req: NextRequest) {
  const user = await getAuthenticatedSupabaseUser(req);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Server client unconfigured." }, { status: 500 });
  }

  const [{ data: profile }, { data: invitations }, { data: rewards }, { data: rules }] = await Promise.all([
    admin.from("profiles").select("referral_code").eq("id", user.id).maybeSingle(),
    admin
      .from("referral_invitations")
      .select("id, invitee_email, status, rejection_reason, created_at, updated_at")
      .eq("referrer_id", user.id)
      .order("created_at", { ascending: false }),
    admin
      .from("referral_rewards")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    admin.from("referral_reward_rules").select("*").eq("is_active", true)
  ]);

  let code = profile?.referral_code;
  if (!code) {
    code = `SR-${user.id.replace(/-/g, "").slice(0, 8).toUpperCase()}`;
    await admin.from("profiles").update({ referral_code: code }).eq("id", user.id);
  }

  // Never expose full private data of registered friends — mask invitee email
  const safeInvitations = (invitations || []).map((inv: any) => ({
    id: inv.id,
    inviteeMasked: maskEmail(inv.invitee_email),
    status: inv.status,
    rejectionReason: inv.rejection_reason,
    createdAt: inv.created_at,
    updatedAt: inv.updated_at
  }));

  return NextResponse.json({
    referralCode: code,
    referralUrl: `${process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin}/auth/signup?ref=${code}`,
    invitations: safeInvitations,
    rewards: rewards || [],
    rewardRules: rules || []
  });
}

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedSupabaseUser(req);
  if (!user || !user.email) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const admin = getSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Server client unconfigured." }, { status: 500 });
  }

  const json = await req.json();
  const parsed = InviteSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  }

  const friendEmail = parsed.data.friendEmail.trim().toLowerCase();

  // Prevent self-referral
  if (friendEmail === user.email.toLowerCase()) {
    return NextResponse.json({ error: "Self-referrals are not permitted." }, { status: 400 });
  }

  // Enforce daily rate limit (max 20 invitations per 24h)
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count: recentCount } = await admin
    .from("referral_invitations")
    .select("*", { count: "exact", head: true })
    .eq("referrer_id", user.id)
    .gte("created_at", dayAgo);

  if ((recentCount || 0) >= 20) {
    return NextResponse.json(
      { error: "Daily invitation limit reached (20 per 24h). Please try again tomorrow." },
      { status: 429 }
    );
  }

  const { data: profile } = await admin
    .from("profiles")
    .select("referral_code, full_name")
    .eq("id", user.id)
    .maybeSingle();

  const code = profile?.referral_code || `SR-${user.id.replace(/-/g, "").slice(0, 8).toUpperCase()}`;
  const senderName = profile?.full_name || "A friend";
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin;
  const inviteLink = `${appUrl}/auth/signup?ref=${encodeURIComponent(code)}`;

  // Check duplicate invite to same email by same user
  const { data: existingInvite } = await admin
    .from("referral_invitations")
    .select("id, status")
    .eq("referrer_id", user.id)
    .eq("invitee_email", friendEmail)
    .maybeSingle();

  if (existingInvite) {
    return NextResponse.json(
      { error: "You have already invited this email address." },
      { status: 409 }
    );
  }

  const { data: created, error: insertErr } = await admin
    .from("referral_invitations")
    .insert({
      referrer_id: user.id,
      invitee_email: friendEmail,
      referral_code: code,
      status: "invitation_sent"
    })
    .select()
    .single();

  if (insertErr) {
    return NextResponse.json({ error: insertErr.message }, { status: 500 });
  }

  // Send branded invitation via approved Resend mail service (never including sensitive fitness/medical profile info!)
  const html = `
<!DOCTYPE html>
<html>
<body style="background-color:#07151D;color:#F4F9FA;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;padding:30px 15px;">
  <div style="max-width:560px;margin:0 auto;background:#0E242C;border:1px solid #28525B;border-radius:20px;padding:30px;">
    <h1 style="color:#28DACC;font-size:22px;margin:0 0 12px;">SHAPE RADAR</h1>
    <h2 style="font-size:18px;margin:0 0 12px;color:#F4F9FA;">Join me on ShapeRadar</h2>
    <p style="font-size:14px;line-height:1.6;color:#A8C5CA;">
      ${senderName} invited you to join ShapeRadar: <em>"I've started my fitness journey with ShapeRadar. Join me and discover your personalized workout plan."</em>
    </p>
    <div style="text-align:center;margin:28px 0;">
      <a href="${inviteLink}" style="background:#28DACC;color:#07151D;font-weight:bold;font-size:14px;text-decoration:none;padding:13px 26px;border-radius:12px;display:inline-block;">
        Accept Invitation &amp; Start &rarr;
      </a>
    </div>
    <p style="font-size:11px;color:#A8C5CA;border-top:1px solid #28525B;padding-top:16px;">
      Referral code: <strong>${code}</strong>. If you do not wish to join ShapeRadar, you can safely ignore this one-time invitation.
    </p>
  </div>
</body>
</html>`;

  const mailResult = await sendTransactionalEmail({
    to: friendEmail,
    subject: "Join me on ShapeRadar",
    html
  });

  if (!mailResult.success) {
    // Log email failure clearly without faking email delivery
    await admin.from("audit_events").insert({
      user_id: user.id,
      actor_id: user.id,
      event_type: "referral_email_failed",
      entity_type: "referral_invitation",
      entity_id: created.id,
      metadata_json: { error: mailResult.error }
    });
    return NextResponse.json(
      {
        error: `Invitation recorded, but email delivery failed: ${mailResult.error || "Mail service unavailable"}`,
        invitationId: created.id
      },
      { status: 502 }
    );
  }

  return NextResponse.json({
    ok: true,
    invitation: {
      id: created.id,
      inviteeMasked: maskEmail(friendEmail),
      status: created.status,
      createdAt: created.created_at
    },
    emailMessageId: mailResult.messageId,
    mocked: Boolean((mailResult as any).mocked)
  });
}
