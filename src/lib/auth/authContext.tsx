"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { supabase, isSupabaseConfigured } from "../supabase/client";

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
  loginAsDemo: () => void;
  loginAsAdminDemo: () => void;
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

const DEMO_USER: UserProfile = {
  id: "demo_athlete_01",
  email: "athlete@demo.shaperadar.com",
  fullName: "Alex Rivera",
  role: "customer",
  isDemoAccount: true,
  membershipStatus: "free",
  referralCode: "SR-DEMO2026",
  createdAt: "2026-11-17T00:00:00Z"
};

const DEMO_ADMIN: UserProfile = {
  id: "demo_admin_01",
  email: "admin@shaperadar.com",
  fullName: "System Administrator",
  role: "admin",
  isDemoAccount: true,
  membershipStatus: "active",
  createdAt: "2026-11-17T00:00:00Z"
};

export const USER_STORAGE_KEY = "fit_planner_active_user";

function normalizeMembershipStatus(raw?: string | null): UserProfile["membershipStatus"] {
  if (raw === "active") return "active";
  if (raw === "expired") return "expired";
  return "free";
}

function buildLiveUserProfile(authUser: any, profile: any, subscription?: any): UserProfile {
  const email = authUser.email || profile?.email || "";
  const metadataName = authUser.user_metadata?.full_name || authUser.user_metadata?.name;
  const resolvedName =
    (profile?.full_name && profile.full_name !== "Shape Radar Athlete" ? profile.full_name : null) ||
    metadataName ||
    email.split("@")[0] ||
    "Member";

  const providers: string[] = Array.isArray(authUser.app_metadata?.providers)
    ? authUser.app_metadata.providers
    : authUser.app_metadata?.provider
    ? [authUser.app_metadata.provider]
    : ["email"];

  return {
    id: authUser.id,
    email,
    fullName: resolvedName,
    avatarUrl: profile?.avatar_url || authUser.user_metadata?.avatar_url || undefined,
    role: profile?.role || "customer",
    isDemoAccount: false,
    membershipStatus: subscription?.provider === "eupago" && subscription.current_period_end
      ? new Date(subscription.current_period_end).getTime() > Date.now() && subscription.status === "active"
        ? "active" : "expired"
      : normalizeMembershipStatus(profile?.membership_status),
    membershipExpiresAt: subscription?.provider === "eupago" ? subscription.current_period_end : undefined,
    membershipTier: profile?.membership_tier || undefined,
    referralCode: profile?.referral_code || undefined,
    onboardingDismissedAt: profile?.onboarding_dismissed_at || undefined,
    timezone: profile?.timezone || "Europe/Zurich",
    notificationPreferences: profile?.notification_preferences || {
      email_workout: true,
      email_expiry: true,
      email_referral: true,
      in_app: true
    },
    providers,
    createdAt: profile?.created_at || authUser.created_at
  };
}

