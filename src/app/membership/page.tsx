"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  Apple,
  Activity,
  ChartNoAxesColumnIncreasing,
  Dumbbell,
  HeartPulse,
  Image as ImageIcon,
  Target,
  ChevronLeft,
  ArrowRight,
  Lock,
  Calendar
} from "lucide-react";
import { DEFAULT_MEMBERSHIP_PLANS, formatPrice } from "@/lib/billing/plans";
import { CurrencyCode, MembershipPlan } from "@/lib/billing/types";
import { useAuth } from "@/lib/auth/authContext";
import { supabase } from "@/lib/supabase/client";

const featureTiles = [
  { label: "Structured programs", Icon: Dumbbell },
  { label: "Progress tracking", Icon: ChartNoAxesColumnIncreasing },
  { label: "Nutrition guidance", Icon: Apple },
  { label: "Workout focus mode", Icon: Activity },
];

const memberBenefits = [
  { label: "Multi-week progressive plans", Icon: Calendar },
  { label: "Personal records and training volume", Icon: ChartNoAxesColumnIncreasing },
  { label: "Injury-aware exercise alternatives", Icon: HeartPulse },
  { label: "Private progress photo journal", Icon: ImageIcon },
];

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
    if (user?.isDemoAccount) {
      router.push("/auth/login?next=/membership");
      return;
    }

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
  const selectedPrice = selectedPlan.prices[selectedCurrency];
  const isExpiringSoon = subRecord?.status === "active" && daysRemaining !== null && daysRemaining <= 7;

  return (
    <div className="min-h-screen bg-[#120e0f] text-sr-ink">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 border-b border-white/10 px-4 py-4 sm:px-8">
        <Link href="/" className="inline-flex min-h-11 items-center gap-2 font-black uppercase italic tracking-tight">
          <Dumbbell aria-hidden="true" className="size-8 rounded-full border border-sr-radar p-1.5 text-sr-radar" />
          Shape Radar
        </Link>
        <span className="hidden border-b-2 border-sr-radar pb-1 text-sm font-bold sm:block">Membership</span>
        <Link href={user ? "/app/profile" : "/"} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-sr-muted hover:text-white">
          <ChevronLeft size={18} aria-hidden="true" />
          {user ? "Profile" : "Home"}
        </Link>
      </header>

      <main className="mx-auto w-full max-w-6xl space-y-5 px-4 pb-8 sm:px-8">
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

        <section className="relative isolate grid overflow-hidden rounded-3xl border border-sr-brand/30 bg-[#160e10] sm:grid-cols-[1.2fr_1fr]">
          <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_85%_45%,#5e0d17_0%,transparent_62%)]" aria-hidden="true" />
          <div className="relative z-10 px-5 pt-7 sm:self-center sm:p-8 lg:p-10">
            <p className="mb-3 text-xs font-bold uppercase tracking-widest text-sr-accent">Shape Radar Membership</p>
            <h1 className="text-pretty text-4xl font-black italic leading-[.95] tracking-tight sm:text-5xl lg:text-6xl">
              Unlock complete <span className="block text-sr-radar">progression.</span>
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-sr-muted sm:text-base">
              Structured training, workout tracking, and nutrition guidance in one membership.
            </p>
            <ul className="mt-5 grid grid-cols-2 gap-2 min-[1100px]:grid-cols-4">
              {featureTiles.map(({ label, Icon }) => (
                <li key={label} className="flex flex-col gap-2 rounded-xl border border-white/10 bg-sr-panel/80 p-3 text-xs font-semibold">
                  <Icon aria-hidden="true" className="size-5 text-sr-accent" />
                  {label}
                </li>
              ))}
            </ul>
          </div>
          <div className="relative mx-auto h-44 w-full max-w-sm sm:h-full sm:min-h-[350px] sm:max-w-none">
            <div aria-hidden="true" className="absolute inset-x-[12%] top-[12%] aspect-square rounded-full border border-sr-radar/45 shadow-[0_0_48px_#d11e2d60,inset_0_0_45px_#d11e2d40]" />
            <Image src="/images/membership/athlete.png" alt="" fill sizes="(max-width: 639px) 270px, 42vw" className="object-contain object-bottom" fetchPriority="high" />
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sr-line bg-sr-panel px-4 py-2.5">
          <span id="training-currency" className="flex items-center gap-2 text-sm font-bold">
            <Target size={19} className="text-sr-accent" aria-hidden="true" /> Select your training horizon
          </span>
          <div role="group" aria-label="Billing currency" className="flex rounded-xl border border-sr-line bg-sr-canvas p-1">
            {(["EUR", "CHF", "USD"] as const).map((currency) => (
              <button
                key={currency}
                type="button"
                aria-pressed={selectedCurrency === currency}
                disabled={isProcessing}
                onClick={() => setSelectedCurrency(currency)}
                className="min-h-11 min-w-12 rounded-lg px-3 text-xs font-bold text-sr-muted aria-pressed:bg-sr-brand aria-pressed:text-white"
              >
                {currency}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-2xl border border-sr-brand/55 bg-[#291315] p-4">
          <ShieldCheck size={25} className="shrink-0 text-sr-accent" aria-hidden="true" />
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
            <strong>30-day money-back guarantee</strong>
            <Link href="/terms" className="text-sr-muted underline underline-offset-4 hover:text-white">Terms &amp; refund policy</Link>
          </div>
        </div>

        <fieldset disabled={isProcessing}>
          <legend className="mb-3 text-xl font-black italic sm:text-2xl">Choose your membership plan</legend>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {DEFAULT_MEMBERSHIP_PLANS.map((plan) => {
              const price = plan.prices[selectedCurrency];
              const monthlyPrice = price !== null ? price / plan.tierMonths : null;
              return (
                <label
                  key={plan.id}
                  className="flex cursor-pointer items-start gap-3 rounded-2xl border border-sr-line bg-sr-panel p-4 transition-colors hover:border-sr-accent/60 has-[:checked]:border-sr-radar has-[:checked]:bg-[#301416] has-[:checked]:shadow-[inset_0_0_24px_#d11e2d25,0_0_15px_#d11e2d28]"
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
                      {plan.badge && <span className={plan.featured ? "rounded-full bg-sr-brand px-2 py-1 text-[11px] font-bold text-white" : "text-xs font-semibold text-sr-accent"}>{plan.badge}</span>}
                    </span>
                    <span className="mt-1 block text-2xl font-extrabold">{formatPrice(price, selectedCurrency)}</span>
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

        <ul className="grid grid-cols-2 gap-3 rounded-2xl border border-sr-line bg-sr-panel p-4 text-xs sm:text-sm lg:grid-cols-4">
          {memberBenefits.map(({ label, Icon }) => (
            <li key={label} className="flex items-center gap-2">
              <Icon size={22} className="shrink-0 text-sr-accent" aria-hidden="true" />
              {label}
            </li>
          ))}
        </ul>

        <div className="sticky bottom-0 z-20 -mx-4 grid gap-2 border-t border-sr-line bg-[#171313]/95 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur sm:mx-0 sm:grid-cols-[1fr_auto] sm:items-center sm:gap-x-4 sm:rounded-2xl sm:border sm:p-4">
          <div aria-live="polite" className="flex flex-wrap items-baseline gap-x-2">
            <strong>{formatPrice(selectedPrice, selectedCurrency)}</strong>
            <span className="text-xs text-sr-muted">{selectedPlan.name} selected</span>
            {selectedPrice !== null && selectedPlan.tierMonths > 1 && (
              <span className="text-xs text-sr-muted">({formatPrice(selectedPrice / selectedPlan.tierMonths, selectedCurrency)} / month equivalent)</span>
            )}
          </div>
          <button
            type="button"
            disabled={isProcessing || selectedPlan.prices[selectedCurrency] === null}
            onClick={() => handleCheckout(selectedPlan)}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-sr-brand px-5 text-sm font-bold text-white hover:bg-sr-brand-hover disabled:opacity-50 sm:w-auto"
          >
            <Lock size={16} aria-hidden="true" />
            {isProcessing ? "Opening checkout…" : user?.isDemoAccount ? "Sign in to continue" : "Continue to checkout"}
            <ArrowRight size={16} aria-hidden="true" />
          </button>
          {user?.isDemoAccount && (
            <p className="text-xs text-sr-muted sm:col-span-2">You’re using the demo. Sign in with a real account to purchase a membership.</p>
          )}
          {setupNotice && <p className="text-sm text-[#FFB020] sm:col-span-2" role="alert">{setupNotice}</p>}
        </div>
      </main>

      <footer className="text-center text-[11px] text-sr-muted/60 pb-safe">
        Shape Radar
      </footer>
    </div>
  );
}
