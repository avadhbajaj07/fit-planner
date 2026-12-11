import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createMysqlAdminClient } from "@/lib/db/queryBuilder";
import { setSessionCookies } from "@/lib/auth/session";
import { loadUserProfileFromDb } from "@/lib/auth/profileMapper";

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

export async function POST(req: NextRequest) {
  const parsed = LoginSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid email or password format." }, { status: 400 });
  }

  const db = createMysqlAdminClient();
  if (!db) {
    return NextResponse.json(
      { error: "MySQL database is not configured in this environment." },
      { status: 503 }
    );
  }

  const normalizedEmail = parsed.data.email.trim().toLowerCase();
  const { data: profileRow, error } = await db
    .from("profiles")
    .select("id, email, password_hash, email_verified, role")
    .eq("email", normalizedEmail)
    .maybeSingle();

  if (error || !profileRow) {
    return NextResponse.json({ error: "Invalid login credentials" }, { status: 401 });
  }

  if (!profileRow.password_hash) {
    return NextResponse.json(
      { error: "This account uses Google/Facebook sign-in or needs a password reset." },
      { status: 401 }
    );
  }

  const valid = await bcrypt.compare(parsed.data.password, String(profileRow.password_hash));
  if (!valid) {
    return NextResponse.json({ error: "Invalid login credentials" }, { status: 401 });
  }

  if (profileRow.email_verified === false) {
    return NextResponse.json(
      { error: "Email not confirmed. Check your inbox or reset your password." },
      { status: 403 }
    );
  }

  const user = await loadUserProfileFromDb(String(profileRow.id));
  if (!user) {
    return NextResponse.json({ error: "Account profile missing." }, { status: 500 });
  }

  const res = NextResponse.json({ success: true, user });
  setSessionCookies(res, { id: user.id, email: user.email, role: user.role });
  return res;
}
