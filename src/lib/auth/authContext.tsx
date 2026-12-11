"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { hasCompletedLocalAssessment, loadAssessmentProgress, syncAssessmentToDb } from "../assessment/storage";

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  avatarUrl?: string;
  role: "customer" | "coach" | "support" | "admin";
  isDemoAccount: boolean;
  membershipStatus: "unconfigured" | "free" | "active" | "expired";
  membershipTier?: string;
  membershipExpiresAt?: string;
  referralCode?: string;
  onboardingDismissedAt?: string;
  timezone?: string;
  notificationPreferences?: {
    email_workout?: boolean;
    email_expiry?: boolean;
    email_referral?: boolean;
    in_app?: boolean;
  };
  providers?: string[];
  createdAt: string;
}

interface AuthContextType {
  user: UserProfile | null;
  isLoading: boolean;
  isSupabaseConfigured: boolean;
  login: (email: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  signup: (
    email: string,
    pass: string,
    name: string
  ) => Promise<{ success: boolean; requiresEmailVerification?: boolean; error?: string }>;
  loginWithGoogle: (nextTarget?: string) => Promise<{ success: boolean; error?: string }>;
  loginWithFacebook: (nextTarget?: string) => Promise<{ success: boolean; error?: string }>;
  updateProfileFields: (updates: Partial<{
    fullName: string;
    avatarUrl: string | null;
    onboardingDismissedAt: string;
    timezone: string;
    notificationPreferences: UserProfile["notificationPreferences"];
  }>) => Promise<{ success: boolean; error?: string }>;
  refreshProfile: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const USER_STORAGE_KEY = "fit_planner_active_user";

export function syncAuthCookies(profile: UserProfile | null) {
  if (typeof document === "undefined") return;
  if (profile) {
    document.cookie = "fit_planner_session=active; path=/; max-age=2592000; SameSite=Lax";
    document.cookie = `fit_planner_role=${profile.role}; path=/; max-age=2592000; SameSite=Lax`;
  } else {
    document.cookie = "fit_planner_session=; path=/; max-age=0; SameSite=Lax";
    document.cookie = "fit_planner_role=; path=/; max-age=0; SameSite=Lax";
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isDbConfigured, setIsDbConfigured] = useState(true);

  const setAndSyncUser = useCallback((u: UserProfile | null) => {
    setUser(u);
    syncAuthCookies(u);
    if (typeof window !== "undefined") {
      if (u) {
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(u));
      } else {
        localStorage.removeItem(USER_STORAGE_KEY);
      }
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/session", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      setIsDbConfigured(Boolean(json.isConfigured));
      const liveUser = (json.user as UserProfile | null) ?? null;
      setAndSyncUser(liveUser);

      if (liveUser && typeof window !== "undefined") {
        const pendingRef = localStorage.getItem("sr_pending_referral_code");
        if (pendingRef) {
          fetch("/api/referrals/attribute", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ referralCode: pendingRef })
          })
            .then(() => localStorage.removeItem("sr_pending_referral_code"))
            .catch(() => {});
        }
        if (hasCompletedLocalAssessment()) {
          void syncAssessmentToDb(loadAssessmentProgress(), liveUser.id);
        }
      }
    } catch {
      // ignore transient network errors
    }
  }, [setAndSyncUser]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const ref = params.get("ref");
      if (ref && ref.trim()) {
        localStorage.setItem("sr_pending_referral_code", ref.trim().toUpperCase());
      }
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    async function init() {
      try {
        const res = await fetch("/api/auth/session", { cache: "no-store" });
        if (!mounted) return;
        if (res.ok) {
          const json = await res.json();
          setIsDbConfigured(Boolean(json.isConfigured));
          setAndSyncUser((json.user as UserProfile | null) ?? null);
        } else {
          setAndSyncUser(null);
        }
      } catch {
        if (mounted) setAndSyncUser(null);
      } finally {
        if (mounted) setIsLoading(false);
      }
    }
    void init();
    return () => {
      mounted = false;
    };
  }, [setAndSyncUser]);

  const login = async (email: string, pass: string): Promise<{ success: boolean; error?: string }> => {
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password: pass })
      });
      const json = await res.json();
      if (!res.ok || !json.user) {
        return { success: false, error: json.error || "Invalid login credentials" };
      }
      setAndSyncUser(json.user as UserProfile);
      return { success: true };
    } catch (err: unknown) {
      return { success: false, error: err instanceof Error ? err.message : "Login failed" };
    }
  };

  const signup = async (
    email: string,
    pass: string,
    name: string
  ): Promise<{ success: boolean; requiresEmailVerification?: boolean; error?: string }> => {
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password: pass, name: name.trim() })
      });
      const json = await res.json();
      if (!res.ok) {
        return { success: false, error: json.error || "Sign up failed" };
      }
      if (json.requiresEmailVerification) {
        return { success: true, requiresEmailVerification: true };
      }
      if (json.user) {
        setAndSyncUser(json.user as UserProfile);
      }
      return { success: true };
    } catch (err: unknown) {
      return { success: false, error: err instanceof Error ? err.message : "Sign up failed" };
    }
  };

  const updateProfileFields: AuthContextType["updateProfileFields"] = async (updates) => {
    if (!user) return { success: false, error: "Not authenticated" };
    try {
      const res = await fetch("/api/auth/session", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates)
      });
      const json = await res.json();
      if (!res.ok || !json.user) {
        return { success: false, error: json.error || "Update failed" };
      }
      setAndSyncUser(json.user as UserProfile);
      return { success: true };
    } catch (err: unknown) {
      return { success: false, error: err instanceof Error ? err.message : "Update failed" };
    }
  };

  const loginWithGoogle = async (
    nextTarget?: string
  ): Promise<{ success: boolean; error?: string }> => {
    if (typeof window === "undefined") return { success: false, error: "Unavailable on server" };
    const safeNext = nextTarget && nextTarget.startsWith("/") && !nextTarget.startsWith("//") ? nextTarget : "/app/today";
    window.location.assign(`/api/auth/oauth/google?next=${encodeURIComponent(safeNext)}`);
    return { success: true };
  };

  const loginWithFacebook = async (
    nextTarget?: string
  ): Promise<{ success: boolean; error?: string }> => {
    if (typeof window === "undefined") return { success: false, error: "Unavailable on server" };
    const safeNext = nextTarget && nextTarget.startsWith("/") && !nextTarget.startsWith("//") ? nextTarget : "/app/today";
    window.location.assign(`/api/auth/oauth/facebook?next=${encodeURIComponent(safeNext)}`);
    return { success: true };
  };

  const logout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // ignore
    }
    setAndSyncUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isSupabaseConfigured: isDbConfigured,
        login,
        signup,
        loginWithGoogle,
        loginWithFacebook,
        updateProfileFields,
        refreshProfile,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
