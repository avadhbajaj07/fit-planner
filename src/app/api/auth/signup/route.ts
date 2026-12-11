import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createMysqlAdminClient } from "@/lib/db/queryBuilder";
import { setSessionCookies } from "@/lib/auth/session";
import { generateReferralCode, loadUserProfileFromDb } from "@/lib/auth/profileMapper";
import { sendTransactionalEmail } from "@/lib/email/resendClient";

const SignupSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  name: z.string().min(1).max(120).optional()
});

export async function POST(req: NextRequest) {
  const parsed = SignupSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Enter a valid email and a password of at least 6 characters." },
      { status: 400 }
    );
  }

  const db = createMysqlAdminClient();
  if (!db) {
    return NextResponse.json(
      { error: "MySQL database is not configured in this environment." },
      { status: 503 }
    );
  }

  const normalizedEmail = parsed.data.email.trim().toLowerCase();
  const displayName = (parsed.data.name || normalizedEmail.split("@")[0] || "Member").trim();

  const { data: existing } = await db
    .from("profiles")
    .select("id")
    .eq("email", normalizedEmail)
    .maybeSingle();

  if (existing) {
    return NextResponse.json(
      { error: "An account with this email already exists. Please log in instead." },
      { status: 409 }
    );
  }

  const userId = crypto.randomUUID();
  const passwordHash = await bcrypt.hash(parsed.data.password, 10);
  const hasEmailDelivery = Boolean(process.env.RESEND_API_KEY);

  const { error: insErr } = await db.from("profiles").insert({
    id: userId,
    email: normalizedEmail,
    password_hash: passwordHash,
    email_verified: !hasEmailDelivery,
    auth_providers: ["email"],
    full_name: displayName,
    role: "customer",
    membership_status: "free",
    membership_tier: "yearly",
    is_demo_account: false,
    referral_code: generateReferralCode(),
    timezone: "Europe/Zurich",
    notification_preferences: {
      in_app: true,
      email_expiry: true,
      email_workout: true,
      email_referral: true
    }
  });

  if (insErr) {
    return NextResponse.json({ error: insErr.message }, { status: 500 });
  }

  if (hasEmailDelivery) {
    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();

    await db.from("auth_tokens").insert({
      user_id: userId,
      token_type: "email_verify",
      token_hash: tokenHash,
      expires_at: expiresAt
    });

    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin).replace(/\/$/, "");
    const verifyUrl = `${appUrl}/api/auth/verify?token=${encodeURIComponent(rawToken)}`;

    const mailRes = await sendTransactionalEmail({
      to: normalizedEmail,
      subject: "Confirm your Shape Radar account",
      html: `<div style="font-family:sans-serif;max-width:520px;margin:auto;padding:24px;background:#0d0d10;color:#ffffff;border-radius:16px">
        <h2>Confirm your email</h2>
        <p>Welcome to Shape Radar, ${displayName}. Click the button below to verify your email and continue to your membership activation:</p>
        <p style="margin:24px 0"><a href="${verifyUrl}" style="background:#ff3038;color:#fff;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:bold">Confirm Account</a></p>
        <p style="font-size:12px;color:#999">If the button doesn't open, paste this URL: ${verifyUrl}</p>
      </div>`
    });

    if (mailRes.success && !mailRes.mocked) {
      return NextResponse.json({ success: true, requiresEmailVerification: true });
    }

    // If email provider rejected/failed (e.g. sandbox key), verify immediately so registration isn't stranded
    await db.from("profiles").update({ email_verified: true }).eq("id", userId);
  }

  const user = await loadUserProfileFromDb(userId);
  const res = NextResponse.json({ success: true, requiresEmailVerification: false, user });
  if (user) {
    setSessionCookies(res, { id: user.id, email: user.email, role: user.role });
  }
  return res;
}
