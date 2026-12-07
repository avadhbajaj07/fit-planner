import { describe, expect, it } from "vitest";
import { canAccessFeature, determineAccessLevel } from "../subscriptionGating";
import type { UserProfile } from "@/lib/auth/authContext";

const member: UserProfile = {
  id: "member", email: "member@example.com", fullName: "Member", role: "customer",
  isDemoAccount: false, membershipStatus: "active", createdAt: "2026-01-01T00:00:00Z"
};

describe("fixed-term membership access & strict no-free-account gating", () => {
  it("expires access even if an old profile still says active", () => {
    expect(determineAccessLevel({ ...member, membershipExpiresAt: "2020-01-01T00:00:00Z" }))
      .toBe("expired_subscriber");
    expect(determineAccessLevel({ ...member, membershipExpiresAt: "2099-01-01T00:00:00Z" }))
      .toBe("active_subscriber");
  });

  it("denies all member features for visitors, unpaid free users, and expired accounts", () => {
    const freeUser: UserProfile = { ...member, membershipStatus: "free" };
    const expiredUser: UserProfile = { ...member, membershipExpiresAt: "2020-01-01T00:00:00Z" };
    const features = [
      "view_today",
      "log_workout",
      "focus_mode",
      "nutrition_module",
      "advanced_analytics"
    ] as const;

    for (const f of features) {
      expect(canAccessFeature(null, f).allowed).toBe(false);
      expect(canAccessFeature(freeUser, f).allowed).toBe(false);
      expect(canAccessFeature(expiredUser, f).allowed).toBe(false);
      expect(canAccessFeature({ ...member, membershipExpiresAt: "2099-01-01T00:00:00Z" }, f).allowed).toBe(true);
      expect(canAccessFeature({ ...freeUser, role: "admin" }, f).allowed).toBe(true);
      expect(canAccessFeature({ ...freeUser, role: "coach" }, f).allowed).toBe(true);
    }
  });
});
