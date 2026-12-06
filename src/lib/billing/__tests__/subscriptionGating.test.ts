import { describe, expect, it } from "vitest";
import { determineAccessLevel } from "../subscriptionGating";
import type { UserProfile } from "@/lib/auth/authContext";

const member: UserProfile = {
  id: "member", email: "member@example.com", fullName: "Member", role: "customer",
  isDemoAccount: false, membershipStatus: "active", createdAt: "2026-01-01T00:00:00Z"
};

describe("fixed-term membership access", () => {
  it("expires access even if an old profile still says active", () => {
    expect(determineAccessLevel({ ...member, membershipExpiresAt: "2020-01-01T00:00:00Z" }))
      .toBe("expired_subscriber");
    expect(determineAccessLevel({ ...member, membershipExpiresAt: "2099-01-01T00:00:00Z" }))
      .toBe("active_subscriber");
  });
});
