"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  DollarSign,
  TrendingUp,
  Users,
  Clock,
  AlertTriangle,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Copy,
  Check,
  Lock,
  ShieldCheck,
  Search,
  Tag,
  Dumbbell,
  Utensils,
  Settings,
  Activity
} from "lucide-react";
import { IosNavBar } from "@/components/layout/IosNavBar";
import { useAuth } from "@/lib/auth/authContext";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { supabase } from "@/lib/supabase/client";

type AdminPaymentData = {
  metrics: {
    totalRevenueEur: number;
    mrrEur: number;
    activeSubscriptions: number;
    activeRecurringSubscriptions: number;
    activeOneTimeMemberships: number;
    pendingPaymentsCount: number;
    pendingPaymentsAmountEur: number;
    failedPaymentsCount: number;
    expiredMembershipsCount: number;
  };
  diagnostics: {
    configured: boolean;
    mode: "production" | "sandbox";
    baseUrl: string;
    apiKeyPresent: boolean;
    apiKeyValid: boolean;
    apiKeyError?: string;
    webhookEndpointUrl: string;
    methods: {
      multibanco: { enabled: boolean; reason: string };
      mbway: { enabled: boolean; reason: string };
      cardOneTime: { enabled: boolean; code?: string; reason: string };
      recurringSubscription: { enabled: boolean; code?: string; reason: string };
    };
    optionalCredentials: {
      oauthConfigured: boolean;
      webhookV2Configured: boolean;
      webhookV1TriggerAllowed: boolean;
    };
    checkedAt: string;
  };
  purchases: Array<{
    id: string;
    customerEmail: string;
    customerName: string;
    plan_id: string;
    tier_months: number;
    amount: number;
    original_amount?: number | null;
    discount_amount?: number | null;
    coupon_code?: string | null;
    is_test_transaction?: boolean;
    currency: string;
    payment_method: string;
    purchase_type: string;
    billing_mode: string;
    status: string;
    provider_reference: string | null;
    entity: string | null;
    paid_trid: string | null;
    verified_via: string | null;
    failure_reason: string | null;
    paid_at: string | null;
    created_at: string;
  }>;
  subscriptions: Array<{
    id: string;
    user_id: string;
    customerEmail: string;
    customerName: string;
    provider: string;
    is_sandbox: boolean;
    status: string;
    tier_months: number;
    plan_id: string | null;
    billing_mode: string;
    periodicity: string | null;
    cancel_at_period_end: boolean;
    next_billing_at: string | null;
    current_period_end: string | null;
    failed_payment_count: number;
    last_failure_reason: string | null;
  }>;
  coupons: Array<{
    id: string;
    code: string;
    discount_percent: number;
    is_active: boolean;
    is_test_only: boolean;
    max_total_uses: number | null;
    current_uses: number;
    single_use_per_user: boolean;
    allowed_emails: string[];
    recurring_first_payment_only: boolean;
    disable_after_verified_payment: boolean;
    expires_at: string | null;
  }>;
  redemptions: Array<{
    id: string;
    coupon_id: string;
    customerEmail: string;
    purchase_id: string | null;
    status: string;
    original_cents: number;
    discount_cents: number;
    final_cents: number;
    created_at: string;
    redeemed_at: string | null;
  }>;
};

type AdminOperationsData = {
  customerStats: {
    totalRegistered: number;
    activePaid: number;
    expiredOrCancelled: number;
    freeMembers: number;
    newLast7Days: number;
    totalWorkoutsLogged: number;
  };
  customers: Array<{
    id: string;
    email: string;
    full_name: string | null;
    role: string;
    membership_status: string;
    membership_tier: string | null;
    created_at: string;
    workoutsLoggedCount: number;
    lastWorkoutAt: string | null;
  }>;
  exercises: Array<{
    id: string;
    name: string;
    difficulty: string;
    category: string;
    primary_muscles: string[];
    review_status: string;
  }>;
  recipes: Array<{
    id: string;
    name: string;
    category: string;
    calories: number;
    proteinG: number;
    isActive: boolean;
    reviewStatus: string;
  }>;
  appSettings: Array<{
    setting_key: string;
    value_json: Record<string, unknown>;
    description: string | null;
  }>;
};

type AdminTab = "payments" | "coupons" | "customers" | "catalog";

