import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createMysqlAdminClient } from "@/lib/db/queryBuilder";
import { setSessionCookies } from "@/lib/auth/session";
import { loadUserProfileFromDb } from "@/lib/auth/profileMapper";

const ResetSchema = z.object({
  token: z.string().min(10),
  password: z.string().min(6)
});

export async function POST(req: NextRequest) {
  const parsed = ResetSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Provide a valid reset token and password (at least 6 characters)." },
      { status: 400 }
    );
  }

  const db = createMysqlAdminClient();
  if (!db) {
    return NextResponse.json({ error: "Database unavailable." }, { status: 503 });
  }

  const tokenHash = crypto.createHash("sha256").update(parsed.data.token).digest("hex");
  const { data: tokenRow } = await db
    .from("auth_tokens")
    .select("*")
    .eq("token_hash", tokenHash)
    .eq("token_type", "password_reset")
    .maybeSingle();

  if (!tokenRow || tokenRow.used_at || new Date(String(tokenRow.expires_at)).getTime() <= Date.now()) {
    return NextResponse.json(
      { error: "Reset link is invalid or has expired. Please request a new reset email." },
      { status: 400 }
    );
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);
  await Promise.all([
    db
      .from("profiles")
      .update({ password_hash: passwordHash, email_verified: true, updated_at: new Date().toISOString() })
      .eq("id", String(tokenRow.user_id)),
    db.from("auth_tokens").update({ used_at: new Date().toISOString() }).eq("id", String(tokenRow.id))
  ]);

  const user = await loadUserProfileFromDb(String(tokenRow.user_id));
  const res = NextResponse.json({ ok: true, user });
  if (user) {
    setSessionCookies(res, { id: user.id, email: user.email, role: user.role });
  }
  return res;
}
