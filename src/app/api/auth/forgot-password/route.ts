import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createMysqlAdminClient } from "@/lib/db/queryBuilder";
import { sendTransactionalEmail } from "@/lib/email/resendClient";

const ForgotSchema = z.object({
  email: z.string().email()
});

export async function POST(req: NextRequest) {
  const parsed = ForgotSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }

  const db = createMysqlAdminClient();
  if (!db) {
    return NextResponse.json({ error: "Database unavailable." }, { status: 503 });
  }

  const normalizedEmail = parsed.data.email.trim().toLowerCase();
  const { data: userRow } = await db
    .from("profiles")
    .select("id, full_name, email")
    .eq("email", normalizedEmail)
    .maybeSingle();

  if (userRow) {
    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();

    await db.from("auth_tokens").insert({
      user_id: String(userRow.id),
      token_type: "password_reset",
      token_hash: tokenHash,
      expires_at: expiresAt
    });

    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin).replace(/\/$/, "");
    const resetUrl = `${appUrl}/auth/reset-password?token=${encodeURIComponent(rawToken)}`;

    await sendTransactionalEmail({
      to: normalizedEmail,
      subject: "Reset your Shape Radar password",
      html: `<div style="font-family:sans-serif;max-width:520px;margin:auto;padding:24px;background:#0d0d10;color:#ffffff;border-radius:16px">
        <h2>Reset your password</h2>
        <p>Click the button below to choose a new password for your Shape Radar account (valid for 60 minutes):</p>
        <p style="margin:24px 0"><a href="${resetUrl}" style="background:#ff3038;color:#fff;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:bold">Reset Password</a></p>
        <p style="font-size:12px;color:#999">If you didn't request this, you can safely ignore this email.</p>
      </div>`
    });
  }

  return NextResponse.json({ ok: true });
}