export function syncAuthCookies(profile: UserProfile | null) {
  if (typeof document === "undefined") return;
  if (profile) {
    document.cookie = "fit_planner_session=active; path=/; max-age=604800; SameSite=Lax";
    document.cookie = `fit_planner_role=${profile.role}; path=/; max-age=604800; SameSite=Lax`;
  } else {
    document.cookie = "fit_planner_session=; path=/; max-age=0; SameSite=Lax";
    document.cookie = "fit_planner_role=; path=/; max-age=0; SameSite=Lax";
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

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

  const loadLiveUserProfile = useCallback(async (authUser: any): Promise<UserProfile> => {
    if (!supabase) throw new Error("Supabase is not configured");
    const [{ data: profile }, { data: subscription }] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", authUser.id).maybeSingle(),
      supabase.from("subscriptions").select("provider, status, current_period_end")
        .eq("user_id", authUser.id).maybeSingle()
    ]);
    return buildLiveUserProfile(authUser, profile, subscription);
  }, []);

  const fetchAndSyncSupabaseUser = useCallback(async () => {
    if (!supabase) return;
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) return;

    const liveUser = await loadLiveUserProfile(session.user);
    setAndSyncUser(liveUser);
  }, [loadLiveUserProfile, setAndSyncUser]);

  // Capture ?ref= referral code on mount if present
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const ref = params.get("ref");
      if (ref && ref.trim()) {
        localStorage.setItem("sr_pending_referral_code", ref.trim().toUpperCase());
      }
    }
  }, []);

  // Sync session on mount
  useEffect(() => {
    let mounted = true;

    async function initSession() {
      try {
        const stored = localStorage.getItem(USER_STORAGE_KEY);
        if (stored && mounted) {
          const parsed = JSON.parse(stored);
          const currentUser = parsed.membershipExpiresAt && new Date(parsed.membershipExpiresAt).getTime() <= Date.now()
            ? { ...parsed, membershipStatus: "expired" } : parsed;
          setUser(currentUser);
          syncAuthCookies(currentUser);
        }

        if (supabase) {
          const { data: { session } } = await supabase.auth.getSession();
          if (session?.user && mounted) {
            const liveUser = await loadLiveUserProfile(session.user);
            setAndSyncUser(liveUser);

            // Process pending referral attribution once authenticated
            const pendingRef = localStorage.getItem("sr_pending_referral_code");
            if (pendingRef && session.access_token) {
              fetch("/api/referrals/attribute", {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  Authorization: `Bearer ${session.access_token}`
                },
                body: JSON.stringify({ referralCode: pendingRef })
              })
                .then(() => localStorage.removeItem("sr_pending_referral_code"))
                .catch(() => {});
            }
          } else if (!session && mounted) {
            // Clear any expired live session cached in localStorage so middleware doesn't loop
            const curStored = localStorage.getItem(USER_STORAGE_KEY);
            if (curStored) {
              const parsedCur = JSON.parse(curStored);
              if (!parsedCur?.isDemoAccount) {
                setAndSyncUser(null);
              }
            }
          }
        }
      } catch (e) {
        console.error("Failed to read user session", e);
      } finally {
        if (mounted) setIsLoading(false);
      }
    }

    initSession();

    if (supabase) {
      const client = supabase;
      let authEventVersion = 0;
      const { data: { subscription } } = client.auth.onAuthStateChange((event, session) => {
        const eventVersion = ++authEventVersion;
        if (event === "SIGNED_OUT") {
          setAndSyncUser(null);
        } else if (!session) {
          try {
            const curStored = localStorage.getItem(USER_STORAGE_KEY);
            const isDemo = curStored ? Boolean(JSON.parse(curStored)?.isDemoAccount) : false;
            if (!isDemo) {
              setAndSyncUser(null);
            }
          } catch {
            setAndSyncUser(null);
          }
        } else if (session?.user) {
          // Wait until the auth callback releases the session lock before querying PostgREST.
          setTimeout(() => {
            if (!mounted || eventVersion !== authEventVersion) return;
            void loadLiveUserProfile(session.user)
              .then((liveUser) => {
                if (mounted && eventVersion === authEventVersion) {
                  setAndSyncUser(liveUser);
                }
              }, (error) => console.warn("Unable to refresh the member profile", error));
          }, 0);
        }
      });

      return () => {
        mounted = false;
        subscription.unsubscribe();
      };
    }

    return () => {
      mounted = false;
    };
  }, [loadLiveUserProfile, setAndSyncUser]);

  const login = async (email: string, pass: string): Promise<{ success: boolean; error?: string }> => {
    if (supabase) {
      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password: pass
        });

        if (error) {
          return { success: false, error: error.message };
        }

        if (data.user) {
          const loggedUser = await loadLiveUserProfile(data.user);
          setAndSyncUser(loggedUser);
          return { success: true };
        }
      } catch (err: any) {
        return { success: false, error: err?.message || "Login failed" };
      }
    }

    const newUser: UserProfile = {
      id: `user_${Date.now().toString(36)}`,
      email,
      fullName: email.split("@")[0],
      role: "customer",
      isDemoAccount: true,
      membershipStatus: "free",
      createdAt: new Date().toISOString()
    };
    setAndSyncUser(newUser);
    return { success: true };
  };

  const signup = async (
    email: string,
    pass: string,
    name: string
  ): Promise<{ success: boolean; requiresEmailVerification?: boolean; error?: string }> => {
    if (supabase) {
      try {
        const origin = typeof window !== "undefined" ? window.location.origin : "";
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password: pass,
          options: {
            emailRedirectTo: origin ? `${origin}/auth/callback?next=/membership` : undefined,
            data: {
              full_name: name.trim() || email.split("@")[0]
            }
          }
        });

        if (error) {
          return { success: false, error: error.message };
        }

        if (data.user && !data.session) {
          return { success: true, requiresEmailVerification: true };
        }

        if (data.user) {
          const newUser: UserProfile = {
            id: data.user.id,
            email: data.user.email || email,
            fullName: name.trim() || email.split("@")[0],
            role: "customer",
            isDemoAccount: false,
            membershipStatus: "free",
            createdAt: data.user.created_at
          };
          setAndSyncUser(newUser);
          return { success: true };
        }
      } catch (err: any) {
        return { success: false, error: err?.message || "Sign up failed" };
      }
    }

    const fallbackUser: UserProfile = {
      id: `user_${Date.now().toString(36)}`,
      email,
      fullName: name.trim() || email.split("@")[0],
      role: "customer",
      isDemoAccount: true,
      membershipStatus: "free",
      createdAt: new Date().toISOString()
    };
    setAndSyncUser(fallbackUser);
    return { success: true };
  };

  const updateProfileFields: AuthContextType["updateProfileFields"] = async (updates) => {
    if (!user) return { success: false, error: "Not authenticated" };

    const nextUser: UserProfile = {
      ...user,
      ...(updates.fullName !== undefined ? { fullName: updates.fullName } : {}),
      ...(updates.avatarUrl !== undefined ? { avatarUrl: updates.avatarUrl || undefined } : {}),
      ...(updates.onboardingDismissedAt !== undefined ? { onboardingDismissedAt: updates.onboardingDismissedAt } : {}),
      ...(updates.timezone !== undefined ? { timezone: updates.timezone } : {}),
      ...(updates.notificationPreferences !== undefined
        ? { notificationPreferences: updates.notificationPreferences }
        : {})
    };

    if (supabase && !user.isDemoAccount) {
      const dbPayload: Record<string, any> = { updated_at: new Date().toISOString() };
      if (updates.fullName !== undefined) dbPayload.full_name = updates.fullName;
      if (updates.avatarUrl !== undefined) dbPayload.avatar_url = updates.avatarUrl;
      if (updates.onboardingDismissedAt !== undefined) dbPayload.onboarding_dismissed_at = updates.onboardingDismissedAt;
      if (updates.timezone !== undefined) dbPayload.timezone = updates.timezone;
      if (updates.notificationPreferences !== undefined) dbPayload.notification_preferences = updates.notificationPreferences;

      const { error } = await supabase.from("profiles").update(dbPayload).eq("id", user.id);
      if (error) {
        return { success: false, error: error.message };
      }
    }

    setAndSyncUser(nextUser);
    return { success: true };
  };

  const loginAsDemo = () => {
    setAndSyncUser(DEMO_USER);
  };

  const loginAsAdminDemo = () => {
    setAndSyncUser(DEMO_ADMIN);
  };

  const loginWithGoogle = async (
    nextTarget?: string
  ): Promise<{ success: boolean; error?: string }> => {
    if (!supabase || !isSupabaseConfigured) {
      return {
        success: false,
        error: "Supabase authentication is not configured in this environment."
      };
    }

    try {
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const callbackUrl = new URL("/auth/callback", origin);
      if (nextTarget && nextTarget.startsWith("/") && !nextTarget.startsWith("//")) {
        callbackUrl.searchParams.set("next", nextTarget);
      }

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: callbackUrl.toString(),
          queryParams: {
            access_type: "offline",
            prompt: "select_account"
          }
        }
      });

      if (error) {
        return { success: false, error: error.message };
      }

      if (data?.url && typeof window !== "undefined") {
        window.location.assign(data.url);
      }

      return { success: true };
    } catch (e: any) {
      return {
        success: false,
        error: e?.message || "Failed to initiate Google authentication"
      };
    }
  };

  const loginWithFacebook = async (
    nextTarget?: string
  ): Promise<{ success: boolean; error?: string }> => {
    if (!supabase || !isSupabaseConfigured) {
      return {
        success: false,
        error: "Supabase authentication is not configured in this environment."
      };
    }

    try {
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const callbackUrl = new URL("/auth/callback", origin);
      if (nextTarget && nextTarget.startsWith("/") && !nextTarget.startsWith("//")) {
        callbackUrl.searchParams.set("next", nextTarget);
      }

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "facebook",
        options: {
          redirectTo: callbackUrl.toString(),
          scopes: "email,public_profile"
        }
      });

      if (error) {
        return { success: false, error: error.message };
      }

      if (data?.url && typeof window !== "undefined") {
        window.location.assign(data.url);
      }

      return { success: true };
    } catch (e: any) {
      return {
        success: false,
        error: e?.message || "Failed to initiate Facebook authentication"
      };
    }
  };

  const logout = async () => {
    if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch {
        // ignore
      }
    }
    setAndSyncUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isSupabaseConfigured,
        login,
        signup,
        loginAsDemo,
        loginAsAdminDemo,
        loginWithGoogle,
        loginWithFacebook,
        updateProfileFields,
        refreshProfile: fetchAndSyncSupabaseUser,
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
