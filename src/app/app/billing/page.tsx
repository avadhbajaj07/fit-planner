"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CreditCard,
  Calendar,
  RefreshCw,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ArrowUpRight,
  XCircle,
  ShieldCheck,
  Receipt
} from "lucide-react";
import { IosNavBar } from "@/components/layout/IosNavBar";
import { useAuth } from "@/lib/auth/authContext";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { supabase } from "@/lib/supabase/client";
import { ALL_MEMBERSHIP_PLANS, formatPrice } from "@/lib/billing/plans";

type BillingSummary = {
  subscription: {
    id: string;
    provider: string;
    status: string;
    tier_months: number;
    plan_id?: string | null;
    billing_mode?: "one_time" | "recurring";
    periodicity?: string | null;
    cancel_at_period_end?: boolean;
    canceled_at?: string | null;
    next_billing_at?: string | null;
    current_period_start?: string | null;
    current_period_end?: string | null;
    last_payment_amount?: number | null;
    failed_payment_count?: number;
    last_failure_reason?: string | null;
  } | null;
  purchases: Array<{
    id: string;
    plan_id: string;
    tier_months: number;
    amount: number;
    original_amount?: number | null;
    discount_amount?: number | null;
    coupon_code?: string | null;
    is_test_transaction?: boolean;
    currency: string;
    payment_method: string;
    purchase_type?: string;
    billing_mode?: string;
    status: string;
    provider_reference: string | null;
    entity: string | null;
    expires_at: string | null;
    paid_at: string | null;
    failure_reason: string | null;
    created_at: string;
  }>;
  history: Array<{
    id: string;
    event_type: string;
    plan_id: string | null;
    tier_months: number | null;
    billing_mode: string | null;
    amount: number | null;
    currency: string | null;
    notes: string | null;
    created_at: string;
  }>;
  channelCapabilities?: {
    configured: boolean;
    mode: string;
    multibanco: { enabled: boolean; reason: string };
    mbway: { enabled: boolean; reason: string };
    cardOneTime: { enabled: boolean; reason: string };
    recurringSubscription: { enabled: boolean; reason: string };
  };
};

function statusBadgeClass(status: string): string {
  switch (status) {
    case "paid":
    case "active":
      return "bg-[#28DA8B]/15 text-[#28DA8B] border-[#28DA8B]/40";
    case "pending":
      return "bg-[#FFB020]/15 text-[#FFB020] border-[#FFB020]/40";
    case "failed":
    case "past_due":
    case "expired":
      return "bg-[#FF5C5C]/15 text-[#FF5C5C] border-[#FF5C5C]/40";
    default:
      return "bg-sr-canvas text-sr-muted border-sr-line";
  }
}

