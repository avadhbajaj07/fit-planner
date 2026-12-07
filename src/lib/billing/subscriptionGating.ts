import { UserProfile } from "../auth/authContext";

export type AccessLevel =
  | "visitor"
  | "registered_free"
  | "active_subscriber"
  | "expired_subscriber"
  | "admin";

export function determineAccessLevel(user: UserProfile | null): AccessLevel {
  if (!user) return "visitor";
  if (user.role === "admin") return "admin";

  if (user.membershipExpiresAt && new Date(user.membershipExpiresAt).getTime() <= Date.now()) {
    return "expired_subscriber";
  }

  if (user.membershipStatus === "active") {
    return "active_subscriber";
  }

  if (user.membershipStatus === "expired") {
    return "expired_subscriber";
  }

  return "registered_free";
}

export function canAccessFeature(
  user: UserProfile | null,
  feature: "view_today" | "log_workout" | "focus_mode" | "nutrition_module" | "advanced_analytics"
): { allowed: boolean; reason?: string } {
  void feature;
  const level = determineAccessLevel(user);

  if (level === "admin" || user?.role === "coach" || level === "active_subscriber") {
    return { allowed: true };
  }

  if (level === "visitor") {
    return {
      allowed: false,
      reason: "Please log in and activate a membership to view this feature."
    };
  }

  return {
    allowed: false,
    reason: "An active paid membership or valid coupon checkout is required."
  };
}
