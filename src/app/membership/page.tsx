"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Check,
  Sparkles,
  AlertTriangle,
  ChevronLeft,
  ArrowRight,
  Lock,
  Calendar
} from "lucide-react";
import { DEFAULT_MEMBERSHIP_PLANS, formatPrice } from "@/lib/billing/plans";
import { CurrencyCode, MembershipPlan } from "@/lib/billing/types";
import { useAuth } from "@/lib/auth/authContext";
import { supabase } from "@/lib/supabase/client";

export default function MembershipPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [selectedCurrency, setSelectedCurrency] = useState<CurrencyCode>("EUR");
  const [selectedPlanId, setSelectedPlanId] = useState("plan_3_month");
  const [isProcessing, setIsProcessing] = useState(false);
  const [setupNotice, setSetupNotice] = useState<string | null>(null);
  const [subRecord, setSubRecord] = useState<any>(null);
  const [daysRemaining, setDaysRemaining] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    async function loadSub() {
      if (supabase && user && !user.isDemoAccount) {
        const { data } = await supabase
          .from("subscriptions")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle();
        if (data && active) {
          setSubRecord(data);
          if (data.current_period_end) {
            setDaysRemaining(
              Math.max(0, Math.ceil((new Date(data.current_period_end).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
            );
          }
        }
      }
    }
    loadSub();
    return () => {
      active = false;
    };
  }, [user]);

  const handleCheckout = async (plan: MembershipPlan) => {
    setIsProcessing(true);
    setSetupNotice(null);

    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (supabase) {
        const { data: sessionData } = await supabase.auth.getSession();
        if (sessionData?.session?.access_token) {
          headers["Authorization"] = `Bearer ${sessionData.session.access_token}`;
        }
      }

      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers,
        body: JSON.stringify({
          planId: plan.id,
          currency: selectedCurrency,
          tierMonths: plan.tierMonths
        })
      });

      if (res.status === 401) {
        router.push("/auth/login?next=/membership");
        return;
      }

      const data = await res.json();

      if (data.status === "redirect" && data.checkoutUrl) {
        window.location.assign(data.checkoutUrl);
      } else if (data.status === "setup_required") {
        setSetupNotice(data.errorMessage);
      } else {
        setSetupNotice(data.errorMessage || data.error || "Checkout is currently restricted.");
      }
    } catch (e: any) {
      setSetupNotice("Network error initiating checkout: " + e.message);
    } finally {
      setIsProcessing(false);
    }
  };

  const isExpiringSoon = subRecord?.status === "active" && daysRemaining !== null && daysRemaining <= 7;

  return (
    <div className="min-h-screen bg-[#07151D] text-[#F4F9FA] flex flex-col justify-between p-4 md:p-8">
      <header className="pt-safe max-w-4xl mx-auto w-full flex items-center justify-between pb-4 border-b border-[#28525B]/40">
        <Link
          href="/app/profile"
          className="inline-flex items-center gap-1 text-sm font-medium text-[#28DACC] active:opacity-70"
        >
          <ChevronLeft size={20} />
          <span>Profile</span>
        </Link>
        <span className="text-[11px] font-mono tracking-widest uppercase text-[#A8C5CA]">
          MEMBERSHIP &amp; LIFECYCLE
        </span>
        <div className="w-16" />
      </header>

      <main className="max-w-4xl w-full mx-auto my-auto py-6 space-y-6">
        {/* CURRENT MEMBERSHIP STATUS BANNER */}
        {user && (
          <div className="p-4 rounded-2xl bg-[#102831] border border-[#28525B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Calendar size={14} className="text-[#28DACC]" />
                <span className="text-xs font-bold text-[#F4F9FA]">
                  Status:{" "}
                  {user.membershipStatus === "active"
                    ? subRecord?.is_sandbox
                      ? "Test Membership Active"
                      : "Paid Membership Active"
                    : user.membershipStatus === "expired"
                    ? "Expired (Historical Data Preserved)"
                    : subRecord?.status === "canceled"
                    ? "Cancelled"
                    : "No Active Membership"}
                </span>
              </div>
              {subRecord && (
                <p className="text-[11px] text-[#A8C5CA]">
                  Term: {subRecord.tier_months}-Month · Start:{" "}
                  {subRecord.current_period_start
                    ? new Date(subRecord.current_period_start).toLocaleDateString("en-GB")
                    : "—"}{" "}
                  · Expiry:{" "}
                  {subRecord.current_period_end
                    ? new Date(subRecord.current_period_end).toLocaleDateString("en-GB")
                    : "—"}
                  {daysRemaining !== null && ` (${daysRemaining} days remaining)`}
                </p>
              )}
              {isExpiringSoon && (
                <p className="text-[11px] font-semibold text-[#FFB020]">
                  Expiring soon: Renew below to maintain uninterrupted workout week access.
                </p>
              )}
            </div>

            {user.membershipStatus === "active" && subRecord?.is_sandbox && (
              <Link
                href="/membership/sandbox-checkout?action=manage"
                className="px-3.5 py-2 rounded-xl bg-[#07151D] border border-[#28525B] text-xs font-semibold text-[#28DACC] shrink-0"
              >
                Manage Test Plan
              </Link>
            )}
          </div>
        )}

        <div className="text-center max-w-xl mx-auto">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#28DACC]/15 text-[#28DACC] border border-[#28DACC]/30 text-xs font-semibold mb-3">
            <Sparkles size={14} />
            <span>Select Your Training Horizon</span>
          </div>
          <h1 className="text-3xl md:text-4xl font-extrabold text-[#F4F9FA] tracking-tight">
            Unlock Complete Progression
          </h1>
          <p className="text-xs text-[#A8C5CA] mt-2 leading-relaxed">
            Program progression and membership duration are tracked independently—your logged history is never deleted if a membership expires.
          </p>

          <div className="mt-5 inline-flex p-1 rounded-2xl bg-[#102831] border border-[#28525B]">
            {(["EUR", "CHF", "USD"] as CurrencyCode[]).map((cur) => (
              <button
                key={cur}
                type="button"
                onClick={() => setSelectedCurrency(cur)}
                className={`px-4 py-1.5 rounded-xl text-xs font-mono font-semibold transition-all ${
                  selectedCurrency === cur
                    ? "bg-[#28DACC] text-[#07151D] shadow-[0_0_10px_rgba(40,218,204,0.3)]"
                    : "text-[#A8C5CA] hover:text-[#F4F9FA]"
                }`}
              >
                {cur}
              </button>
            ))}
          </div>
        </div>

        {/* 30-Day Money Back Guarantee Banner */}
        <div className="p-4 rounded-2xl bg-[#102831] border border-[#28DACC]/30 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
          <div className="flex items-center gap-3">
            <ShieldCheck size={20} className="text-[#28DACC] shrink-0" />
            <div className="text-xs text-[#A8C5CA]">
              <strong className="text-[#F4F9FA]">30-Day Money-Back Guarantee:</strong> Review our{" "}
              <Link href="/terms" className="text-[#28DACC] underline">
                Terms &amp; Refund Policy
              </Link>
              . No automatic charges without a configured billing agreement.
            </div>
          </div>
        </div>

        {setupNotice && (
          <div className="p-4 rounded-2xl bg-[#102831] border border-[#FFB020]/50 flex items-start gap-3">
            <AlertTriangle size={20} className="text-[#FFB020] shrink-0 mt-0.5" />
            <div className="text-xs text-[#F4F9FA] leading-relaxed">
              <div className="font-bold text-[#FFB020]">Checkout Status</div>
              <p className="mt-1 text-[#A8C5CA]">{setupNotice}</p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
          {DEFAULT_MEMBERSHIP_PLANS.map((plan) => {
            const isSelected = selectedPlanId === plan.id;
            const price = plan.prices[selectedCurrency];
            const monthlyEquivalent = price ? (price / plan.tierMonths).toFixed(2) : "—";

            return (
              <div
                key={plan.id}
                onClick={() => setSelectedPlanId(plan.id)}
                className={`p-5 rounded-3xl border flex flex-col justify-between cursor-pointer transition-all ${
                  isSelected
                    ? "card-selected-glow bg-[#142D35]"
                    : "bg-[#102831] border-[#28525B] hover:border-[#28DACC]/40"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-mono font-bold uppercase text-[#28DACC]">
                      {plan.name}
                    </span>
                    {plan.badge && (
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                          plan.featured
                            ? "bg-[#28DACC] text-[#07151D]"
                            : "bg-[#07151D] text-[#A8C5CA] border border-[#28525B]"
                        }`}
                      >
                        {plan.badge}
                      </span>
                    )}
                  </div>

                  <div className="my-2">
                    <div className="text-3xl font-extrabold num-mono text-[#F4F9FA]">
                      {formatPrice(price, selectedCurrency)}
                    </div>
                    <div className="text-xs text-[#A8C5CA] font-mono mt-0.5">
                      {selectedCurrency} {monthlyEquivalent} / month
                    </div>
                  </div>

                  <p className="text-xs text-[#A8C5CA] mt-3 leading-relaxed">{plan.description}</p>

                  <div className="space-y-2 mt-4 pt-4 border-t border-[#28525B]/50">
                    {[
                      "Multi-week progressive overload plan",
                      "Injury-aware exercise regressions",
                      "Real logged PR & volume analytics",
                      "Private progress photo journal"
                    ].map((feat, i) => (
                      <div key={i} className="flex items-center gap-2 text-xs text-[#F4F9FA]">
                        <Check size={14} className="text-[#28DA8B] shrink-0" />
                        <span>{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-6 pt-3">
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCheckout(plan);
                    }}
                    className={`w-full h-12 rounded-2xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                      isSelected
                        ? "bg-[#28DACC] text-[#07151D] shadow-[0_0_20px_rgba(40,218,204,0.3)] hover:bg-[#41E9DC]"
                        : "bg-[#07151D] text-[#F4F9FA] border border-[#28525B] hover:border-[#28DACC]"
                    }`}
                  >
                    <span>{isProcessing && isSelected ? "Processing..." : "Select & Continue"}</span>
                    <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="text-center text-xs text-[#A8C5CA] flex items-center justify-center gap-4 pt-4">
          <span className="flex items-center gap-1.5">
            <Lock size={13} className="text-[#28DACC]" /> Backend-Enforced Entitlements
          </span>
          <span>·</span>
          <span>Preserves Program Progress</span>
        </div>
      </main>

      <footer className="text-center text-[11px] text-[#A8C5CA]/60 pb-safe">
        Shape Radar · Membership Lifecycle &amp; Access Control
      </footer>
    </div>
  );
}
