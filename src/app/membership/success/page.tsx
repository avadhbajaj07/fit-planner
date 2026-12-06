"use client";

import { useLanguage } from "@/lib/i18n/LanguageContext";
import { BrandMark } from "@/components/brand/BrandMark";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import confetti from "canvas-confetti";
import { CheckCircle2, ArrowRight, Sparkles, Check } from "lucide-react";
import { useAuth } from "@/lib/auth/authContext";
import { supabase } from "@/lib/supabase/client";

export default function MembershipSuccessPage() {
  const { t } = useLanguage();
  const [prepProgress, setPrepProgress] = useState(0);
  const [prepStepIndex, setPrepStepIndex] = useState(0);
  const { user, isLoading, refreshProfile } = useAuth();
  const isEupago = process.env.NEXT_PUBLIC_PAYMENT_PROVIDER === "eupago";
  const [eupagoAccess, setEupagoAccess] = useState<"checking" | "active" | "inactive">("checking");
  const [purchaseId, setPurchaseId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setPurchaseId(new URLSearchParams(window.location.search).get("purchase"));
    }
  }, []);

  useEffect(() => {
    if (!isEupago) return;
    if (isLoading) return;
    if (!user || user.isDemoAccount || !supabase) {
      setEupagoAccess("inactive");
      return;
    }

    let active = true;
    async function verifyAccess() {
      if (!supabase || !user) return;
      const pid = new URLSearchParams(window.location.search).get("purchase");
      const token = (await supabase.auth.getSession())?.data.session?.access_token;

      if (pid && token) {
        await fetch("/api/billing/eupago/reconcile", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ purchaseId: pid }),
          cache: "no-store"
        }).catch(() => undefined);
      }

      const { data } = await supabase
        .from("subscriptions")
        .select("status, current_period_end, provider")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!active) return;
      const valid =
        data?.provider === "eupago" &&
        data.status === "active" &&
        !!data.current_period_end &&
        new Date(data.current_period_end).getTime() > Date.now();

      if (valid) {
        await refreshProfile().catch(() => undefined);
        setEupagoAccess("active");
      } else {
        setEupagoAccess("inactive");
      }
    }

    verifyAccess();
    return () => {
      active = false;
    };
  }, [isEupago, isLoading, user, refreshProfile]);

  useEffect(() => {
    if (isEupago && eupagoAccess !== "active") return;
    try {
      confetti({
        particleCount: 65,
        spread: 75,
        origin: { y: 0.6 },
        colors: ["#ff858a", "#28DACC", "#FFFFFF"]
      });
    } catch {
      // ignore
    }

    const interval = setInterval(() => {
      setPrepProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          return 100;
        }
        const next = prev + 5;
        if (next > 30 && next <= 60) setPrepStepIndex(1);
        else if (next > 60 && next <= 85) setPrepStepIndex(2);
        else if (next > 85) setPrepStepIndex(3);
        return next;
      });
    }, 80);

    return () => clearInterval(interval);
  }, [isEupago, eupagoAccess]);

  if (isEupago && eupagoAccess !== "active") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-sr-canvas px-4 text-sr-ink">
        <section className="max-w-md space-y-4 rounded-3xl border border-sr-line bg-sr-panel p-7 text-center">
          <div className="flex justify-center"><BrandMark size={38} /></div>
          <h1 className="text-2xl font-bold">
            {eupagoAccess === "checking" ? t("Checking payment confirmation…") : t("Payment not yet confirmed")}
          </h1>
          <p className="text-sm text-sr-muted">
            {t("Membership access activates strictly after Eupago verifies your payment server-side.")}
          </p>
          <div className="flex flex-col gap-2 pt-2">
            {purchaseId && (
              <Link
                href={`/membership/payment-pending?purchase=${encodeURIComponent(purchaseId)}`}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-sr-brand px-4 text-sm font-bold text-white"
              >
                {t("Check Pending Payment Status")}
              </Link>
            )}
            <Link href="/membership" className="inline-flex min-h-11 items-center justify-center text-sm text-sr-accent underline">
              {t("Back to plans")}
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-sr-canvas text-sr-ink flex flex-col justify-between p-4 md:p-8 selection:bg-sr-accent selection:text-[#000000]">
      <div className="max-w-md w-full mx-auto my-auto text-center space-y-6">
        <div className="flex justify-center"><BrandMark size={48} /></div>
        <div className="w-16 h-16 rounded-3xl bg-sr-accent/15 text-sr-accent flex items-center justify-center mx-auto border border-sr-accent/30 shadow-[0_0_24px_rgba(255,48,56,0.25)]">
          <CheckCircle2 size={36} />
        </div>

        <div>
          <span className="text-xs font-mono uppercase tracking-widest text-sr-accent">
            {t("STEP 5 & 6 · ACCESS ACTIVATED")}
          </span>
          <h1 className="text-2xl md:text-3xl font-extrabold text-[#FFFFFF] mt-1 tracking-tight">
            {t("Personalized Plans Prepared")}
          </h1>
          <p className="text-xs text-[#8E8E93] mt-2 leading-relaxed">
            {t("Your payment is verified and your customized training macrocycle and nutrition guidance are fully synthesized.")}
          </p>
        </div>

        <div className="p-5 rounded-3xl bg-[#0E0E0E] border border-[#1F1F1F] text-left space-y-3">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-white flex items-center gap-1.5">
              <Sparkles size={14} className="text-sr-accent" />
              <span>{t("Step 6: Plan Preparation Engine")}</span>
            </span>
            <span className="font-mono text-sr-accent">{prepProgress}%</span>
          </div>

          <div className="w-full bg-[#1A1A1A] h-2 rounded-full overflow-hidden">
            <div
              className="bg-sr-accent h-full rounded-full transition-all duration-150 shadow-[0_0_8px_#ff858a]"
              style={{ width: `${prepProgress}%` }}
            />
          </div>

          <div className="space-y-2 pt-2 text-xs">
            {[
              { label: "Deterministic progressive overload rules loaded", done: prepStepIndex >= 0 },
              { label: "Curated exercise library filtered for restrictions", done: prepStepIndex >= 1 },
              { label: "Allergen-free macronutrient targets calculated", done: prepStepIndex >= 2 },
              { label: "Customer Dashboard & Billing unlocked", done: prepStepIndex >= 3 }
            ].map((item, idx) => (
              <div
                key={idx}
                className={`flex items-center gap-2.5 transition-colors ${item.done ? "text-sr-ink" : "text-[#555555]"}`}
              >
                <div
                  className={`w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold ${
                    item.done ? "bg-sr-brand text-white" : "bg-[#1A1A1A] text-[#444444]"
                  }`}
                >
                  {item.done ? <Check size={10} strokeWidth={3} /> : idx + 1}
                </div>
                <span className="text-[11px]">{t(item.label)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="pt-2 space-y-2">
          <Link
            href="/app/today"
            className="w-full h-14 rounded-2xl bg-sr-brand text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(255,48,56,0.35)] active:scale-95 transition-all hover:bg-sr-brand-hover"
          >
            <span>{t("Open Customer Dashboard")}</span>
            <ArrowRight size={18} strokeWidth={3} />
          </Link>
          <Link
            href="/app/billing"
            className="block text-xs font-semibold text-sr-accent hover:underline"
          >
            {t("View receipt & billing details")}
          </Link>
        </div>
      </div>

      <footer className="text-center text-[11px] text-[#666666] pb-safe">
        {t("Shape Radar · Member Platform")}
      </footer>
    </div>
  );
}
