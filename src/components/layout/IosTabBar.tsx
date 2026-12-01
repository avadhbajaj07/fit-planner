"use client";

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
  const pathname = usePathname();
  const { user } = useAuth();
  const isDashboard = pathname === "/app/today";

  const tabs = [
    { name: "Today", href: "/app/today", icon: Dumbbell },
    { name: "Plan", href: "/app/plan", icon: CalendarDays },
    { name: "Library", href: "/app/exercises", icon: BookOpen },
    { name: "Progress", href: "/app/progress", icon: LineChart },
    { name: "Nutrition", href: "/app/nutrition", icon: Apple },
    { name: "Profile", href: "/app/profile", icon: User }
  ];

  const firstName = user ? getMemberFirstName(user.fullName, user.email) : "";

  return (
    <>
      {/* MOBILE BOTTOM TAB BAR (Fixed directly to bottom of viewport) */}
      {!isDashboard && (
        <nav
          aria-label="Mobile Navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-sr-canvas/95 backdrop-blur-2xl border-t border-sr-line/50 pb-[max(env(safe-area-inset-bottom,0px),6px)] pt-1 shadow-[0_-8px_24px_rgba(0,0,0,0.6)]"
        >
          <div className="h-[50px] flex items-center justify-around px-2 max-w-md mx-auto">
            {tabs.map((tab) => {
              const isActive = pathname.startsWith(tab.href);
              const Icon = tab.icon;

              return (
                <Link
                  key={tab.name}
                  href={tab.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`min-w-0 min-h-11 flex-1 flex flex-col items-center justify-center rounded-lg py-1 transition-colors select-none ${
                    isActive ? "bg-sr-raised text-sr-accent" : "text-[#8E8E93] hover:text-white"
                  }`}
                >
                  <Icon
                    size={22}
                    className={`transition-transform duration-200 ${
                      isActive ? "scale-110 stroke-[2.5]" : "stroke-[1.8]"
                    }`}
                  />
                  <span
                    className={`text-[11px] mt-0.5 tracking-tight ${
                      isActive ? "font-semibold" : "font-normal"
                    }`}
                  >
                    {tab.name}
                  </span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}

      {/* DESKTOP SIDEBAR (Large Screens) */}
      <aside className="hidden lg:flex flex-col w-64 bg-[#0A0A0A] backdrop-blur-xl border-r border-[#1F1F1F] p-6 min-h-screen shrink-0">
        <div className="flex items-center gap-2.5 mb-6">
          <div className="w-9 h-9 rounded-xl bg-[#121212] border border-sr-accent/40 flex items-center justify-center text-sr-accent font-bold">
            <Dumbbell size={20} />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-white">
              SHAPE RADAR
            </div>
            <div className="text-[10px] font-mono text-sr-accent tracking-widest uppercase">
              Member Platform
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
                Welcome back, {firstName}
              </div>
              <div className="text-[10px] font-mono text-sr-accent truncate">
                {user.membershipStatus === "active" ? "Active Member" : "Free Member"}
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
                    ? "bg-sr-raised text-sr-accent border border-sr-accent/30 shadow-[0_0_15px_rgba(40,218,204,0.12)] font-semibold"
                    : "text-sr-muted hover:text-sr-ink hover:bg-sr-raised/50"
                }`}
              >
                <Icon size={18} className={isActive ? "bg-sr-raised text-sr-accent" : ""} />
                <span>{tab.name}</span>
              </Link>
            );
          })}

          <div className="pt-3 mt-3 border-t border-[#1F1F1F] space-y-1.5">
            <Link
              href="/app/referrals"
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-medium transition-all ${
                pathname.startsWith("/app/referrals")
                  ? "bg-sr-raised text-sr-accent border border-sr-accent/30 font-semibold"
                  : "text-sr-muted hover:text-sr-ink hover:bg-sr-raised/50"
              }`}
            >
              <Gift size={18} />
              <span>Invite Friends</span>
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
              <span>Notifications</span>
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
                <span>Coach &amp; Admin</span>
              </Link>
            )}
          </div>
        </nav>

        <div className="pt-4 border-t border-sr-line/40">
          <div className="p-3 rounded-2xl bg-sr-raised border border-sr-line/50">
            <div className="text-[10px] font-mono uppercase text-sr-muted">Membership</div>
            <Link
              href="/membership"
              className="text-xs font-semibold text-[#28DA8B] mt-0.5 flex items-center gap-1.5 hover:underline"
            >
              <span className="w-2 h-2 rounded-full bg-[#28DA8B] animate-pulse" />
              {user?.membershipStatus === "active" ? "Active Membership" : "View Membership Plans"}
            </Link>
          </div>
        </div>
      </aside>
    </>
  );
};
