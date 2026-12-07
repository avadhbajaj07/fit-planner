"use client";

import { BrandMark } from "@/components/brand/BrandMark";
import React from "react";
import Link from "next/link";
import {
  X,
  Home,
  Dumbbell,
  Apple,
  LineChart,
  Heart,
  ChevronRight,
  User,
  Sparkles,
  ClipboardList
} from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { useAuth } from "@/lib/auth/authContext";

interface MobileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenProfile: () => void;
}

export function MobileDrawer({ isOpen, onClose, onOpenProfile }: MobileDrawerProps) {
  const { t, currentLanguage, setIsLanguageModalOpen } = useLanguage();
  const { user } = useAuth();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex">
      {/* Dark scrim 40% behind it */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Side Drawer (slides from left, 320px) */}
      <div
        className="relative w-[320px] max-w-[85vw] h-full flex flex-col justify-between border-r shadow-2xl z-10 select-none animate-in slide-in-from-left duration-200"
        style={{
          backgroundColor: "var(--card)",
          borderColor: "var(--bd)",
          color: "var(--tx)"
        }}
      >
        <div className="overflow-y-auto no-scrollbar p-4 space-y-4">
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: "var(--bd)" }}>
            <Link href="/" onClick={onClose} className="flex items-center gap-2">
              <BrandMark size={32} decorative />
              <span className="font-bold text-base tracking-tight" style={{ color: "var(--tx)" }}>
                {t("Shape Radar")}
              </span>
            </Link>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
              style={{ color: "var(--mu)" }}
            >
              <X size={18} />
            </button>
          </div>

          {/* Banners */}
          <div className="space-y-2">
            {/* Gradient SALE OF THE YEAR Banner */}
            <Link
              href="/membership"
              onClick={onClose}
              className="block p-3.5 rounded-[16px] text-white cursor-pointer transition-transform active:scale-[0.99] relative overflow-hidden"
              style={{
                background: "linear-gradient(135deg, #1D1536 0%, #2E1B58 50%, #4D2678 100%)",
                border: "1px solid rgba(255,133,138, 0.3)"
              }}
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-bold tracking-wider uppercase flex items-center gap-1.5 text-white/90">
                    <Sparkles size={12} className="text-sr-accent" />
                    <span>{t("SALE OF THE YEAR")}</span>
                  </div>
                  <div className="text-sm font-medium text-white/90 mt-0.5">{t("Grab your deals")}</div>
                </div>
                <ChevronRight size={16} className="text-white/80" />
              </div>
            </Link>

            {/* Green FREE PLANS / PRODUCTS Banner */}
            <Link
              href="/assessment?mode=express"
              onClick={onClose}
              className="block p-3.5 rounded-[16px] text-white cursor-pointer transition-transform active:scale-[0.99]"
              style={{
                backgroundColor: "#008361",
                border: "1px solid rgba(255, 255, 255, 0.2)"
              }}
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-bold tracking-wider uppercase text-white/90">
                    {t("FREE PLANS")}
                  </div>
                  <div className="text-sm font-medium text-white/90 mt-0.5">{t("Grab your 2 free plans")}</div>
                </div>
                <ChevronRight size={16} className="text-white/80" />
              </div>
            </Link>
          </div>

          {/* Navigation Items (Home, Agent, Workouts, Nutrition, Progress, Recovery, More services) */}
          <nav className="space-y-1 text-sm font-medium">
            <Link
              href="/"
              onClick={onClose}
              className="flex items-center gap-3 px-3 py-2.5 rounded-[12px] font-bold transition-colors"
              style={{
                backgroundColor: "var(--bg)",
                color: "var(--pr)"
              }}
            >
              <Home size={18} />
              <span>{t("Home")}</span>
            </Link>

            <Link
              href="/app/today"
              onClick={onClose}
              className="flex items-center justify-between px-3 py-2.5 rounded-[12px] hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
            >
              <div className="flex items-center gap-3">
                <Dumbbell size={18} style={{ color: "var(--prx)" }} />
                <span>{t("Today's Workout")}</span>
              </div>
              <ChevronRight size={15} style={{ color: "var(--mu)" }} />
            </Link>

            <Link
              href="/tools"
              onClick={onClose}
              className="flex items-center justify-between px-3 py-2.5 rounded-[12px] hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
            >
              <div className="flex items-center gap-3">
                <LineChart size={18} style={{ color: "var(--prx)" }} />
                <span>{t("Tools & Calculators")}</span>
              </div>
              <ChevronRight size={15} style={{ color: "var(--mu)" }} />
            </Link>

            <Link
              href="/app/exercises"
              onClick={onClose}
              className="flex items-center justify-between px-3 py-2.5 rounded-[12px] hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
            >
              <div className="flex items-center gap-3">
                <Dumbbell size={18} style={{ color: "var(--prx)" }} />
                <span>{t("Exercise Library")}</span>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--prt)] text-[var(--prx)]">
                708
              </span>
            </Link>

            <Link
              href="/#workout-plan"
              onClick={onClose}
              className="flex items-center justify-between px-3 py-2.5 rounded-[12px] hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
            >
              <div className="flex items-center gap-3">
                <Dumbbell size={18} />
                <span>{t("Workouts & Splits")}</span>
              </div>
              <ChevronRight size={15} style={{ color: "var(--mu)" }} />
            </Link>

            <Link
              href="/#nutrition"
              onClick={onClose}
              className="flex items-center justify-between px-3 py-2.5 rounded-[12px] hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
            >
              <div className="flex items-center gap-3">
                <Apple size={18} />
                <span>{t("Nutrition & Macros")}</span>
              </div>
              <ChevronRight size={15} style={{ color: "var(--mu)" }} />
            </Link>

            <Link
              href="/#progressive-overload"
              onClick={onClose}
              className="flex items-center justify-between px-3 py-2.5 rounded-[12px] hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
            >
              <div className="flex items-center gap-3">
                <LineChart size={18} />
                <span>{t("Strength Progress")}</span>
              </div>
              <ChevronRight size={15} style={{ color: "var(--mu)" }} />
            </Link>

            <Link
              href="/#pros"
              onClick={onClose}
              className="flex items-center justify-between px-3 py-2.5 rounded-[12px] hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
            >
              <div className="flex items-center gap-3">
                <Heart size={18} />
                <span>{t("Recovery & Rest")}</span>
              </div>
              <ChevronRight size={15} style={{ color: "var(--mu)" }} />
            </Link>

            <Link
              href="/assessment"
              onClick={onClose}
              className="flex items-center justify-between px-3 py-2.5 rounded-[12px] hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
            >
              <div className="flex items-center gap-3">
                <ClipboardList size={18} />
                <span>{t("Fitness Assessment")}</span>
              </div>
              <ChevronRight size={15} style={{ color: "var(--mu)" }} />
            </Link>

            <Link
              href="/app/referrals"
              onClick={onClose}
              className="flex items-center justify-between px-3 py-2.5 rounded-[12px] hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
            >
              <div className="flex items-center gap-3">
                <Sparkles size={18} style={{ color: "var(--pr)" }} />
                <span>{t("Invite Friends")}</span>
              </div>
              <ChevronRight size={15} style={{ color: "var(--mu)" }} />
            </Link>
          </nav>
        </div>

        {/* Bottom Bar: Language + My account */}
        <div
          className="p-4 border-t flex items-center justify-between text-xs"
          style={{
            borderColor: "var(--bd)",
            backgroundColor: "var(--pill)"
          }}
        >
          <button
            type="button"
            onClick={() => {
              setIsLanguageModalOpen(true);
              onClose();
            }}
            className="flex items-center gap-2 px-3 py-2 rounded-lg font-medium border"
            style={{
              backgroundColor: "var(--card)",
              borderColor: "var(--bd)"
            }}
          >
            <span>{currentLanguage.flag}</span>
            <span>{currentLanguage.code.toUpperCase()}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenProfile();
            }}
            className="flex items-center gap-2 px-3 py-2 rounded-lg font-medium text-white"
            style={{ backgroundColor: "var(--pr)" }}
          >
            <User size={15} />
            <span>{user ? t("My account") : t("Sign in")}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
