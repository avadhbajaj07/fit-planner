import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createMysqlAdminClient } from "@/lib/db/queryBuilder";
import { setSessionCookies } from "@/lib/auth/session";
import { loadUserProfileFromDb } from "@/lib/auth/profileMapper";

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token");
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin).replace(/\/$/, "");

  if (!token) {
    return NextResponse.redirect(`${baseUrl}/auth/login?error=${encodeURIComponent("Missing verification token.")}`);
  }

  const db = createMysqlAdminClient();
  if (!db) {
    return NextResponse.redirect(`${baseUrl}/auth/login?error=${encodeURIComponent("Database unavailable.")}`);
  }

  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const { data: record } = await db
    .from("auth_tokens")
    .select("*")
    .eq("token_hash", tokenHash)
    .eq("token_type", "email_verify")
    .maybeSingle();

  if (!record || record.used_at || new Date(String(record.expires_at)).getTime() <= Date.now()) {
    return NextResponse.redirect(
      `${baseUrl}/auth/login?error=${encodeURIComponent("Verification link is invalid or has expired.")}`
    );
  }

  await Promise.all([
    db.from("profiles").update({ email_verified: true }).eq("id", String(record.user_id)),
    db.from("auth_tokens").update({ used_at: new Date().toISOString() }).eq("id", String(record.id))
  ]);

  const user = await loadUserProfileFromDb(String(record.user_id));
  const res = NextResponse.redirect(`${baseUrl}/membership?verified=1`);
  if (user) {
    setSessionCookies(res, { id: user.id, email: user.email, role: user.role });
  }
  return res;
}
