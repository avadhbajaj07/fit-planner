"use client";

import React from "react";
import Link from "next/link";
import {
  CreditCard,
  User,
  Users,
  Shield,
  Activity,
  LayoutDashboard,
  Bell,
  Globe,
  Sun,
  Moon,
  Monitor,
  LogOut,
  ShieldAlert
} from "lucide-react";
import { useTheme } from "@/lib/theme/ThemeContext";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { useAuth } from "@/lib/auth/authContext";
import { MemberAvatar } from "@/components/navigation/MemberAvatar";

interface UserProfileMenuProps {
  isOpen: boolean;
  onClose: () => void;
  showDashboardLink?: boolean;
}

export function UserProfileMenu({ isOpen, onClose, showDashboardLink = false }: UserProfileMenuProps) {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const { t, currentLanguage, setIsLanguageModalOpen } = useLanguage();
  const { user, logout, loginWithGoogle, loginWithFacebook } = useAuth();

  if (!isOpen) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      <div
        className="fixed top-14 right-3 sm:right-6 z-50 w-[330px] max-w-[calc(100vw-24px)] max-h-[85vh] overflow-y-auto no-scrollbar rounded-[22px] border shadow-2xl p-4 text-xs select-none animate-in fade-in zoom-in-95 duration-150"
        style={{
          backgroundColor: "var(--card)",
          borderColor: "var(--bd)",
          color: "var(--tx)",
          boxShadow: "var(--shadow)"
        }}
      >
        {/* User Identity Header */}
        <div className="pb-3 border-b flex items-center justify-between" style={{ borderColor: "var(--bd)" }}>
          <div className="flex items-center gap-3 min-w-0">
            <MemberAvatar
              fullName={user?.fullName}
              email={user?.email}
              avatarUrl={user?.avatarUrl}
              sizeClass="w-10 h-10"
              textClass="text-sm"
            />
            <div className="truncate">
              <div className="font-bold text-sm truncate" style={{ color: "var(--tx)" }}>
                {user ? user.fullName : t("Guest Visitor")}
              </div>
              <div className="text-[11px] truncate" style={{ color: "var(--mu)" }}>
                {user ? user.email : t("Sign in to sync your plan")}
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Links (every item is a real route) */}
        <nav aria-label={t("Account navigation")} className="py-2 space-y-0.5">
          {showDashboardLink && (
            <Link
              href="/app/today"
              onClick={onClose}
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
            >
              <LayoutDashboard size={16} />
              <span>{t("My dashboard")}</span>
            </Link>
          )}
          <Link
            href={user && !user.isDemoAccount ? "/app/billing" : "/membership"}
            onClick={onClose}
            className="flex items-center justify-between px-2.5 py-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <CreditCard size={16} />
              <span>{t("Billing & Membership")}</span>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-sr-accent/15 text-sr-accent">
              {user?.membershipStatus === "active" ? t("Active") : t("Free")}
            </span>
          </Link>

          <Link
            href="/app/profile"
            onClick={onClose}
            className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
          >
            <User size={16} />
            <span>{t("Fitness Profile & Preferences")}</span>
          </Link>

          <Link
            href="/app/referrals"
            onClick={onClose}
            className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
          >
            <Users size={16} />
            <span>{t("Invite Friends & Rewards")}</span>
          </Link>

          <Link
            href="/app/profile#account-security"
            onClick={onClose}
            className="flex items-center justify-between px-2.5 py-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <Shield size={16} />
              <span>{t("Account & Security")}</span>
            </div>
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: "var(--ok)" }} />
          </Link>

          <Link
            href="/app/progress"
            onClick={onClose}
            className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
          >
            <Activity size={16} />
            <span>{t("Workout Activity Log")}</span>
          </Link>

          <Link
            href="/app/notifications"
            onClick={onClose}
            className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
          >
            <Bell size={16} />
            <span>{t("Notifications")}</span>
          </Link>

          {(user?.role === "admin" || user?.role === "coach") && (
            <Link
              href="/app/coach"
              onClick={onClose}
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-sr-accent hover:bg-sr-brand/10 transition-colors"
            >
              <ShieldAlert size={16} />
              <span>{t("Coach & Admin Controls")}</span>
            </Link>
          )}
          {user?.role === "admin" && (
            <Link
              href="/app/admin/payments"
              onClick={onClose}
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-sr-accent hover:bg-sr-brand/10 transition-colors"
            >
              <CreditCard size={16} />
              <span>{t("Payment Management")}</span>
            </Link>
          )}
        </nav>

        <div className="my-1.5 border-t" style={{ borderColor: "var(--bd)" }} />

        {/* Language & Theme */}
        <div className="py-1 space-y-2">
          <button
            type="button"
            onClick={() => {
              setIsLanguageModalOpen(true);
              onClose();
            }}
            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <Globe size={16} style={{ color: "var(--pr)" }} />
              <span>{t("Language")}</span>
            </div>
            <span className="text-[11px] font-medium flex items-center gap-1" style={{ color: "var(--mu)" }}>
              <span>{currentLanguage.flag}</span>
              <span>{t(currentLanguage.name)}</span>
            </span>
          </button>

          <div className="flex items-center justify-between px-2.5 py-1">
            <div className="flex items-center gap-2.5">
              {resolvedTheme === "dark" ? (
                <Moon size={16} style={{ color: "var(--prx)" }} />
              ) : (
                <Sun size={16} style={{ color: "var(--pr)" }} />
              )}
              <span>{t("Theme")}</span>
            </div>

            <div
              className="flex items-center p-0.5 rounded-full border"
              style={{ backgroundColor: "var(--pill)", borderColor: "var(--bd)" }}
            >
              <button
                type="button"
                onClick={() => setTheme("light")}
                className={`p-1.5 rounded-full transition-all ${
                  theme === "light" ? "bg-white text-black shadow-sm" : "text-[#6D7081] hover:text-black dark:text-sr-muted"
                }`}
                aria-label={t("Light mode")}
              >
                <Sun size={13} />
              </button>
              <button
                type="button"
                onClick={() => setTheme("dark")}
                className={`p-1.5 rounded-full transition-all ${
                  theme === "dark" ? "bg-sr-brand text-white shadow-sm" : "text-[#6D7081] hover:text-black dark:text-sr-muted"
                }`}
                aria-label={t("Dark mode")}
              >
                <Moon size={13} />
              </button>
              <button
                type="button"
                onClick={() => setTheme("system")}
                className={`p-1.5 rounded-full transition-all ${
                  theme === "system" ? "bg-white text-black shadow-sm" : "text-[#6D7081] hover:text-black dark:text-sr-muted"
                }`}
                aria-label={t("System theme")}
              >
                <Monitor size={13} />
              </button>
            </div>
          </div>
        </div>

        <div className="my-1.5 border-t" style={{ borderColor: "var(--bd)" }} />

        {/* Log In (ONLY when signed out) / Log Out (when signed in) */}
        {!user ? (
          <div className="pt-1.5 space-y-1.5">
            <button
              type="button"
              onClick={() => {
                const currentPath = typeof window !== "undefined" ? window.location.pathname : "/app/today";
                loginWithGoogle(currentPath);
                onClose();
              }}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-white text-black font-semibold text-xs hover:bg-gray-100 transition-colors shadow-sm"
            >
              <span>{t("Login with Google")}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const currentPath = typeof window !== "undefined" ? window.location.pathname : "/app/today";
                loginWithFacebook(currentPath);
                onClose();
              }}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-[#1877F2] text-white font-semibold text-xs hover:bg-[#166FE5] transition-colors shadow-sm"
            >
              <span>{t("Login with Facebook")}</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              logout();
              onClose();
            }}
            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-[#D63163] hover:bg-[#D63163]/10 transition-colors cursor-pointer"
          >
            <LogOut size={16} />
            <span className="font-semibold">{t("Log out")}</span>
          </button>
        )}
      </div>
    </>
  );
}
