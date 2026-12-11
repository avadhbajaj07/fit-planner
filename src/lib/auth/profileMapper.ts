import crypto from "node:crypto";
import { createMysqlAdminClient } from "@/lib/db/queryBuilder";
import type { UserProfile } from "./authContext";

function normalizeMembershipStatus(raw?: string | null): UserProfile["membershipStatus"] {
  if (raw === "active") return "active";
  if (raw === "expired") return "expired";
  return "free";
}

export async function loadUserProfileFromDb(userId: string): Promise<UserProfile | null> {
  const db = createMysqlAdminClient();
  if (!db) return null;

  const [{ data: profile }, { data: subscription }] = await Promise.all([
    db.from("profiles").select("*").eq("id", userId).maybeSingle(),
    db
      .from("subscriptions")
      .select("provider, status, current_period_end")
      .eq("user_id", userId)
      .maybeSingle()
  ]);

  if (!profile) return null;

  const email = String(profile.email || "");
  const resolvedName =
    (profile.full_name && profile.full_name !== "Shape Radar Athlete"
      ? String(profile.full_name)
      : null) ||
    email.split("@")[0] ||
    "Member";

  const providers = Array.isArray(profile.auth_providers)
    ? profile.auth_providers.map(String)
    : ["email"];

  const subEnd = subscription?.current_period_end ? String(subscription.current_period_end) : undefined;
  const subActive =
    subscription?.provider === "eupago" &&
    subEnd &&
    new Date(subEnd).getTime() > Date.now() &&
    subscription.status === "active";

  const membershipStatus: UserProfile["membershipStatus"] =
    subscription?.provider === "eupago" && subEnd
      ? subActive
        ? "active"
        : "expired"
      : normalizeMembershipStatus(profile.membership_status ? String(profile.membership_status) : null);

  return {
    id: String(profile.id),
    email,
    fullName: resolvedName,
    avatarUrl: profile.avatar_url ? String(profile.avatar_url) : undefined,
    role: (profile.role as UserProfile["role"]) || "customer",
    isDemoAccount: false,
    membershipStatus,
    membershipExpiresAt: subscription?.provider === "eupago" ? subEnd : undefined,
    membershipTier: profile.membership_tier ? String(profile.membership_tier) : undefined,
    referralCode: profile.referral_code ? String(profile.referral_code) : undefined,
    onboardingDismissedAt: profile.onboarding_dismissed_at
      ? String(profile.onboarding_dismissed_at)
      : undefined,
    timezone: profile.timezone ? String(profile.timezone) : "Europe/Zurich",
    notificationPreferences: (profile.notification_preferences as UserProfile["notificationPreferences"]) || {
      email_workout: true,
      email_expiry: true,
      email_referral: true,
      in_app: true
    },
    providers,
    createdAt: String(profile.created_at || new Date().toISOString())
  };
}

export function generateReferralCode(): string {
  return `SR-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
}
