import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isMysqlConfigured } from "@/lib/db/mysql";
import { createMysqlAdminClient } from "@/lib/db/queryBuilder";
import { getAuthenticatedServerUser } from "@/lib/auth/session";
import { loadUserProfileFromDb } from "@/lib/auth/profileMapper";

const PatchProfileSchema = z.object({
  fullName: z.string().max(120).optional(),
  avatarUrl: z.string().max(500).nullable().optional(),
  onboardingDismissedAt: z.string().optional(),
  timezone: z.string().max(64).optional(),
  notificationPreferences: z
    .object({
      email_workout: z.boolean().optional(),
      email_expiry: z.boolean().optional(),
      email_referral: z.boolean().optional(),
      in_app: z.boolean().optional()
    })
    .optional()
});

export async function GET(req: NextRequest) {
  const configured = isMysqlConfigured();
  if (!configured) {
    return NextResponse.json({ user: null, isConfigured: false });
  }

  const authUser = await getAuthenticatedServerUser(req);
  if (!authUser) {
    return NextResponse.json({ user: null, isConfigured: true });
  }

  const user = await loadUserProfileFromDb(authUser.id);
  return NextResponse.json({ user, isConfigured: true });
}

export async function PATCH(req: NextRequest) {
  const authUser = await getAuthenticatedServerUser(req);
  if (!authUser) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const parsed = PatchProfileSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid profile payload" }, { status: 400 });
  }

  const db = createMysqlAdminClient();
  if (!db) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 500 });
  }

  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (parsed.data.fullName !== undefined) patch.full_name = parsed.data.fullName;
  if (parsed.data.avatarUrl !== undefined) patch.avatar_url = parsed.data.avatarUrl;
  if (parsed.data.onboardingDismissedAt !== undefined) {
    patch.onboarding_dismissed_at = parsed.data.onboardingDismissedAt;
  }
  if (parsed.data.timezone !== undefined) patch.timezone = parsed.data.timezone;
  if (parsed.data.notificationPreferences !== undefined) {
    patch.notification_preferences = parsed.data.notificationPreferences;
  }

  const { error } = await db.from("profiles").update(patch).eq("id", authUser.id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const user = await loadUserProfileFromDb(authUser.id);
  return NextResponse.json({ user });
}
