import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createMysqlAdminClient } from "@/lib/db/queryBuilder";
import { getOAuthOrigin } from "@/lib/auth/session";
import { sendTransactionalEmail } from "@/lib/email/resendClient";
import { getPasswordResetEmailHtml } from "@/lib/email/templates";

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

    const appUrl = getOAuthOrigin(req);
    const resetUrl = `${appUrl}/auth/reset-password?token=${encodeURIComponent(rawToken)}`;

    await sendTransactionalEmail({
      to: normalizedEmail,
      subject: "Reset your Shape Radar password",
      html: getPasswordResetEmailHtml({
        athleteName: userRow.full_name ? String(userRow.full_name) : undefined,
        resetUrl,
        expiresMinutes: 60
      })
    });
  }

  return NextResponse.json({ ok: true });
}