export default function CustomerBillingPage() {
  const { t, currentLanguage } = useLanguage();
  const { user, refreshProfile } = useAuth();
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [canceling, setCanceling] = useState(false);
  const [cancelImmediate, setCancelImmediate] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [nowMs, setNowMs] = useState(0);

  const loadBilling = useCallback(async () => {
    setNowMs(Date.now());
    if (!user || user.isDemoAccount || !supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const token = (await supabase.auth.getSession())?.data.session?.access_token;
      if (!token) {
        setLoading(false);
        return;
      }
      const res = await fetch("/api/billing/eupago/summary", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store"
      });
      if (res.ok) {
        setSummary(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadBilling();
  }, [loadBilling]);

  const handleVerifyPurchase = async (purchaseId: string) => {
    if (!supabase) return;
    setVerifyingId(purchaseId);
    setFeedback(null);
    try {
      const token = (await supabase.auth.getSession())?.data.session?.access_token;
      if (!token) return;
      const res = await fetch("/api/billing/eupago/reconcile", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ purchaseId })
      });
      const json = await res.json();
      setFeedback(json.message || "Payment status checked.");
      if (json.outcome === "activated") {
        await refreshProfile().catch(() => undefined);
      }
      await loadBilling();
    } finally {
      setVerifyingId(null);
    }
  };

  const handleCancelSubscription = async () => {
    if (!supabase) return;
    setCanceling(true);
    setFeedback(null);
    try {
      const token = (await supabase.auth.getSession())?.data.session?.access_token;
      if (!token) return;
      const res = await fetch("/api/billing/eupago/subscription/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ immediate: cancelImmediate, reason: cancelReason })
      });
      const json = await res.json();
      if (res.ok) {
        setFeedback(
          json.immediate
            ? t("Your subscription was cancelled cleanly. Your workout history remains preserved.")
            : t("Auto-renewal disabled cleanly. Your access stays active until the end of your current period.")
        );
        setShowCancelModal(false);
        await refreshProfile().catch(() => undefined);
        await loadBilling();
      } else {
        setFeedback(json.error || t("Could not cancel subscription."));
      }
    } finally {
      setCanceling(false);
    }
  };

  const sub = summary?.subscription;
  const activePeriodEnd = sub?.current_period_end ? new Date(sub.current_period_end) : null;
  const isPeriodValid = activePeriodEnd && nowMs > 0 ? activePeriodEnd.getTime() > nowMs : false;
  const daysRemaining =
    activePeriodEnd && isPeriodValid
      ? Math.max(0, Math.ceil((activePeriodEnd.getTime() - nowMs) / 86_400_000))
      : 0;
  const canCancel = Boolean(sub && sub.status === "active" && !sub.cancel_at_period_end);

  return (
    <div className="flex-1 max-w-5xl w-full mx-auto p-4 md:p-6 space-y-6 pb-32 sm:pb-16">
      <IosNavBar
        title={t("Billing & Membership")}
        subtitle={t("Manage your plan, payment history, renewals, and subscription lifecycle")}
      />

      {feedback && (
        <div role="status" className="p-3.5 rounded-2xl bg-sr-accent/15 border border-sr-accent/40 text-xs text-sr-accent flex items-center justify-between gap-2">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="font-bold">×</button>
        </div>
      )}

      {user?.isDemoAccount && (
        <div className="p-4 rounded-2xl bg-sr-panel border border-sr-line text-xs text-sr-muted flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span>{t("You are viewing the Demo Athlete account. Sign in with a member account to activate or manage live Eupago billing.")}</span>
          <Link href="/auth/login?next=/app/billing" className="px-4 py-2 rounded-xl bg-sr-brand text-white font-bold shrink-0 text-center">
            {t("Sign In")}
          </Link>
        </div>
      )}

      {/* Current Membership & Subscription Status */}
      <section className="ios-glass-card rounded-3xl p-5 md:p-6 border border-sr-line space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-wider text-sr-accent flex items-center gap-1.5">
              <CreditCard size={14} /> {t("Current Membership")}
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xl font-black text-sr-ink">
                {sub
                  ? sub.tier_months === 12
                    ? t("Yearly Membership")
                    : `${sub.tier_months}-${t("Month Membership")}`
                  : user?.membershipStatus === "active"
                  ? t("Active Membership")
                  : t("Free Member")}
              </h2>
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono uppercase border ${statusBadgeClass(sub?.status || user?.membershipStatus || "free")}`}>
                {sub?.cancel_at_period_end
                  ? t("Cancelling at Period End")
                  : sub?.status || user?.membershipStatus || "free"}
              </span>
              {sub?.billing_mode && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono border border-sr-line bg-sr-canvas text-sr-muted">
                  {sub.billing_mode === "recurring" ? t("Auto-Renewing") : t("One-Time Purchase")}
                </span>
              )}
            </div>

            {sub ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
                <div className="p-3 rounded-2xl bg-sr-canvas/70 border border-sr-line/60">
                  <div className="text-sr-muted">{t("Period Start")}</div>
                  <div className="font-bold text-sr-ink mt-0.5">
                    {sub.current_period_start ? new Date(sub.current_period_start).toLocaleDateString("en-GB") : "—"}
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-sr-canvas/70 border border-sr-line/60">
                  <div className="text-sr-muted">
                    {sub.billing_mode === "recurring" && !sub.cancel_at_period_end
                      ? t("Next Renewal Date")
                      : t("Access Expires")}
                  </div>
                  <div className="font-bold text-sr-ink mt-0.5">
                    {activePeriodEnd ? activePeriodEnd.toLocaleDateString("en-GB") : "—"}
                    {isPeriodValid && <span className="ml-1.5 text-sr-accent">({daysRemaining}d)</span>}
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-sr-canvas/70 border border-sr-line/60">
                  <div className="text-sr-muted">{t("Last Payment")}</div>
                  <div className="font-bold text-sr-ink mt-0.5">
                    {sub.last_payment_amount ? `€${Number(sub.last_payment_amount).toFixed(2)} EUR` : "—"}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-sr-muted">
                {t("Upgrade to unlock multi-week progression, advanced analytics, and full nutrition modules.")}
              </p>
            )}

            {sub?.last_failure_reason && (
              <div className="p-3 rounded-xl bg-[#FF5C5C]/10 border border-[#FF5C5C]/30 text-xs text-[#FF5C5C] flex items-center gap-2">
                <AlertTriangle size={14} />
                <span>{t("Payment issue:")} {sub.last_failure_reason}</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <Link
              href="/membership"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-sr-brand text-white text-xs font-bold hover:bg-sr-brand-hover"
            >
              <span>{sub?.status === "active" ? t("Upgrade / Renew") : t("Choose Plan")}</span>
              <ArrowUpRight size={14} />
            </Link>
            {canCancel && (
              <button
                type="button"
                onClick={() => setShowCancelModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#FF5C5C]/40 bg-[#FF5C5C]/10 text-[#FF5C5C] text-xs font-bold hover:bg-[#FF5C5C]/20"
              >
                <XCircle size={14} />
                <span>{t("Cancel Subscription")}</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Available Plans Quick Comparison */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-sm font-bold text-sr-ink">{t("Available Membership Plans (EUR)")}</h3>
          <Link href="/membership" className="text-xs font-semibold text-sr-accent hover:underline">
            {t("Compare & Checkout")} →
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {ALL_MEMBERSHIP_PLANS.map((plan) => (
            <div key={plan.id} className="ios-glass-card rounded-2xl p-4 border border-sr-line flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-sm text-sr-ink">{t(plan.name)}</strong>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-sr-canvas border border-sr-line text-sr-accent">
                    {plan.billingMode === "recurring" ? t("Recurring") : t("One-Time")}
                  </span>
                </div>
                <div className="text-2xl font-black text-sr-ink mt-1">
                  {formatPrice(plan.prices.EUR, "EUR", currentLanguage.code)}
                </div>
                <p className="text-xs text-sr-muted mt-1">{t(plan.description)}</p>
              </div>
              <Link
                href="/membership"
                className="w-full py-2 rounded-xl bg-sr-canvas border border-sr-line text-center text-xs font-bold text-sr-ink hover:border-sr-accent"
              >
                {sub?.plan_id === plan.id && sub?.status === "active" ? t("Renew Plan") : t("Select Plan")}
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Payment History */}
      <section className="ios-glass-card rounded-3xl p-5 md:p-6 border border-sr-line space-y-4">
        <div className="flex items-center justify-between">
          <div className="text-[11px] font-mono uppercase tracking-wider text-sr-accent flex items-center gap-1.5">
            <Receipt size={14} /> {t("Payment History")}
          </div>
          <button
            type="button"
            onClick={loadBilling}
            className="inline-flex items-center gap-1 text-xs font-semibold text-sr-muted hover:text-sr-ink"
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
            {t("Refresh")}
          </button>
        </div>

        {loading ? (
          <p className="text-xs text-sr-muted">{t("Loading billing history…")}</p>
        ) : !summary?.purchases?.length ? (
          <div className="p-4 rounded-2xl bg-sr-canvas/60 border border-sr-line/50 text-xs text-sr-muted">
            {t("No Eupago payment transactions recorded for this account yet.")}
          </div>
        ) : (
          <div className="space-y-2.5">
            {summary.purchases.map((tx) => (
              <div key={tx.id} className="p-3.5 rounded-2xl bg-sr-canvas/70 border border-sr-line/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-sr-ink">
                      €{Number(tx.amount).toFixed(2)} {tx.currency}
                    </strong>
                    {tx.coupon_code && tx.original_amount ? (
                      <span className="text-[11px] font-mono text-sr-muted line-through">
                        €{Number(tx.original_amount).toFixed(2)}
                      </span>
                    ) : null}
                    {tx.coupon_code ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-sr-accent/15 text-sr-accent">
                        {tx.coupon_code}
                      </span>
                    ) : null}
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono uppercase border ${statusBadgeClass(tx.status)}`}>
                      {tx.status}
                    </span>
                    <span className="text-sr-muted capitalize">
                      {tx.payment_method === "mbway"
                        ? "MB WAY"
                        : tx.payment_method === "multibanco"
                        ? "Multibanco"
                        : t("Credit Card")}
                    </span>
                  </div>
                  <div className="text-[11px] text-sr-muted font-mono">
                    {tx.entity ? `${t("Entity")}: ${tx.entity} · ` : ""}
                    {tx.provider_reference ? `${t("Ref")}: ${tx.provider_reference} · ` : ""}
                    {new Date(tx.paid_at || tx.created_at).toLocaleString("en-GB")}
                  </div>
                  {tx.failure_reason && (
                    <div className="text-[11px] text-[#FF5C5C]">{tx.failure_reason}</div>
                  )}
                </div>

                {tx.status === "pending" && (
                  <div className="flex items-center gap-2 shrink-0">
                    <Link
                      href={`/membership/payment-pending?purchase=${encodeURIComponent(tx.id)}`}
                      className="px-3 py-1.5 rounded-xl border border-sr-line text-sr-ink font-semibold"
                    >
                      {t("Instructions")}
                    </Link>
                    <button
                      type="button"
                      disabled={verifyingId === tx.id}
                      onClick={() => handleVerifyPurchase(tx.id)}
                      className="px-3 py-1.5 rounded-xl bg-sr-accent/15 border border-sr-accent/40 text-sr-accent font-bold"
                    >
                      {verifyingId === tx.id ? t("Checking…") : t("Verify")}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Subscription History Timeline */}
      <section className="ios-glass-card rounded-3xl p-5 md:p-6 border border-sr-line space-y-3">
        <div className="text-[11px] font-mono uppercase tracking-wider text-sr-muted flex items-center gap-1.5">
          <Calendar size={14} /> {t("Subscription Lifecycle History")}
        </div>
        {!summary?.history?.length ? (
          <p className="text-xs text-sr-muted">{t("Subscription activation, renewal, and cancellation events will appear here.")}</p>
        ) : (
          <div className="space-y-2">
            {summary.history.map((item) => (
              <div key={item.id} className="p-3 rounded-2xl bg-sr-canvas/60 border border-sr-line/50 flex items-start justify-between gap-3 text-xs">
                <div className="flex items-start gap-2.5">
                  {item.event_type === "activated" || item.event_type === "renewed" ? (
                    <CheckCircle2 size={15} className="text-[#28DA8B] shrink-0 mt-0.5" />
                  ) : item.event_type === "renewal_failed" ? (
                    <AlertTriangle size={15} className="text-[#FF5C5C] shrink-0 mt-0.5" />
                  ) : (
                    <Clock size={15} className="text-sr-muted shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-bold text-sr-ink capitalize">{item.event_type.replace(/_/g, " ")}</div>
                    {item.notes && <div className="text-[11px] text-sr-muted">{item.notes}</div>}
                  </div>
                </div>
                <span className="text-[10px] font-mono text-sr-muted shrink-0">
                  {new Date(item.created_at).toLocaleString("en-GB")}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="flex items-center gap-2 text-xs text-sr-muted px-2">
        <ShieldCheck size={14} className="text-sr-accent shrink-0" />
        <span>{t("Payments are processed directly by Eupago. Card numbers are never stored on ShapeRadar servers.")}</span>
      </div>

      {/* Cancel Confirmation Modal */}
      {showCancelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-sr-panel border border-sr-line p-6 space-y-4">
            <h3 className="text-lg font-bold text-sr-ink">{t("Cancel Subscription")}</h3>
            <p className="text-xs text-sr-muted">
              {t("Turning off renewal stops future billing while keeping all your workout logs, measurements, and assessment history intact.")}
            </p>
            <label className="flex items-center gap-2 text-xs text-sr-ink">
              <input
                type="checkbox"
                checked={cancelImmediate}
                onChange={(e) => setCancelImmediate(e.target.checked)}
                className="accent-sr-brand"
              />
              {t("Revoke access immediately instead of waiting until current period end")}
            </label>
            <textarea
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder={t("Optional reason for cancellation...")}
              rows={2}
              className="w-full rounded-xl bg-sr-canvas border border-sr-line p-3 text-xs text-sr-ink"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCancelModal(false)}
                className="px-4 py-2 rounded-xl border border-sr-line text-xs font-semibold text-sr-ink"
              >
                {t("Keep Membership")}
              </button>
              <button
                type="button"
                disabled={canceling}
                onClick={handleCancelSubscription}
                className="px-4 py-2 rounded-xl bg-[#FF5C5C] text-white text-xs font-bold disabled:opacity-50"
              >
                {canceling ? t("Cancelling…") : t("Confirm Cancellation")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
