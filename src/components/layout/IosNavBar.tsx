"use client";

import React from "react";
import Link from "next/link";
import { ChevronLeft, Sun, Moon, Bell } from "lucide-react";
import { useTheme } from "@/lib/theme/ThemeContext";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { useAuth } from "@/lib/auth/authContext";
import { MemberAvatar, getMemberFirstName } from "@/components/navigation/MemberAvatar";

interface IosNavBarProps {
  title: string;
  subtitle?: string;
  backHref?: string;
  backLabel?: string;
  action?: React.ReactNode;
}

export const IosNavBar: React.FC<IosNavBarProps> = ({
  title,
  subtitle,
  backHref,
  backLabel = "Back",
  action
}) => {
  const { resolvedTheme, toggleTheme } = useTheme();
  const { currentLanguage, setIsLanguageModalOpen } = useLanguage();
  const { user } = useAuth();
  const firstName = user ? getMemberFirstName(user.fullName, user.email) : "";

  return (
    <div className="w-full pt-safe pb-2">
      {/* Small top row with back button / member pill & action / theme toggles */}
      <div className="flex items-center justify-between min-h-[36px] mb-2 gap-2">
        {backHref ? (
          <Link
            href={backHref}
            className="inline-flex items-center gap-1 text-sm font-medium text-[#28DACC] active:opacity-70 transition-opacity"
          >
            <ChevronLeft size={20} />
            <span>{backLabel}</span>
          </Link>
        ) : (
          <div className="flex items-center gap-2 min-w-0">
            <span className="hidden sm:inline text-[11px] font-mono tracking-widest uppercase text-[#28DACC] font-bold">
              SHAPE RADAR
            </span>
            {user && (
              <Link
                href="/app/profile"
                className="lg:hidden inline-flex items-center gap-2 px-2 py-1 rounded-full bg-white/5 border border-white/10 min-w-0 max-w-[180px]"
              >
                <MemberAvatar
                  fullName={user.fullName}
                  email={user.email}
                  avatarUrl={user.avatarUrl}
                  sizeClass="w-5 h-5"
                  textClass="text-[9px]"
                />
                <span className="text-xs font-semibold text-[#F4F9FA] truncate">
                  {firstName}
                </span>
              </Link>
            )}
          </div>
        )}

        <div className="flex items-center gap-2 shrink-0">
          {action ? (
            action
          ) : (
            <>
              <Link
                href="/app/notifications"
                className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-[#A8C5CA] hover:text-[#28DACC] transition-colors border border-white/5"
                title="Notifications"
                aria-label="Notifications"
              >
                <Bell size={15} />
              </Link>

              <button
                type="button"
                onClick={() => setIsLanguageModalOpen(true)}
                className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white/5 hover:bg-white/10 text-xs text-[#E0E0E0] border border-white/5 transition-colors"
                title="Select Language"
              >
                <span>{currentLanguage.flag}</span>
                <span className="font-mono text-[10px] font-semibold">{currentLanguage.code.toUpperCase()}</span>
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-[#8E8E93] hover:text-[#28DACC] transition-colors border border-white/5"
                title={resolvedTheme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
                aria-label="Toggle theme"
              >
                {resolvedTheme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
              </button>
            </>
          )}
        </div>
      </div>

      <div className="mt-1">
        <h1 className="text-3xl md:text-4xl font-extrabold text-[#F4F9FA] light:text-[#0F172A] tracking-tight">
          {title}
        </h1>
        {subtitle && (
          <p className="text-sm text-[#A8C5CA] light:text-[#64748B] mt-1 font-normal">
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
};
