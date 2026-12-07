"use client";

import { useLanguage } from "@/lib/i18n/LanguageContext";
import { LanguageButton } from "@/components/navigation/LanguageButton";
import { BrandMark } from "@/components/brand/BrandMark";
import React, { useState, useEffect, useCallback } from "react";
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
  Calendar,
  CreditCard,
  Smartphone,
  Landmark,
  RefreshCw,
  Tag
} from "lucide-react";
import {
  ONE_TIME_CHECKOUT_PLANS,
  RECURRING_MEMBERSHIP_PLANS,
  ALL_MEMBERSHIP_PLANS,
  formatPrice
} from "@/lib/billing/plans";
import { BillingMode, CurrencyCode, EupagoPaymentMethod, MembershipPlan } from "@/lib/billing/types";
import { useAuth } from "@/lib/auth/authContext";
import { supabase } from "@/lib/supabase/client";
import { LegalAcceptance } from "@/components/legal/LegalAcceptance";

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

type AppliedCouponState = {
  code: string;
  discountPercent: number;
  originalAmount: number;
  discountAmount: number;
  finalAmount: number;
  recurringFirstPaymentOnly?: boolean;
};

export default function MembershipPage() {
  const { t, currentLanguage } = useLanguage();
  const router = useRouter();
  const { user } = useAuth();

  const isEupago = process.env.NEXT_PUBLIC_PAYMENT_PROVIDER === "eupago";
  const cardEnabled = process.env.NEXT_PUBLIC_EUPAGO_CARD_ENABLED === "true";
  const recurringEnabled = process.env.NEXT_PUBLIC_EUPAGO_RECURRING_ENABLED === "true";

  const [selectedCurrency, setSelectedCurrency] = useState<CurrencyCode>("EUR");
  const [billingMode, setBillingMode] = useState<BillingMode>("one_time");
  const [paymentMethod, setPaymentMethod] = useState<EupagoPaymentMethod>("mbway");
  const [mbwayPhone, setMbwayPhone] = useState("");
  const [selectedPlanId, setSelectedPlanId] = useState("plan_3_month");
  const [isProcessing, setIsProcessing] = useState(false);
  const [setupNotice, setSetupNotice] = useState<string | null>(null);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyAcknowledged, setPrivacyAcknowledged] = useState(false);
  const [subRecord, setSubRecord] = useState<any>(null);
  const [daysRemaining, setDaysRemaining] = useState<number | null>(null);

  // Promo / access code state (strictly server-validated; zero hardcoded codes in client bundle)
  const [showPromoInput, setShowPromoInput] = useState(false);
  const [couponInput, setCouponInput] = useState("");
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCouponState | null>(null);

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

  const validateCouponCode = useCallback(
    async (rawCode: string, planId: string, method: EupagoPaymentMethod) => {
      const code = rawCode.trim().toUpperCase();
      if (!code || !supabase || !user || user.isDemoAccount) return;

      setCouponLoading(true);
      setCouponError(null);
      try {
        const token = (await supabase.auth.getSession())?.data.session?.access_token;
        if (!token) {
          setCouponError("Sign in to validate a promo code.");
          setAppliedCoupon(null);
          return;
        }

        const res = await fetch("/api/billing/coupon/preview", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ code, planId, paymentMethod: method })
        });
        const json = await res.json();
        if (!res.ok || !json.valid) {
          setAppliedCoupon(null);
          setCouponError(json.error || "Promo code cannot be applied.");
        } else {
          setAppliedCoupon({
            code: json.code,
            discountPercent: json.discountPercent,
            originalAmount: json.originalAmount,
            discountAmount: json.discountAmount,
            finalAmount: json.finalAmount,
            recurringFirstPaymentOnly: json.recurringFirstPaymentOnly
          });
        }
      } catch {
        setAppliedCoupon(null);
        setCouponError("Network error validating promo code.");
      } finally {
        setCouponLoading(false);
      }
    },
    [user]
  );

  useEffect(() => {
    if (appliedCoupon?.code) {
      const activeMethod: EupagoPaymentMethod = billingMode === "recurring" ? "card" : paymentMethod;
      void validateCouponCode(appliedCoupon.code, selectedPlanId, activeMethod);
    }
  }, [selectedPlanId, paymentMethod, billingMode, appliedCoupon?.code, validateCouponCode]);

  const handleModeSwitch = (mode: BillingMode) => {
    if (mode === "recurring" && !recurringEnabled) return;
    setBillingMode(mode);
    setSetupNotice(null);
    if (mode === "recurring") {
      setSelectedPlanId("plan_yearly_recurring");
      setPaymentMethod("card");
    } else {
      setSelectedPlanId("plan_3_month");
      setPaymentMethod("mbway");
    }
  };

  const handleCheckout = async (plan: MembershipPlan) => {
    if (!user) {
      router.push("/auth/login?next=/membership");
      return;
    }
    if (!termsAccepted || !privacyAcknowledged) {
      setSetupNotice("Please accept the terms and acknowledge the privacy policy.");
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

      const idempotencyKey =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

      const resolvedMethod = billingMode === "recurring" ? "card" : paymentMethod;

      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers,
        body: JSON.stringify({
          planId: plan.id,
          locale: currentLanguage.code,
          currency: selectedCurrency,
          tierMonths: plan.tierMonths,
          billingMode: plan.billingMode ?? billingMode,
          idempotencyKey,
          ...(isEupago
            ? {
                paymentMethod: resolvedMethod,
                phone:
                  resolvedMethod === "mbway" && (effectivePrice === null || effectivePrice > 0)
                    ? mbwayPhone
                    : undefined,
                ...(appliedCoupon?.code ? { couponCode: appliedCoupon.code } : {})
              }
            : {}),
          acceptedTerms: termsAccepted,
          acknowledgedPrivacy: privacyAcknowledged
        })
      });

      if (res.status === 401) {
        router.push("/auth/login?next=/membership");
        return;
      }

      const data = await res.json();

      if (data.status === "redirect" && data.checkoutUrl) {
        window.location.assign(data.checkoutUrl);
      } else if (data.status === "pending" && data.purchaseId) {
        router.push(`/membership/payment-pending?purchase=${encodeURIComponent(data.purchaseId)}`);
      } else if (data.status === "setup_required") {
        setSetupNotice(data.errorMessage);
      } else {
        setSetupNotice(data.errorMessage || data.error || "Checkout is currently restricted.");
      }
    } catch (e: unknown) {
      setSetupNotice("Network error initiating checkout: " + (e instanceof Error ? e.message : "unknown"));
    } finally {
      setIsProcessing(false);
    }
  };

  const displayedPlans =
    billingMode === "recurring" && recurringEnabled ? RECURRING_MEMBERSHIP_PLANS : ONE_TIME_CHECKOUT_PLANS;
  const selectedPlan =
    ALL_MEMBERSHIP_PLANS.find((plan) => plan.id === selectedPlanId) || displayedPlans[0];
  const basePrice = selectedPlan.prices[selectedCurrency];
  const effectivePrice =
    appliedCoupon && selectedCurrency === "EUR" ? appliedCoupon.finalAmount : basePrice;
  const isExpiringSoon = subRecord?.status === "active" && daysRemaining !== null && daysRemaining <= 7;

  return (
    <div className="min-h-screen bg-sr-canvas text-sr-ink">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 border-b border-sr-line px-4 py-4 sm:px-8">
        <Link href="/" className="inline-flex min-h-11 items-center gap-2 font-black uppercase italic tracking-tight">
          <BrandMark size={34} decorative />
          {t("Shape Radar")}
        </Link>
        <span className="hidden border-b-2 border-sr-radar pb-1 text-sm font-bold sm:block">{t("Membership")}</span>
        <div className="flex items-center gap-3">
          {user && !user.isDemoAccount && (
            <Link href="/app/billing" className="hidden sm:inline-flex min-h-11 items-center text-xs font-semibold text-sr-accent hover:underline">
              {t("Billing & History")}
            </Link>
          )}
          <LanguageButton compact />
          <Link href={user ? "/app/profile" : "/"} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-sr-muted hover:text-white">
            <ChevronLeft size={18} aria-hidden="true" />
            {user ? t("Profile") : t("Home")}
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl space-y-5 px-4 pb-8 pt-4 sm:px-8">
        {/* CURRENT MEMBERSHIP STATUS BANNER */}
        {user && (
          <div className="p-4 rounded-2xl bg-sr-panel border border-sr-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Calendar size={14} className="text-sr-accent" />
                <span className="text-xs font-bold text-sr-ink">
                  {t("Status:")}{" "}
                  {user.membershipStatus === "active"
                    ? subRecord?.is_sandbox
                      ? t("Test Membership Active")
                      : subRecord?.billing_mode === "recurring"
                      ? t("Recurring Membership Active")
                      : t("Paid Membership Active")
                    : user.membershipStatus === "expired"
                    ? t("Expired (Historical Data Preserved)")
                    : subRecord?.status === "canceled"
                    ? t("Cancelled")
                    : t("No Active Membership")}
                </span>
              </div>
              {subRecord && (
                <p className="text-[11px] text-sr-muted">
                  {t("Term:") + " "} {subRecord.tier_months}{t("-Month · Start:")}{" "}
                  {subRecord.current_period_start
                    ? new Date(subRecord.current_period_start).toLocaleDateString("en-GB")
                    : "—"}{" "}
                  {t("· Expiry:")}{" "}
                  {subRecord.current_period_end
                    ? new Date(subRecord.current_period_end).toLocaleDateString("en-GB")
                    : "—"}
                  {daysRemaining !== null && t("({0} days remaining)", daysRemaining)}
                </p>
              )}
              {isExpiringSoon && (
                <p className="text-[11px] font-semibold text-[#FFB020]">
                  {t("Expiring soon: Renew below to maintain uninterrupted workout week access.")}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!user.isDemoAccount && (
                <Link
                  href="/app/billing"
                  className="px-3.5 py-2 rounded-xl bg-sr-canvas border border-sr-line text-xs font-semibold text-sr-ink hover:border-sr-accent/60"
                >
                  {t("Billing & Receipts")}
                </Link>
              )}
              {user.membershipStatus === "active" && subRecord?.is_sandbox && (
                <Link
                  href="/membership/sandbox-checkout?action=manage"
                  className="px-3.5 py-2 rounded-xl bg-sr-canvas border border-sr-line text-xs font-semibold text-sr-accent"
                >
                  {t("Manage Test Plan")}
                </Link>
              )}
            </div>
          </div>
        )}

        <section className="relative isolate grid overflow-hidden rounded-3xl border border-sr-brand/30 bg-[#160e10] sm:grid-cols-[1.2fr_1fr]">
          <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_85%_45%,#5e0d17_0%,transparent_62%)]" aria-hidden="true" />
          <div className="relative z-10 px-5 pt-7 sm:self-center sm:p-8 lg:p-10">
            <p className="mb-3 text-xs font-bold uppercase tracking-widest text-sr-accent">{t("Shape Radar Membership")}</p>
            <h1 className="text-pretty text-4xl font-black italic leading-[.95] tracking-tight sm:text-5xl lg:text-6xl">
              {t("Unlock complete") + " "} <span className="block text-sr-radar">{t("progression.")}</span>
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-sr-muted sm:text-base">
              {t("Structured training, workout tracking, and nutrition guidance in one membership.")}
            </p>
            <ul className="mt-5 grid grid-cols-2 gap-2 min-[1100px]:grid-cols-4">
              {featureTiles.map(({ label, Icon }) => (
                <li key={t(label)} className="flex flex-col gap-2 rounded-xl border border-white/10 bg-sr-panel/80 p-3 text-xs font-semibold">
                  <Icon aria-hidden="true" className="size-5 text-sr-accent" />
                  {t(label)}
                </li>
              ))}
            </ul>
          </div>
          <div className="relative mx-auto h-44 w-full max-w-sm sm:h-full sm:min-h-[350px] sm:max-w-none">
            <div aria-hidden="true" className="absolute inset-x-[12%] top-[12%] aspect-square rounded-full border border-sr-radar/45 shadow-[0_0_48px_#d11e2d60,inset_0_0_45px_#d11e2d40]" />
            <Image src="/images/membership/athlete.png" alt="" fill sizes="(max-width: 639px) 270px, 42vw" className="object-contain object-bottom" fetchPriority="high" />
          </div>
        </section>

        {/* Membership Mode & Currency Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sr-line bg-sr-panel px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-3">
            <span id="training-currency" className="flex items-center gap-2 text-sm font-bold">
              <Target size={19} className="text-sr-accent" aria-hidden="true" /> {t("Select your membership duration")}
            </span>
            {recurringEnabled && (
              <div role="group" aria-label={t("Membership billing mode")} className="flex rounded-xl border border-sr-line bg-sr-canvas p-1">
                <button
                  type="button"
                  aria-pressed={billingMode === "one_time"}
                  onClick={() => handleModeSwitch("one_time")}
                  className="min-h-10 rounded-lg px-3 text-xs font-bold text-sr-muted aria-pressed:bg-sr-brand aria-pressed:text-white"
                >
                  {t("Single Purchase")}
                </button>
                <button
                  type="button"
                  aria-pressed={billingMode === "recurring"}
                  onClick={() => handleModeSwitch("recurring")}
                  className="min-h-10 inline-flex items-center gap-1.5 rounded-lg px-3 text-xs font-bold text-sr-muted aria-pressed:bg-sr-brand aria-pressed:text-white"
                >
                  <RefreshCw size={12} aria-hidden="true" />
                  {t("Auto-Renew Subscription")}
                </button>
              </div>
            )}
          </div>

          <div role="group" aria-label={t("Billing currency")} className="flex rounded-xl border border-sr-line bg-sr-canvas p-1">
            {(isEupago ? ["EUR"] as const : ["EUR", "CHF", "USD"] as const).map((currency) => (
              <button
                key={currency}
                type="button"
                aria-pressed={selectedCurrency === currency}
                disabled={isProcessing}
                onClick={() => setSelectedCurrency(currency)}
                className="min-h-10 min-w-12 rounded-lg px-3 text-xs font-bold text-sr-muted aria-pressed:bg-sr-brand aria-pressed:text-white"
              >
                {currency}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-2xl border border-sr-brand/55 bg-[#291315] p-4">
          <ShieldCheck size={25} className="shrink-0 text-sr-accent" aria-hidden="true" />
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
            <strong>{t("30-day money-back guarantee")}</strong>
            <Link href="/terms" className="text-sr-muted underline underline-offset-4 hover:text-white">{t("Terms & refund policy")}</Link>
          </div>
        </div>

        <fieldset disabled={isProcessing}>
          <legend className="mb-3 text-xl font-black italic sm:text-2xl">
            {billingMode === "recurring" && recurringEnabled ? t("Choose your recurring plan") : t("Choose your membership plan")}
          </legend>
          <div className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${displayedPlans.length === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
            {displayedPlans.map((plan) => {
              const price = plan.prices[selectedCurrency];
              const monthlyPrice = price !== null ? price / plan.tierMonths : null;
              return (
                <label
                  key={plan.id}
                  className="flex cursor-pointer items-start gap-3 rounded-2xl border border-sr-line bg-sr-panel p-4 transition-colors hover:border-sr-accent/60 has-[:checked]:border-sr-radar has-[:checked]:bg-sr-accent/10 has-[:checked]:shadow-[inset_0_0_24px_#d11e2d25,0_0_15px_#d11e2d28]"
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
                      <strong className="text-sm">{t(plan.name)}</strong>
                      {plan.badge && (
                        <span className={plan.featured ? "rounded-full bg-sr-brand px-2 py-1 text-[11px] font-bold text-white" : "text-xs font-semibold text-sr-accent"}>
                          {t(plan.badge)}
                        </span>
                      )}
                    </span>
                    <span className="mt-1 block text-2xl font-extrabold">
                      {formatPrice(price, selectedCurrency, currentLanguage.code)}
                      {plan.billingMode === "recurring" && (
                        <span className="text-xs font-semibold text-sr-muted">
                          {plan.tierMonths === 12 ? ` / ${t("year")}` : ` / ${t("month")}`}
                        </span>
                      )}
                    </span>
                    {price !== null && plan.tierMonths > 1 && (
                      <span className="block text-xs text-sr-muted">
                        {formatPrice(monthlyPrice, selectedCurrency, currentLanguage.code)} {" " + t("per month equivalent")}
                      </span>
                    )}
                    <span className="mt-2 block text-sm leading-relaxed text-sr-muted">{t(plan.description)}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <ul className="grid grid-cols-2 gap-3 rounded-2xl border border-sr-line bg-sr-panel p-4 text-xs sm:text-sm lg:grid-cols-4">
          {memberBenefits.map(({ label, Icon }) => (
            <li key={t(label)} className="flex items-center gap-2">
              <Icon size={22} className="shrink-0 text-sr-accent" aria-hidden="true" />
              {t(label)}
            </li>
          ))}
        </ul>

        {isEupago && (
          <fieldset className="space-y-3 rounded-2xl border border-sr-line bg-sr-panel p-4">
            <legend className="px-1 text-sm font-bold">{t("Payment method")}</legend>
            <p className="text-xs text-sr-muted">
              {t("One-time purchase for the selected period. No automatic renewal.")}
            </p>

            <div className={`grid grid-cols-1 gap-2 ${cardEnabled ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
              {billingMode === "one_time" && (
                <>
                  <button
                    key="mbway"
                    type="button"
                    aria-pressed={paymentMethod === "mbway"}
                    onClick={() => setPaymentMethod("mbway")}
                    className="min-h-12 flex items-center justify-center gap-2 rounded-xl border border-sr-line px-3 text-xs font-bold aria-pressed:border-sr-accent aria-pressed:bg-sr-brand/20"
                  >
                    <Smartphone size={15} aria-hidden="true" />
                    MB WAY
                  </button>
                  <button
                    key="multibanco"
                    type="button"
                    aria-pressed={paymentMethod === "multibanco"}
                    onClick={() => setPaymentMethod("multibanco")}
                    className="min-h-12 flex items-center justify-center gap-2 rounded-xl border border-sr-line px-3 text-xs font-bold aria-pressed:border-sr-accent aria-pressed:bg-sr-brand/20"
                  >
                    <Landmark size={15} aria-hidden="true" />
                    Multibanco
                  </button>
                </>
              )}
              {cardEnabled && (
                <button
                  key="card"
                  type="button"
                  aria-pressed={billingMode === "recurring" || paymentMethod === "card"}
                  onClick={() => setPaymentMethod("card")}
                  className="min-h-12 flex items-center justify-center gap-2 rounded-xl border border-sr-line px-3 text-xs font-bold aria-pressed:border-sr-accent aria-pressed:bg-sr-brand/20"
                >
                  <CreditCard size={15} aria-hidden="true" />
                  {t("Credit Card (Visa / Mastercard)")}
                </button>
              )}
            </div>

            {billingMode === "one_time" && paymentMethod === "mbway" && (effectivePrice === null || effectivePrice > 0) && (
              <label className="block text-xs font-semibold">
                {t("Phone number linked to MB WAY")}
                <input
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel-national"
                  value={mbwayPhone}
                  onChange={(event) => setMbwayPhone(event.target.value.replace(/\D/g, "").slice(0, 9))}
                  placeholder="9XXXXXXXX"
                  pattern="9[0-9]{8}"
                  className="mt-2 min-h-12 w-full rounded-xl border border-sr-line bg-sr-canvas px-3 text-sr-ink"
                />
              </label>
            )}
          </fieldset>
        )}

        {/* Access / Promo Code Toggle (server-validated, no client-side secrets) */}
        {user && isEupago && (
          <div className="rounded-2xl border border-sr-line bg-sr-panel p-4 space-y-3">
            {!showPromoInput && !appliedCoupon ? (
              <button
                type="button"
                onClick={() => setShowPromoInput(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-sr-muted hover:text-sr-ink"
              >
                <Tag size={13} className="text-sr-accent" />
                {t("Have an access or promo code?")}
              </button>
            ) : (
              <div className="space-y-2.5">
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder={t("Enter promo code")}
                    aria-label={t("Promo code")}
                    className="h-11 flex-1 rounded-xl border border-sr-line bg-sr-canvas px-3 text-xs font-mono text-sr-ink uppercase"
                  />
                  <button
                    type="button"
                    disabled={couponLoading || !couponInput.trim()}
                    onClick={() => validateCouponCode(couponInput, selectedPlan.id, billingMode === "recurring" ? "card" : paymentMethod)}
                    className="h-11 px-4 rounded-xl bg-sr-canvas border border-sr-line text-xs font-bold text-sr-accent hover:border-sr-accent disabled:opacity-50"
                  >
                    {couponLoading ? t("Checking…") : t("Apply Code")}
                  </button>
                  {appliedCoupon && (
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedCoupon(null);
                        setCouponInput("");
                        setCouponError(null);
                      }}
                      className="h-11 px-3 rounded-xl border border-sr-line text-xs text-sr-muted"
                    >
                      {t("Remove")}
                    </button>
                  )}
                </div>

                {couponError && (
                  <p role="alert" className="text-xs text-[#FF5C5C]">
                    {couponError}
                  </p>
                )}

                {appliedCoupon && (
                  <div className="p-3 rounded-xl bg-[#28DA8B]/10 border border-[#28DA8B]/40 text-xs space-y-1">
                    <div className="font-bold text-[#28DA8B]">
                      {t("Code applied:")} {appliedCoupon.code} (-{appliedCoupon.discountPercent}%)
                    </div>
                    <div className="text-sr-muted">
                      {t("Original:")} <span className="line-through">€{appliedCoupon.originalAmount.toFixed(2)}</span>
                      {" · "}
                      {t("Discount:")} -€{appliedCoupon.discountAmount.toFixed(2)}
                      {" · "}
                      <strong className="text-sr-ink">{t("Final Due:")} €{appliedCoupon.finalAmount.toFixed(2)} EUR</strong>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <LegalAcceptance
          termsAccepted={termsAccepted}
          privacyAcknowledged={privacyAcknowledged}
          onTermsChange={setTermsAccepted}
          onPrivacyChange={setPrivacyAcknowledged}
        />

        <div className="sticky bottom-0 z-20 -mx-4 grid gap-2 border-t border-sr-line bg-sr-canvas/95 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur sm:mx-0 sm:grid-cols-[1fr_auto] sm:items-center sm:gap-x-4 sm:rounded-2xl sm:border sm:p-4">
          <div
            key={`${selectedPlan.id}-${effectivePrice}-${billingMode}-${selectedCurrency}-${currentLanguage.code}`}
            aria-live="polite"
            className="flex flex-wrap items-baseline gap-x-2"
          >
            <strong>{t(formatPrice(effectivePrice, selectedCurrency, currentLanguage.code))}</strong>
            {appliedCoupon && (
              <span className="text-xs line-through text-sr-muted">
                {formatPrice(basePrice, selectedCurrency, currentLanguage.code)}
              </span>
            )}
            <span className="text-xs text-sr-muted">{t(selectedPlan.name)} {" " + t("selected")}</span>
            {!appliedCoupon && basePrice !== null && selectedPlan.tierMonths > 1 && (
              <span className="text-xs text-sr-muted">
                ({formatPrice(basePrice / selectedPlan.tierMonths, selectedCurrency, currentLanguage.code)} · {t("per month equivalent")})
              </span>
            )}
          </div>
          <button
            type="button"
            disabled={
              isProcessing ||
              basePrice === null ||
              Boolean(couponError) ||
              (isEupago &&
                billingMode === "one_time" &&
                paymentMethod === "mbway" &&
                (effectivePrice === null || effectivePrice > 0) &&
                !/^9\d{8}$/.test(mbwayPhone)) ||
              (!!user && (!termsAccepted || !privacyAcknowledged))
            }
            onClick={() => handleCheckout(selectedPlan)}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-sr-brand px-5 text-sm font-bold text-white hover:bg-sr-brand-hover disabled:opacity-50 sm:w-auto"
          >
            <Lock size={16} aria-hidden="true" />
            {isProcessing
              ? t("Opening checkout…")
              : !user
              ? t("Sign in to continue")
              : effectivePrice === 0
              ? t("Activate with 100% Coupon")
              : t("Continue to checkout")}
            <ArrowRight size={16} aria-hidden="true" />
          </button>
          {setupNotice && <p className="text-sm text-[#FFB020] sm:col-span-2" role="alert">{setupNotice}</p>}
        </div>
      </main>

      <footer className="text-center text-[11px] text-sr-muted/60 pb-safe py-6">
        <Link href="/terms" className="underline">{t("Terms and Conditions")}</Link>
        {" · "}
        <Link href="/privacy" className="underline">{t("Privacy Policy")}</Link>
        {" · "}
        <Link href="/contact" className="underline">{t("Contact & Support")}</Link>
      </footer>
    </div>
  );
}
