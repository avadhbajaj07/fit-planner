"use client";

import { useLanguage } from "@/lib/i18n/LanguageContext";
import { BrandMark } from "@/components/brand/BrandMark";
import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  Dumbbell,
  LineChart,
  Apple,
  User,
  BookOpen,
  Gift,
  Bell,
  ShieldAlert
} from "lucide-react";
import { useAuth } from "@/lib/auth/authContext";
import { MemberAvatar, getMemberFirstName } from "@/components/navigation/MemberAvatar";

export const IosTabBar: React.FC = () => {
  const { t } = useLanguage();
  const pathname = usePathname();
  const { user } = useAuth();
  const isWorkout = pathname.startsWith("/app/workout/");

  const tabs = [
    { name: "Today", href: "/app/today", icon: Dumbbell },
    { name: "Plan", href: "/app/plan", icon: CalendarDays },
    { name: "Exercises", href: "/app/exercises", icon: BookOpen },
    { name: "Progress", href: "/app/progress", icon: LineChart },
    { name: "Nutrition", href: "/app/nutrition", icon: Apple },
    { name: "Profile", href: "/app/profile", icon: User }
  ];

  const mobileTabs = tabs.filter(({ name }) => name !== "Progress");
  const activeMobileIndex = mobileTabs.findIndex(({ href }) =>
    pathname === href || pathname.startsWith(href + "/")
  );

  const ActiveIcon = mobileTabs[activeMobileIndex]?.icon;

  const firstName = user ? getMemberFirstName(user.fullName, user.email) : "";

  return (
    <>
      {!isWorkout && (
        <nav
          aria-label={t("Mobile Navigation")}
          className="member-tab-bar lg:hidden"
          data-has-active={activeMobileIndex >= 0}
          style={{ "--member-tab-center": `${(activeMobileIndex + 0.5) * 100 / mobileTabs.length}%` } as React.CSSProperties}
        >
          <div className="member-tab-bar-surface" aria-hidden="true" />
          <div className="member-tab-indicator" aria-hidden="true">
            {ActiveIcon && <ActiveIcon size={21} />}
          </div>
          {mobileTabs.map((tab, index) => {
            const isActive = index === activeMobileIndex;
            const Icon = tab.icon;

            return (
              <Link
                key={tab.name}
                href={tab.href}
                aria-current={isActive ? "page" : undefined}
                className="member-tab"
              >
                <span className="member-tab-icon" aria-hidden="true"><Icon size={21} /></span>
                <span className="member-tab-label">{t(tab.name)}</span>
              </Link>
            );
          })}
        </nav>
      )}

      {/* DESKTOP SIDEBAR (Large Screens) */}
      <aside className="hidden lg:flex flex-col w-64 bg-sr-panel border-r border-sr-line p-6 min-h-screen shrink-0">
        <div className="flex items-center gap-2.5 mb-6">
          <BrandMark decorative />
          <div>
            <div className="text-sm font-bold tracking-tight text-sr-ink">
              {t("SHAPE RADAR")}
            </div>
            <div className="text-[10px] font-mono text-sr-accent tracking-widest uppercase">
              {t("Member Platform")}
            </div>
          </div>
        </div>

        {/* Personalized Member Identity Card */}
        {user && (
          <Link
            href="/app/profile"
            className="mb-6 p-3 rounded-2xl bg-sr-panel/60 border border-sr-line/50 hover:border-sr-accent/50 transition-colors flex items-center gap-3"
          >
            <MemberAvatar
              fullName={user.fullName}
              email={user.email}
              avatarUrl={user.avatarUrl}
              sizeClass="w-9 h-9"
              textClass="text-xs"
            />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-sr-ink truncate">
                {t("Welcome back,") + " "} {firstName}
              </div>
              <div className="text-[10px] font-mono text-sr-accent truncate">
                {user.membershipStatus === "active" ? t("Active Member") : t("Membership Inactive")}
              </div>
            </div>
          </Link>
        )}

        <nav className="flex-1 space-y-1.5">
          {tabs.map((tab) => {
            const isActive = pathname.startsWith(tab.href);
            const Icon = tab.icon;

            return (
              <Link
                key={tab.name}
                href={tab.href}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-medium transition-all ${
                  isActive
                    ? "bg-sr-raised text-sr-accent border border-sr-accent/30 shadow-[0_0_15px_rgba(255,48,56,0.12)] font-semibold"
                    : "text-sr-muted hover:text-sr-ink hover:bg-sr-raised/50"
                }`}
              >
                <Icon size={18} className={isActive ? "bg-sr-raised text-sr-accent" : ""} />
                <span>{t(tab.name)}</span>
              </Link>
            );
          })}

          <div className="pt-3 mt-3 border-t border-sr-line space-y-1.5">
            <Link
              href="/tools"
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-medium transition-all ${
                pathname.startsWith("/tools")
                  ? "bg-sr-raised text-sr-accent border border-sr-accent/30 font-semibold"
                  : "text-sr-muted hover:text-sr-ink hover:bg-sr-raised/50"
              }`}
            >
              <LineChart size={18} />
              <span>{t("Tools & Calculators")}</span>
            </Link>

            <Link
              href="/app/referrals"
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-medium transition-all ${
                pathname.startsWith("/app/referrals")
                  ? "bg-sr-raised text-sr-accent border border-sr-accent/30 font-semibold"
                  : "text-sr-muted hover:text-sr-ink hover:bg-sr-raised/50"
              }`}
            >
              <Gift size={18} />
              <span>{t("Invite Friends")}</span>
            </Link>

            <Link
              href="/app/notifications"
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-medium transition-all ${
                pathname.startsWith("/app/notifications")
                  ? "bg-sr-raised text-sr-accent border border-sr-accent/30 font-semibold"
                  : "text-sr-muted hover:text-sr-ink hover:bg-sr-raised/50"
              }`}
            >
              <Bell size={18} />
              <span>{t("Notifications")}</span>
            </Link>

            <Link
              href="/app/billing"
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-medium transition-all ${
                pathname.startsWith("/app/billing")
                  ? "bg-sr-raised text-sr-accent border border-sr-accent/30 font-semibold"
                  : "text-sr-muted hover:text-sr-ink hover:bg-sr-raised/50"
              }`}
            >
              <CalendarDays size={18} />
              <span>{t("Billing & Plans")}</span>
            </Link>

            {(user?.role === "admin" || user?.role === "coach") && (
              <Link
                href="/app/coach"
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-medium transition-all ${
                  pathname.startsWith("/app/coach")
                    ? "bg-sr-brand/20 text-sr-accent border border-sr-brand/40 font-semibold"
                    : "text-sr-muted hover:text-sr-ink hover:bg-sr-raised/50"
                }`}
              >
                <ShieldAlert size={18} />
                <span>{t("Coach & Admin")}</span>
              </Link>
            )}

            {user?.role === "admin" && (
              <Link
                href="/app/admin/payments"
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-medium transition-all ${
                  pathname.startsWith("/app/admin/payments")
                    ? "bg-sr-brand/20 text-sr-accent border border-sr-brand/40 font-semibold"
                    : "text-sr-muted hover:text-sr-ink hover:bg-sr-raised/50"
                }`}
              >
                <ShieldAlert size={18} />
                <span>{t("Payment Ops")}</span>
              </Link>
            )}
          </div>
        </nav>

        <div className="pt-4 border-t border-sr-line/40">
          <div className="p-3 rounded-2xl bg-sr-raised border border-sr-line/50">
            <div className="text-[10px] font-mono uppercase text-sr-muted">{t("Membership")}</div>
            <Link
              href="/membership"
              className="text-xs font-semibold text-[#28DA8B] mt-0.5 flex items-center gap-1.5 hover:underline"
            >
              <span className="w-2 h-2 rounded-full bg-[#28DA8B] animate-pulse" />
              {user?.membershipStatus === "active" ? t("Active Membership") : t("View Membership Plans")}
            </Link>
          </div>
        </div>
      </aside>
    </>
  );
};
