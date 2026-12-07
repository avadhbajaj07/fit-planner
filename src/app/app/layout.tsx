"use client";

import React, { Suspense, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Lock, ArrowRight, LogOut } from "lucide-react";
import { IosTabBar } from "@/components/layout/IosTabBar";
import { IosPwaInstallPrompt } from "@/components/layout/IosPwaInstallPrompt";
import { useAuth } from "@/lib/auth/authContext";
import { determineAccessLevel } from "@/lib/billing/subscriptionGating";
import { useLanguage } from "@/lib/i18n/LanguageContext";

function AppLayoutInner({ children }: { children: React.ReactNode }) {
  const { user, isLoading, logout } = useAuth();
  const { t } = useLanguage();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then((reg) => console.log("PWA service worker registered:", reg.scope))
        .catch((err) => console.warn("PWA registration:", err));
    }
  }, []);

  useEffect(() => {
    if (!isLoading && !user) {
      const target = pathname && pathname.startsWith("/") ? pathname : "/app/today";
      router.replace(`/auth/login?next=${encodeURIComponent(target)}`);
    }
  }, [isLoading, user, pathname, router]);

  const accessLevel = determineAccessLevel(user);
  const isBillingOrCoachRoute =
    pathname === "/app/billing" || pathname?.startsWith("/app/coach");
  const hasFullAppAccess =
    accessLevel === "admin" ||
    user?.role === "coach" ||
    accessLevel === "active_subscriber";

  const showPaywall = !isLoading && !!user && !hasFullAppAccess && !isBillingOrCoachRoute;

  return (
    <div className="min-h-[100dvh] bg-sr-canvas text-sr-ink flex flex-col lg:flex-row selection:bg-sr-accent selection:text-[#000000]">
      {/* Desktop Sidebar + Mobile Bottom Tab Bar */}
      <Suspense fallback={<div className="h-[49px] bg-sr-canvas" />}>
        <IosTabBar />
      </Suspense>

      {/* Main Content Area */}
      <div className="member-content min-w-0 flex-1 flex flex-col min-h-[100dvh] pb-safe lg:pb-8 overflow-y-auto">
        {isLoading || !user ? (
          <div className="p-6 text-xs text-sr-muted">{t("Loading Athlete OS...")}</div>
        ) : showPaywall ? (
          <div className="flex-1 flex items-center justify-center p-5">
            <div className="max-w-md w-full rounded-3xl border border-sr-line bg-sr-panel p-6 sm:p-8 text-center space-y-5">
              <div className="mx-auto w-12 h-12 rounded-2xl bg-sr-brand/15 border border-sr-brand/30 flex items-center justify-center text-sr-accent">
                <Lock size={22} />
              </div>
              <div className="space-y-2">
                <h1 className="text-xl font-black text-sr-ink">{t("Active Membership Required")}</h1>
                <p className="text-xs leading-relaxed text-sr-muted">
                  {t("Free accounts are disabled. Complete your full-price payment or redeem a valid coupon code on the Membership page to unlock workouts, nutrition, and progress tracking.")}
                </p>
              </div>
              <div className="space-y-2.5">
                <Link
                  href="/membership"
                  className="w-full h-12 rounded-2xl bg-sr-brand text-white font-bold text-sm flex items-center justify-center gap-2 hover:bg-sr-brand-hover"
                >
                  <span>{t("Activate Membership / Enter Coupon Code")}</span>
                  <ArrowRight size={16} />
                </Link>
                <Link
                  href="/app/billing"
                  className="w-full h-11 rounded-2xl border border-sr-line bg-sr-canvas text-xs font-semibold text-sr-ink flex items-center justify-center hover:border-sr-accent/50"
                >
                  {t("View Billing Status")}
                </Link>
                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                    router.replace("/auth/login");
                  }}
                  className="w-full h-10 rounded-xl text-xs text-sr-muted hover:text-sr-ink inline-flex items-center justify-center gap-1.5"
                >
                  <LogOut size={14} />
                  <span>{t("Log out")}</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <Suspense fallback={<div className="p-6 text-xs text-sr-muted">{t("Loading Athlete OS...")}</div>}>
            {children}
          </Suspense>
        )}
      </div>

      {/* iOS PWA Install Prompt Sheet for Safari Users */}
      <IosPwaInstallPrompt />
    </div>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-[100dvh] bg-sr-canvas" />}>
      <AppLayoutInner>{children}</AppLayoutInner>
    </Suspense>
  );
}