export default function AdminPaymentsPage() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>("payments");
  const [data, setData] = useState<AdminPaymentData | null>(null);
  const [opsData, setOpsData] = useState<AdminOperationsData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [customerSearch, setCustomerSearch] = useState<string>("");
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  // Coupon editor state (populated from DB, never hardcoded)
  const [couponActive, setCouponActive] = useState(false);
  const [couponTestOnly, setCouponTestOnly] = useState(true);
  const [couponDiscountPercent, setCouponDiscountPercent] = useState(99);
  const [couponEmailsText, setCouponEmailsText] = useState("");
  const [couponMaxUses, setCouponMaxUses] = useState(5);
  const [couponExpiresAt, setCouponExpiresAt] = useState("");
  const [couponDisableAfterPaid, setCouponDisableAfterPaid] = useState(true);
  const [selectedCouponCode, setSelectedCouponCode] = useState<string>("");

  // New coupon creation state
  const [newCouponCode, setNewCouponCode] = useState("");
  const [newCouponDiscount, setNewCouponDiscount] = useState(100);
  const [newCouponMaxUses, setNewCouponMaxUses] = useState(25);
  const [newCouponTestOnly, setNewCouponTestOnly] = useState(false);

  // Support setting state
  const [supportEmailInput, setSupportEmailInput] = useState("");

  const loadAdminAll = useCallback(
    async (probe = false) => {
      if (!user) return;
      setLoading(true);
      try {
        const headers: Record<string, string> = {};
        if (supabase) {
          const token = (await supabase.auth.getSession())?.data.session?.access_token;
          if (token) headers.Authorization = `Bearer ${token}`;
        }
        const [payRes, opsRes] = await Promise.all([
          fetch(`/api/admin/payments${probe ? "?probe=1" : ""}`, { headers, cache: "no-store" }),
          fetch("/api/admin/operations", { headers, cache: "no-store" })
        ]);
        const payJson = await payRes.json();
        if (!payRes.ok) {
          setError(payJson.error || "Administrator privileges required.");
          return;
        }
        setData(payJson);
        if (payJson.coupons?.length > 0) {
          const preferred =
            payJson.coupons.find((item: { code: string }) => item.code === selectedCouponCode) ||
            payJson.coupons[0];
          setSelectedCouponCode(preferred.code);
          setCouponActive(Boolean(preferred.is_active));
          setCouponTestOnly(Boolean(preferred.is_test_only));
          setCouponDiscountPercent(Number(preferred.discount_percent) || 99);
          setCouponEmailsText((preferred.allowed_emails || []).join(", "));
          setCouponMaxUses(preferred.max_total_uses ?? 100);
          setCouponExpiresAt(preferred.expires_at ? preferred.expires_at.slice(0, 16) : "");
          setCouponDisableAfterPaid(Boolean(preferred.disable_after_verified_payment));
        }

        if (opsRes.ok) {
          const opsJson: AdminOperationsData = await opsRes.json();
          setOpsData(opsJson);
          const supportSetting = opsJson.appSettings.find((s) => s.setting_key === "support_contact");
          if (supportSetting && typeof supportSetting.value_json?.email === "string") {
            setSupportEmailInput(supportSetting.value_json.email);
          }
        }
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load admin operations.");
      } finally {
        setLoading(false);
      }
    },
    [user]
  );

  useEffect(() => {
    loadAdminAll();
  }, [loadAdminAll]);

  const runPaymentAction = async (label: string, payload: Record<string, unknown>) => {
    if (!supabase) return;
    setBusyAction(label);
    setFeedback(null);
    try {
      const token = (await supabase.auth.getSession())?.data.session?.access_token;
      const res = await fetch("/api/admin/payments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify(payload)
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback(json.error || "Action failed.");
      } else {
        setFeedback(`${label}: ${JSON.stringify(json.summary || json.result || { ok: true })}`);
        await loadAdminAll(payload.action === "probe_channel");
      }
    } finally {
      setBusyAction(null);
    }
  };

  const runOpsAction = async (label: string, payload: Record<string, unknown>) => {
    if (!supabase) return;
    setBusyAction(label);
    setFeedback(null);
    try {
      const token = (await supabase.auth.getSession())?.data.session?.access_token;
      const res = await fetch("/api/admin/operations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify(payload)
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback(json.error || "Action failed.");
      } else {
        setFeedback(`${label}: updated cleanly.`);
        await loadAdminAll(false);
      }
    } finally {
      setBusyAction(null);
    }
  };

  if (loading && !data) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 text-xs text-sr-muted">
        {t("Loading ShapeRadar Admin Operations…")}
      </div>
    );
  }

  if (error || !user || user.role !== "admin") {
    return (
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-md w-full p-6 rounded-3xl bg-sr-panel border border-[#FF5C5C]/40 text-center space-y-3">
          <Lock size={30} className="text-[#FF5C5C] mx-auto" />
          <h2 className="text-lg font-bold text-sr-ink">{t("Administrator Access Required")}</h2>
          <p className="text-xs text-sr-muted">{error || t("Ordinary member accounts cannot view payment or business administration.")}</p>
        </div>
      </div>
    );
  }

  const m = data?.metrics;
  const d = data?.diagnostics;
  const filteredPurchases = (data?.purchases || []).filter((tx) => {
    if (statusFilter !== "all" && tx.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      return (
        tx.customerEmail.toLowerCase().includes(q) ||
        (tx.provider_reference || "").toLowerCase().includes(q) ||
        (tx.coupon_code || "").toLowerCase().includes(q) ||
        tx.plan_id.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const filteredCustomers = (opsData?.customers || []).filter((c) => {
    if (!customerSearch.trim()) return true;
    const q = customerSearch.trim().toLowerCase();
    return (
      c.email.toLowerCase().includes(q) ||
      (c.full_name || "").toLowerCase().includes(q) ||
      c.membership_status.toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex-1 max-w-6xl w-full mx-auto p-4 md:p-6 space-y-6 pb-32 sm:pb-16">
      <IosNavBar
        title={t("Admin Operations & Payments")}
        subtitle={t("Revenue, strictly recurring MRR, Eupago reconciliation, private coupons, customers, catalog, and settings")}
      />

      {feedback && (
        <div role="status" className="p-3.5 rounded-2xl bg-sr-accent/15 border border-sr-accent/40 text-xs text-sr-accent flex items-center justify-between gap-2">
          <span className="break-all">{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="font-bold">×</button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: "payments", label: "Payments & MRR", Icon: DollarSign },
          { id: "coupons", label: "Testing Coupons", Icon: Tag },
          { id: "customers", label: "Customers & Activity", Icon: Users },
          { id: "catalog", label: "Exercises, Recipes & Settings", Icon: Settings }
        ].map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id as AdminTab)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold border transition-colors ${
              activeTab === id
                ? "bg-sr-brand text-white border-sr-brand"
                : "bg-sr-panel text-sr-muted border-sr-line hover:text-sr-ink"
            }`}
          >
            <Icon size={14} />
            {t(label)}
          </button>
        ))}
      </div>

      {/* TAB 1: PAYMENTS, REVENUE, SUBSCRIPTIONS & DIAGNOSTICS */}
      {activeTab === "payments" && (
        <div className="space-y-6">
          {m && (
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
              <div className="ios-glass-card rounded-2xl p-4 border border-sr-line">
                <div className="text-sr-muted flex items-center gap-1"><DollarSign size={13} /> {t("Collected Revenue")}</div>
                <div className="text-2xl font-black text-[#28DA8B] mt-1">€{m.totalRevenueEur.toFixed(2)}</div>
                <div className="text-[10px] text-sr-muted mt-0.5">{t("Verified paid only")}</div>
              </div>
              <div className="ios-glass-card rounded-2xl p-4 border border-sr-line">
                <div className="text-sr-muted flex items-center gap-1"><TrendingUp size={13} /> {t("Recurring MRR")}</div>
                <div className="text-2xl font-black text-sr-ink mt-1">€{m.mrrEur.toFixed(2)}</div>
                <div className="text-[10px] text-sr-muted mt-0.5">{m.activeRecurringSubscriptions} {t("recurring active")}</div>
              </div>
              <div className="ios-glass-card rounded-2xl p-4 border border-sr-line">
                <div className="text-sr-muted flex items-center gap-1"><Users size={13} /> {t("Active Memberships")}</div>
                <div className="text-2xl font-black text-sr-accent mt-1">{m.activeSubscriptions}</div>
                <div className="text-[10px] text-sr-muted mt-0.5">{m.activeOneTimeMemberships} {t("one-time active")}</div>
              </div>
              <div className="ios-glass-card rounded-2xl p-4 border border-sr-line">
                <div className="text-sr-muted flex items-center gap-1"><Clock size={13} /> {t("Pending / Failed")}</div>
                <div className="text-2xl font-black text-[#FFB020] mt-1">
                  {m.pendingPaymentsCount} <span className="text-sm text-[#FF5C5C]">/ {m.failedPaymentsCount}</span>
                </div>
                <div className="text-[10px] text-sr-muted mt-0.5">€{m.pendingPaymentsAmountEur.toFixed(2)} {t("pending")}</div>
              </div>
              <div className="ios-glass-card rounded-2xl p-4 border border-sr-line">
                <div className="text-sr-muted flex items-center gap-1"><AlertTriangle size={13} /> {t("Expired")}</div>
                <div className="text-2xl font-black text-[#FF5C5C] mt-1">{m.expiredMembershipsCount}</div>
              </div>
            </div>
          )}

          {d && (
            <section className="ios-glass-card rounded-3xl p-5 border border-sr-line space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-mono uppercase tracking-wider text-sr-accent flex items-center gap-1.5">
                    <ShieldCheck size={14} /> {t("Eupago Configuration & Channel Status")}
                  </div>
                  <div className="text-xs text-sr-muted mt-0.5">
                    {t("Endpoint:")} <code className="text-sr-ink">{d.baseUrl}</code> ({d.mode}) ·{" "}
                    {d.apiKeyValid ? (
                      <span className="text-[#28DA8B] font-semibold">{t("API Key Verified ✓")}</span>
                    ) : (
                      <span className="text-[#FF5C5C] font-semibold">{d.apiKeyError || t("API Key Invalid / Missing")}</span>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => runPaymentAction("Reconcile Pending", { action: "reconcile_all_pending" })}
                    className="px-3.5 py-2 rounded-xl bg-sr-brand text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <RefreshCw size={13} className={busyAction === "Reconcile Pending" ? "animate-spin" : ""} />
                    {t("Reconcile All Pending")}
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => runPaymentAction("Renewal Sweep", { action: "run_renewal_sweep" })}
                    className="px-3.5 py-2 rounded-xl border border-sr-line bg-sr-canvas text-sr-ink text-xs font-bold disabled:opacity-50"
                  >
                    {t("Run Renewals & Expiries")}
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => runPaymentAction("Probe Channel", { action: "probe_channel" })}
                    className="px-3.5 py-2 rounded-xl border border-sr-line bg-sr-canvas text-sr-accent text-xs font-bold disabled:opacity-50"
                  >
                    {t("Re-Probe Channel")}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                {[
                  { label: "Multibanco (One-Time)", info: d.methods.multibanco },
                  { label: "MB WAY (One-Time)", info: d.methods.mbway },
                  { label: "Credit Card (Visa/MC)", info: d.methods.cardOneTime },
                  { label: "Recurring Card Subscriptions", info: d.methods.recurringSubscription }
                ].map(({ label, info }) => (
                  <div key={label} className="p-3 rounded-2xl bg-sr-canvas/70 border border-sr-line/70 space-y-1">
                    <div className="flex items-center justify-between gap-2 font-bold text-sr-ink">
                      <span>{label}</span>
                      {info.enabled ? (
                        <CheckCircle2 size={14} className="text-[#28DA8B] shrink-0" />
                      ) : (
                        <XCircle size={14} className="text-[#FFB020] shrink-0" />
                      )}
                    </div>
                    <p className="text-[11px] text-sr-muted">{info.reason}</p>
                  </div>
                ))}
              </div>

              <div className="p-3 rounded-2xl bg-sr-canvas/70 border border-sr-line/60 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold text-sr-ink">{t("Eupago Callback Endpoint URL")}</div>
                  <div className="text-[11px] font-mono text-sr-muted truncate">{d.webhookEndpointUrl}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(d.webhookEndpointUrl);
                    setCopiedWebhook(true);
                    setTimeout(() => setCopiedWebhook(false), 2000);
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-sr-line text-sr-accent font-semibold inline-flex items-center gap-1 shrink-0"
                >
                  {copiedWebhook ? <Check size={12} /> : <Copy size={12} />}
                  {copiedWebhook ? t("Copied") : t("Copy")}
                </button>
              </div>
            </section>
          )}

          {/* Transactions */}
          <section className="ios-glass-card rounded-3xl p-5 border border-sr-line space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-sr-ink">{t("Transaction History")} ({filteredPurchases.length})</h3>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search size={13} className="absolute left-3 top-3 text-sr-muted" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t("Search email, ref, coupon…")}
                    className="h-9 pl-8 pr-3 rounded-xl bg-sr-canvas border border-sr-line text-xs text-sr-ink"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-9 px-3 rounded-xl bg-sr-canvas border border-sr-line text-xs text-sr-ink"
                >
                  {["all", "pending", "paid", "failed", "expired", "cancelled", "refunded"].map((st) => (
                    <option key={st} value={st}>{st.toUpperCase()}</option>
                  ))}
                </select>
              </div>
            </div>

            {filteredPurchases.length === 0 ? (
              <p className="text-xs text-sr-muted">{t("No transactions match the selected filter.")}</p>
            ) : (
              <div className="space-y-2 max-h-[380px] overflow-y-auto">
                {filteredPurchases.map((tx) => (
                  <div key={tx.id} className="p-3 rounded-2xl bg-sr-canvas/70 border border-sr-line/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <strong className="text-sr-ink">{tx.customerEmail}</strong>
                        <span className="px-2 py-0.5 rounded-full bg-sr-panel border border-sr-line text-[10px] font-mono">
                          €{Number(tx.amount).toFixed(2)} {tx.currency} · {tx.payment_method}
                        </span>
                        {tx.coupon_code && (
                          <span className="px-2 py-0.5 rounded-full bg-sr-accent/15 text-sr-accent text-[10px] font-mono">
                            {tx.coupon_code} (orig €{Number(tx.original_amount || tx.amount).toFixed(2)})
                          </span>
                        )}
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono uppercase ${
                          tx.status === "paid" ? "bg-[#28DA8B]/15 text-[#28DA8B]" : tx.status === "pending" ? "bg-[#FFB020]/15 text-[#FFB020]" : "bg-[#FF5C5C]/15 text-[#FF5C5C]"
                        }`}>
                          {tx.status}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-sr-muted truncate">
                        {tx.plan_id} · ref: {tx.provider_reference || "—"} · {new Date(tx.created_at).toLocaleString("en-GB")}
                        {tx.verified_via ? ` · via ${tx.verified_via}` : ""}
                      </div>
                      {tx.failure_reason && <div className="text-[11px] text-[#FF5C5C]">{tx.failure_reason}</div>}
                    </div>

                    {tx.status === "pending" && (
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => runPaymentAction(`Verify ${tx.id.slice(0, 8)}`, { action: "reconcile_purchase", purchaseId: tx.id })}
                        className="px-3 py-1.5 rounded-xl bg-sr-accent/15 border border-sr-accent/40 text-sr-accent font-bold shrink-0"
                      >
                        {t("Reconcile")}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Member Subscriptions with Admin Cancellation */}
          <section className="ios-glass-card rounded-3xl p-5 border border-sr-line space-y-3">
            <h3 className="text-sm font-bold text-sr-ink">{t("Member Subscriptions")} ({data?.subscriptions?.length || 0})</h3>
            {!data?.subscriptions?.length ? (
              <p className="text-xs text-sr-muted">{t("No subscription records found.")}</p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {data.subscriptions.map((sub) => (
                  <div key={sub.id} className="p-3 rounded-2xl bg-sr-canvas/70 border border-sr-line/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <strong className="text-sr-ink">{sub.customerEmail}</strong>
                        <span className="text-sr-muted font-mono text-[11px]">{sub.provider} · {sub.billing_mode || "one_time"} · {sub.tier_months}m</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono uppercase ${
                          sub.status === "active" ? "bg-[#28DA8B]/15 text-[#28DA8B]" : "bg-[#FF5C5C]/15 text-[#FF5C5C]"
                        }`}>
                          {sub.cancel_at_period_end ? "cancel_scheduled" : sub.status}
                        </span>
                      </div>
                      {sub.last_failure_reason && (
                        <div className="text-[11px] text-[#FF5C5C]">Failed ({sub.failed_payment_count}): {sub.last_failure_reason}</div>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono text-sr-muted">
                        {t("End:")} {sub.current_period_end ? new Date(sub.current_period_end).toLocaleDateString("en-GB") : "—"}
                      </span>
                      {sub.status === "active" && (
                        <button
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() =>
                            runPaymentAction("Cancel Subscription", {
                              action: "admin_cancel_subscription",
                              subscriptionId: sub.id,
                              immediate: true
                            })
                          }
                          className="px-2.5 py-1 rounded-lg bg-[#FF5C5C]/15 border border-[#FF5C5C]/40 text-[#FF5C5C] text-[11px] font-bold"
                        >
                          {t("Cancel")}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: PROMO & ACCESS COUPONS */}
      {activeTab === "coupons" && (
        <div className="space-y-6">
          <section className="ios-glass-card rounded-3xl p-5 border border-sr-line space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-sr-ink flex items-center gap-1.5">
                  <Tag size={15} className="text-sr-accent" /> {t("Membership Access & Promo Coupons")}
                </h3>
                <p className="text-sr-muted mt-0.5">
                  {t("Admin-only controls. Supports 1–99% discounted checkout (Eupago €1+ minimum) and 100% full-access activation codes.")}
                </p>
              </div>
              {selectedCouponCode && (
                <span className="px-3 py-1 rounded-full font-mono font-bold bg-sr-canvas border border-sr-accent/40 text-sr-accent">
                  {selectedCouponCode} (-{couponDiscountPercent}%)
                </span>
              )}
            </div>

            {data?.coupons?.length ? (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  {data.coupons.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setSelectedCouponCode(c.code);
                        setCouponActive(Boolean(c.is_active));
                        setCouponTestOnly(Boolean(c.is_test_only));
                        setCouponDiscountPercent(Number(c.discount_percent));
                        setCouponEmailsText((c.allowed_emails || []).join(", "));
                        setCouponMaxUses(c.max_total_uses ?? 100);
                        setCouponExpiresAt(c.expires_at ? c.expires_at.slice(0, 16) : "");
                        setCouponDisableAfterPaid(Boolean(c.disable_after_verified_payment));
                      }}
                      className={`px-3 py-1.5 rounded-xl border font-mono font-bold transition-colors ${
                        selectedCouponCode === c.code
                          ? "bg-sr-brand/20 border-sr-accent text-sr-accent"
                          : "bg-sr-canvas border-sr-line text-sr-muted hover:text-sr-ink"
                      }`}
                    >
                      {c.code} · {c.discount_percent}% ({c.current_uses}/{c.max_total_uses ?? "∞"})
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label className="flex items-center gap-2 p-3 rounded-2xl bg-sr-canvas border border-sr-line">
                    <input
                      type="checkbox"
                      checked={couponActive}
                      onChange={(e) => setCouponActive(e.target.checked)}
                      className="accent-sr-brand"
                    />
                    <span className="font-bold text-sr-ink">{t("Coupon Active")}</span>
                  </label>

                  <label className="flex items-center gap-2 p-3 rounded-2xl bg-sr-canvas border border-sr-line">
                    <input
                      type="checkbox"
                      checked={couponDisableAfterPaid}
                      onChange={(e) => setCouponDisableAfterPaid(e.target.checked)}
                      className="accent-sr-brand"
                    />
                    <span className="font-bold text-sr-ink">{t("Auto-Disable After Verified Payment")}</span>
                  </label>

                  <label className="flex items-center gap-2 p-3 rounded-2xl bg-sr-canvas border border-sr-line">
                    <input
                      type="checkbox"
                      checked={couponTestOnly}
                      onChange={(e) => setCouponTestOnly(e.target.checked)}
                      className="accent-sr-brand"
                    />
                    <span className="font-bold text-sr-ink">{t("Restrict to Allowlisted Emails Only")}</span>
                  </label>

                  <div>
                    <label className="block text-sr-muted mb-1">{t("Discount Percentage (1–100%)")}</label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={couponDiscountPercent}
                      onChange={(e) => setCouponDiscountPercent(Math.min(100, Math.max(1, Number(e.target.value))))}
                      className="w-full h-10 px-3 rounded-xl bg-sr-canvas border border-sr-line text-sr-ink"
                    />
                  </div>

                  <div>
                    <label className="block text-sr-muted mb-1">{t("Max Total Redemptions")}</label>
                    <input
                      type="number"
                      min={1}
                      max={100000}
                      value={couponMaxUses}
                      onChange={(e) => setCouponMaxUses(Number(e.target.value))}
                      className="w-full h-10 px-3 rounded-xl bg-sr-canvas border border-sr-line text-sr-ink"
                    />
                  </div>

                  <div>
                    <label className="block text-sr-muted mb-1">{t("Expiration Date/Time (UTC)")}</label>
                    <input
                      type="datetime-local"
                      value={couponExpiresAt}
                      onChange={(e) => setCouponExpiresAt(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-sr-canvas border border-sr-line text-sr-ink"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sr-muted mb-1">{t("Allowlisted Emails (when restricted, comma-separated)")}</label>
                  <textarea
                    rows={2}
                    value={couponEmailsText}
                    onChange={(e) => setCouponEmailsText(e.target.value)}
                    placeholder="member@example.com"
                    className="w-full p-3 rounded-xl bg-sr-canvas border border-sr-line text-sr-ink font-mono"
                  />
                </div>

                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => {
                    const emails = couponEmailsText
                      .split(/[,\n]+/)
                      .map((s) => s.trim())
                      .filter(Boolean);
                    runPaymentAction("Update Coupon", {
                      action: "update_coupon",
                      code: selectedCouponCode,
                      isActive: couponActive,
                      isTestOnly: couponTestOnly,
                      discountPercent: couponDiscountPercent,
                      allowedEmails: emails,
                      maxTotalUses: couponMaxUses,
                      expiresAt: couponExpiresAt ? new Date(couponExpiresAt).toISOString() : null,
                      disableAfterVerifiedPayment: couponDisableAfterPaid
                    });
                  }}
                  className="px-5 py-2.5 rounded-xl bg-sr-brand text-white font-bold"
                >
                  {t("Save Coupon Rules")}
                </button>
              </div>
            ) : (
              <p className="text-sr-muted">{t("No coupons found yet. Create one below.")}</p>
            )}
          </section>

          <section className="ios-glass-card rounded-3xl p-5 border border-sr-line space-y-4 text-xs">
            <h3 className="text-sm font-bold text-sr-ink">{t("Create New Coupon Code")}</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-sr-muted mb-1">{t("Code (A–Z, 0–9, _ or -)")}</label>
                <input
                  type="text"
                  value={newCouponCode}
                  onChange={(e) => setNewCouponCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))}
                  placeholder="VIP100"
                  className="w-full h-10 px-3 rounded-xl bg-sr-canvas border border-sr-line text-sr-ink font-mono uppercase"
                />
              </div>
              <div>
                <label className="block text-sr-muted mb-1">{t("Discount % (1–100)")}</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={newCouponDiscount}
                  onChange={(e) => setNewCouponDiscount(Math.min(100, Math.max(1, Number(e.target.value))))}
                  className="w-full h-10 px-3 rounded-xl bg-sr-canvas border border-sr-line text-sr-ink"
                />
              </div>
              <div>
                <label className="block text-sr-muted mb-1">{t("Max Redemptions")}</label>
                <input
                  type="number"
                  min={1}
                  max={100000}
                  value={newCouponMaxUses}
                  onChange={(e) => setNewCouponMaxUses(Number(e.target.value))}
                  className="w-full h-10 px-3 rounded-xl bg-sr-canvas border border-sr-line text-sr-ink"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sr-muted">
              <input
                type="checkbox"
                checked={newCouponTestOnly}
                onChange={(e) => setNewCouponTestOnly(e.target.checked)}
                className="accent-sr-brand"
              />
              <span>{t("Require allowlisted email list (off = valid for any signed-in user)")}</span>
            </label>
            <button
              type="button"
              disabled={busyAction !== null || newCouponCode.trim().length < 3}
              onClick={async () => {
                const codeToCreate = newCouponCode.trim().toUpperCase();
                await runPaymentAction("Create Coupon", {
                  action: "create_coupon",
                  code: codeToCreate,
                  discountPercent: newCouponDiscount,
                  isActive: true,
                  isTestOnly: newCouponTestOnly,
                  allowedEmails: [],
                  maxTotalUses: newCouponMaxUses,
                  singleUsePerUser: true,
                  disableAfterVerifiedPayment: false
                });
                setSelectedCouponCode(codeToCreate);
                setNewCouponCode("");
              }}
              className="px-5 py-2.5 rounded-xl bg-sr-accent text-black font-bold disabled:opacity-50"
            >
              {t("Create Active Coupon")}
            </button>
          </section>

          <section className="ios-glass-card rounded-3xl p-5 border border-sr-line space-y-3 text-xs">
            <h3 className="text-sm font-bold text-sr-ink">{t("Coupon Redemptions Log")} ({data?.redemptions?.length || 0})</h3>
            {!data?.redemptions?.length ? (
              <p className="text-sr-muted">{t("No coupon redemptions recorded yet.")}</p>
            ) : (
              <div className="space-y-2">
                {data.redemptions.map((r) => (
                  <div key={r.id} className="p-3 rounded-2xl bg-sr-canvas/70 border border-sr-line/60 flex items-center justify-between">
                    <div>
                      <strong className="text-sr-ink">{r.customerEmail}</strong>
                      <span className="ml-2 text-sr-muted font-mono">
                        €{(r.original_cents / 100).toFixed(2)} → €{(r.final_cents / 100).toFixed(2)} · {r.status}
                      </span>
                    </div>
                    <span className="font-mono text-sr-muted">{new Date(r.created_at).toLocaleString("en-GB")}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: CUSTOMERS & ACTIVITY */}
      {activeTab === "customers" && (
        <div className="space-y-6 text-xs">
          {opsData?.customerStats && (
            <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
              {[
                { label: "Total Users", value: opsData.customerStats.totalRegistered },
                { label: "Active Paid", value: opsData.customerStats.activePaid },
                { label: "Expired / Cancelled", value: opsData.customerStats.expiredOrCancelled },
                { label: "Free Members", value: opsData.customerStats.freeMembers },
                { label: "New (7 Days)", value: opsData.customerStats.newLast7Days },
                { label: "Workouts Logged", value: opsData.customerStats.totalWorkoutsLogged }
              ].map((s) => (
                <div key={s.label} className="ios-glass-card rounded-2xl p-4 border border-sr-line">
                  <div className="text-sr-muted flex items-center gap-1"><Activity size={12} /> {t(s.label)}</div>
                  <div className="text-2xl font-black text-sr-ink mt-1">{s.value}</div>
                </div>
              ))}
            </div>
          )}

          <section className="ios-glass-card rounded-3xl p-5 border border-sr-line space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-sr-ink">{t("Customer Directory & Activity")} ({filteredCustomers.length})</h3>
              <input
                type="text"
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                placeholder={t("Filter by email, name, or status…")}
                className="h-9 px-3 rounded-xl bg-sr-canvas border border-sr-line text-sr-ink"
              />
            </div>

            <div className="space-y-2 max-h-[420px] overflow-y-auto">
              {filteredCustomers.map((c) => (
                <div key={c.id} className="p-3 rounded-2xl bg-sr-canvas/70 border border-sr-line/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-sr-ink">{c.full_name || c.email}</strong>
                      <span className="text-sr-muted font-mono">{c.email}</span>
                      <span className="px-2 py-0.5 rounded-full bg-sr-panel border border-sr-line text-[10px] font-mono uppercase">
                        {c.membership_status} · {c.role}
                      </span>
                    </div>
                    <div className="text-[11px] text-sr-muted mt-0.5">
                      {t("Registered:")} {new Date(c.created_at).toLocaleDateString("en-GB")} ·{" "}
                      {t("Workouts logged:")} {c.workoutsLoggedCount}
                      {c.lastWorkoutAt ? ` · Last workout ${new Date(c.lastWorkoutAt).toLocaleDateString("en-GB")}` : ""}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: EXERCISE MANAGEMENT, RECIPE MANAGEMENT & APP SETTINGS */}
      {activeTab === "catalog" && (
        <div className="space-y-6 text-xs">
          <section className="ios-glass-card rounded-3xl p-5 border border-sr-line space-y-3">
            <h3 className="text-sm font-bold text-sr-ink flex items-center gap-1.5">
              <Settings size={15} className="text-sr-accent" /> {t("Application Settings")}
            </h3>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="email"
                value={supportEmailInput}
                onChange={(e) => setSupportEmailInput(e.target.value)}
                placeholder="support@shaperadar.com"
                className="flex-1 h-10 px-3 rounded-xl bg-sr-canvas border border-sr-line text-sr-ink"
              />
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() =>
                  runOpsAction("Save Support Setting", {
                    action: "update_app_setting",
                    settingKey: "support_contact",
                    valueJson: { email: supportEmailInput.trim() }
                  })
                }
                className="h-10 px-4 rounded-xl bg-sr-brand text-white font-bold"
              >
                {t("Save Setting")}
              </button>
            </div>
          </section>

          <section className="ios-glass-card rounded-3xl p-5 border border-sr-line space-y-3">
            <h3 className="text-sm font-bold text-sr-ink flex items-center gap-1.5">
              <Dumbbell size={15} className="text-sr-accent" /> {t("Exercise Review Management")} ({opsData?.exercises?.length || 0})
            </h3>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {(opsData?.exercises || []).map((ex) => (
                <div key={ex.id} className="p-2.5 rounded-xl bg-sr-canvas/70 border border-sr-line/60 flex items-center justify-between gap-2">
                  <div>
                    <strong className="text-sr-ink">{ex.name}</strong>
                    <span className="ml-2 text-sr-muted">{ex.category} · {ex.difficulty}</span>
                  </div>
                  <select
                    value={ex.review_status}
                    onChange={(e) =>
                      runOpsAction(`Exercise ${ex.name}`, {
                        action: "update_exercise_status",
                        exerciseId: ex.id,
                        reviewStatus: e.target.value
                      })
                    }
                    className="h-8 px-2 rounded-lg bg-sr-panel border border-sr-line text-sr-ink"
                  >
                    <option value="approved">approved</option>
                    <option value="pending_review">pending_review</option>
                    <option value="rejected">rejected</option>
                  </select>
                </div>
              ))}
            </div>
          </section>

          <section className="ios-glass-card rounded-3xl p-5 border border-sr-line space-y-3">
            <h3 className="text-sm font-bold text-sr-ink flex items-center gap-1.5">
              <Utensils size={15} className="text-sr-accent" /> {t("Recipe Catalog Management")} ({opsData?.recipes?.length || 0})
            </h3>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {(opsData?.recipes || []).map((rec) => (
                <div key={rec.id} className="p-2.5 rounded-xl bg-sr-canvas/70 border border-sr-line/60 flex items-center justify-between gap-2">
                  <div>
                    <strong className="text-sr-ink">{rec.name}</strong>
                    <span className="ml-2 text-sr-muted">{rec.category} · {rec.calories} kcal · {rec.proteinG}g P</span>
                  </div>
                  <select
                    value={rec.reviewStatus}
                    onChange={(e) =>
                      runOpsAction(`Recipe ${rec.name}`, {
                        action: "update_recipe_override",
                        recipeId: rec.id,
                        isActive: e.target.value !== "hidden",
                        reviewStatus: e.target.value
                      })
                    }
                    className="h-8 px-2 rounded-lg bg-sr-panel border border-sr-line text-sr-ink"
                  >
                    <option value="approved">approved</option>
                    <option value="pending_review">pending_review</option>
                    <option value="hidden">hidden</option>
                  </select>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
