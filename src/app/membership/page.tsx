"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Check,
  Sparkles,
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

  const selectedPlan = DEFAULT_MEMBERSHIP_PLANS.find((plan) => plan.id === selectedPlanId)!;
  const isExpiringSoon = subRecord?.status === "active" && daysRemaining !== null && daysRemaining <= 7;

  return (
    <div className="min-h-screen bg-sr-canvas text-sr-ink flex flex-col justify-between p-4 md:p-8">
      <header className="pt-safe max-w-4xl mx-auto w-full flex items-center justify-between pb-4 border-b border-sr-line/40">
        <Link
          href="/app/profile"
          className="inline-flex items-center gap-1 text-sm font-medium text-sr-accent active:opacity-70"
        >
          <ChevronLeft size={20} />
          <span>Profile</span>
        </Link>
        <span className="text-[11px] font-mono tracking-widest uppercase text-sr-muted">
          Membership
        </span>
        <div className="w-16" />
      </header>

      <main className="max-w-4xl w-full mx-auto py-6 space-y-6">
        {/* CURRENT MEMBERSHIP STATUS BANNER */}
        {user && (
          <div className="p-4 rounded-2xl bg-sr-panel border border-sr-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Calendar size={14} className="text-sr-accent" />
                <span className="text-xs font-bold text-sr-ink">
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
                <p className="text-[11px] text-sr-muted">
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
                className="px-3.5 py-2 rounded-xl bg-sr-canvas border border-sr-line text-xs font-semibold text-sr-accent shrink-0"
              >
                Manage Test Plan
              </Link>
            )}
          </div>
        )}

        <div className="text-center max-w-xl mx-auto">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sr-accent/15 text-sr-accent border border-sr-accent/30 text-xs font-semibold mb-3">
            <Sparkles size={14} />
            <span>Select Your Training Horizon</span>
          </div>
          <h1 className="text-3xl md:text-4xl font-extrabold text-sr-ink tracking-tight">
            Unlock Complete Progression
          </h1>
          <p className="text-xs text-sr-muted mt-2 leading-relaxed">
            Program progression and membership duration are tracked independently—your logged history is never deleted if a membership expires.
          </p>

          <div className="mt-5 inline-flex p-1 rounded-2xl bg-sr-panel border border-sr-line">
            {(["EUR", "CHF", "USD"] as CurrencyCode[]).map((cur) => (
              <button
                key={cur}
                type="button"
                onClick={() => setSelectedCurrency(cur)}
                className={`px-4 min-h-11 rounded-xl text-xs font-mono font-semibold transition-all ${
                  selectedCurrency === cur
                    ? "bg-sr-accent text-sr-canvas shadow-[0_0_10px_rgba(40,218,204,0.3)]"
                    : "text-sr-muted hover:text-sr-ink"
                }`}
              >
                {cur}
              </button>
            ))}
          </div>
        </div>

        {/* 30-Day Money Back Guarantee Banner */}
        <div className="p-4 rounded-2xl bg-sr-panel border border-sr-accent/30 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
          <div className="flex items-center gap-3">
            <ShieldCheck size={20} className="text-sr-accent shrink-0" />
            <div className="text-xs text-sr-muted">
              <strong className="text-sr-ink">30-Day Money-Back Guarantee:</strong> Review our{" "}
              <Link href="/terms" className="text-sr-accent underline">
                Terms &amp; Refund Policy
              </Link>
              . No automatic charges without a configured billing agreement.
            </div>
          </div>
        </div>

        <fieldset disabled={isProcessing}>
          <legend className="mb-3 text-sm font-bold">Choose your membership</legend>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {DEFAULT_MEMBERSHIP_PLANS.map((plan) => {
              const price = plan.prices[selectedCurrency];
              const monthlyPrice = price !== null ? price / plan.tierMonths : null;
              return (
                <label
                  key={plan.id}
                  className="flex cursor-pointer items-start gap-3 rounded-2xl border border-sr-line bg-sr-panel p-4 has-[:checked]:border-sr-accent has-[:checked]:bg-sr-raised"
                >
                  <input
                    type="radio"
                    name="membership-plan"
                    className="mt-1 size-4 shrink-0 accent-sr-accent"
                    checked={selectedPlanId === plan.id}
                    onChange={() => setSelectedPlanId(plan.id)}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <strong className="text-sm">{plan.name}</strong>
                      {plan.badge && <span className="text-xs text-sr-accent">{plan.badge}</span>}
                    </span>
                    <span className="mt-1 block text-xl font-bold">{formatPrice(price, selectedCurrency)}</span>
                    {price !== null && plan.tierMonths > 1 && (
                      <span className="block text-xs text-sr-muted">{formatPrice(monthlyPrice, selectedCurrency)} per month equivalent</span>
                    )}
                    <span className="mt-2 block text-sm leading-relaxed text-sr-muted">{plan.description}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <ul className="grid gap-2 rounded-2xl border border-sr-line bg-sr-panel p-4 text-sm sm:grid-cols-2">
          {[
            "Multi-week progressive overload plans",
            "Injury-aware exercise alternatives",
            "Personal records and training volume",
            "Private progress photo journal",
          ].map((feature) => (
            <li key={feature} className="flex items-center gap-2">
              <Check size={16} className="shrink-0 text-sr-accent" aria-hidden="true" />
              {feature}
            </li>
          ))}
        </ul>

        <div className="sticky bottom-0 z-20 -mx-4 space-y-2 border-t border-sr-line bg-sr-canvas/95 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur sm:mx-0 sm:flex sm:items-center sm:justify-between sm:gap-4 sm:space-y-0 sm:rounded-2xl sm:border sm:p-4">
          <div aria-live="polite" className="flex flex-wrap items-baseline gap-x-2">
            <strong>{formatPrice(selectedPlan.prices[selectedCurrency], selectedCurrency)}</strong>
            <span className="text-xs text-sr-muted"> · {selectedPlan.name}</span>
          </div>
          <button
            type="button"
            disabled={isProcessing || selectedPlan.prices[selectedCurrency] === null}
            onClick={() => handleCheckout(selectedPlan)}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-sr-brand px-5 text-sm font-bold text-white hover:brightness-110 disabled:opacity-50 sm:w-auto"
          >
            <Lock size={16} aria-hidden="true" />
            {isProcessing ? "Opening checkout…" : "Continue to checkout"}
            <ArrowRight size={16} aria-hidden="true" />
          </button>
          {setupNotice && <p className="text-sm text-[#FFB020] sm:max-w-xs" role="alert">{setupNotice}</p>}
        </div>
      </main>

      <footer className="text-center text-[11px] text-sr-muted/60 pb-safe">
        Shape Radar
      </footer>
    </div>
  );
}
