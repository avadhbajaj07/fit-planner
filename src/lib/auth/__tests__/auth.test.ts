import { describe, it, expect, beforeEach } from "vitest";
import { syncAuthCookies, UserProfile } from "../authContext";
import {
  createOAuthStateCookie,
  createSessionToken,
  verifyOAuthStateCookie,
  verifySessionToken
} from "../session";

let mockCookieStorage = "";
const mockDocument = {
  get cookie() {
    return mockCookieStorage;
  },
  set cookie(val: string) {
    if (val.includes("max-age=0")) {
      mockCookieStorage = "";
    } else {
      mockCookieStorage += (mockCookieStorage ? "; " : "") + val;
    }
  }
};

(globalThis as unknown as { document: typeof mockDocument }).document = mockDocument;

describe("Shape Radar Self-Contained Auth, Session JWT & OAuth State", () => {
  beforeEach(() => {
    mockCookieStorage = "";
  });

  it("syncs session cookies accurately for active user and clears on logout", () => {
    const mockUser: UserProfile = {
      id: "usr_google_123",
      email: "athlete@shaperadar.com",
      fullName: "Test Athlete",
      role: "customer",
      isDemoAccount: false,
      membershipStatus: "active",
      createdAt: "2026-11-27T00:00:00Z"
    };

    syncAuthCookies(mockUser);
    expect(mockDocument.cookie).toContain("fit_planner_session=active");
    expect(mockDocument.cookie).toContain("fit_planner_role=customer");

    syncAuthCookies(null);
    expect(mockDocument.cookie).not.toContain("fit_planner_session=active");
  });

  it("signs and verifies HMAC-SHA256 session JWTs without Supabase", () => {
    const token = createSessionToken({
      sub: "user-abc-123",
      email: "athlete@shaperadar.com",
      role: "customer"
    });
    const claims = verifySessionToken(token);
    expect(claims).not.toBeNull();
    expect(claims?.sub).toBe("user-abc-123");
    expect(claims?.email).toBe("athlete@shaperadar.com");

    // Reject tampered signature
    const tampered = `${token.slice(0, -4)}xxxx`;
    expect(verifySessionToken(tampered)).toBeNull();
  });

  it("signs and verifies Google & Facebook OAuth state cookies securely", () => {
    const cookieVal = createOAuthStateCookie({
      provider: "google",
      next: "/app/today",
      nonce: "nonce-xyz"
    });
    const verified = verifyOAuthStateCookie(cookieVal);
    expect(verified).not.toBeNull();
    expect(verified?.provider).toBe("google");
    expect(verified?.next).toBe("/app/today");
    expect(verified?.nonce).toBe("nonce-xyz");
    expect(verifyOAuthStateCookie(`${cookieVal}tamper`)).toBeNull();
  });
});
