"use client";

import { useLanguage } from "@/lib/i18n/LanguageContext";
import React, { useState, useEffect, useCallback } from "react";
import {
  ShieldAlert,
  CheckCircle2,
  Sliders,
  Gift,
  Clock,
  Users,
  Activity,
  Lock
} from "lucide-react";
import { IosNavBar } from "@/components/layout/IosNavBar";
import { useAuth } from "@/lib/auth/authContext";
import { supabase } from "@/lib/supabase/client";

export default function CoachAdminPage() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [targetExpireUid, setTargetExpireUid] = useState("");

  const fetchCoachData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const headers: Record<string, string> = {};
      if (supabase) {
        const { data: sessionData } = await supabase.auth.getSession();
        if (sessionData?.session?.access_token) {
          headers["Authorization"] = `Bearer ${sessionData.session.access_token}`;
        }
      }
      const res = await fetch("/api/admin/coach", { headers });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Forbidden: coach or administrator role required.");
      } else {
        setData(json);
        setError(null);
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchCoachData();
  }, [fetchCoachData]);

  const callCoachAction = async (payload: any) => {
    setFeedback(null);
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (supabase) {
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData?.session?.access_token) {
        headers["Authorization"] = `Bearer ${sessionData.session.access_token}`;
      }
    }
    const res = await fetch("/api/admin/coach", {
      method: "POST",
      headers,
      body: JSON.stringify(payload)
    });
    const json = await res.json();
    if (!res.ok) {
      setFeedback(json.error || "Action failed.");
    } else {
      setFeedback("Updated cleanly and recorded in audit events.");
      await fetchCoachData();
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 text-xs text-sr-muted">
        {t("Verifying coach & administrator privileges...")}
      </div>
    );
  }

  if (error || !user || (user.role !== "admin" && user.role !== "coach")) {
    return (
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-md w-full p-6 rounded-3xl bg-sr-panel border border-[#FF5C5C]/40 text-center space-y-3">
          <Lock size={30} className="text-[#FF5C5C] mx-auto" />
          <h2 className="text-lg font-bold text-sr-ink">{t("Authorized Coach/Admin Access Only")}</h2>
          <p className="text-xs text-sr-muted">{error || t("Ordinary member accounts cannot access administrative controls.")}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 max-w-5xl w-full mx-auto p-4 md:p-6 space-y-6 pb-32 sm:pb-16">
      <IosNavBar
        title={t("Coach & Admin Controls")}
        subtitle={t("Plan review queue, safety resolution, staging test entitlements, and referral metrics")}
      />

      {user.role === "admin" && (
        <div className="p-4 rounded-2xl bg-sr-panel border border-sr-accent/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div>
            <div className="font-bold text-sr-ink">{t("Eupago Payment & Revenue Operations")}</div>
            <div className="text-sr-muted">{t("View total revenue, MRR, active/expired memberships, reconcile pending Eupago references, and check channel diagnostics.")}</div>
          </div>
          <a
            href="/app/admin/payments"
            className="px-4 py-2 rounded-xl bg-sr-brand text-white font-bold shrink-0 text-center"
          >
            {t("Open Payment Ops →")}
          </a>
        </div>
      )}

      {feedback && (
        <div className="p-3 rounded-2xl bg-sr-accent/15 border border-sr-accent/40 text-xs text-sr-accent">
          {feedback}
        </div>
      )}

      {/* Aggregate Metrics */}
      {data?.metrics && (
        <div className="grid grid-cols-3 gap-3 text-xs">
          <div className="ios-glass-card rounded-2xl p-4 border border-sr-line">
            <div className="text-sr-muted flex items-center gap-1"><Users size={13} /> {" " + t("Registered Members")}</div>
            <div className="text-2xl font-bold text-sr-ink mt-1">{data.metrics.totalMembers}</div>
          </div>
          <div className="ios-glass-card rounded-2xl p-4 border border-sr-line">
            <div className="text-sr-muted flex items-center gap-1"><Gift size={13} /> {" " + t("Referral Invites")}</div>
            <div className="text-2xl font-bold text-sr-accent mt-1">{data.metrics.totalInvitations}</div>
          </div>
          <div className="ios-glass-card rounded-2xl p-4 border border-sr-line">
            <div className="text-sr-muted flex items-center gap-1"><CheckCircle2 size={13} /> {" " + t("Qualified Referrals")}</div>
            <div className="text-2xl font-bold text-[#28DA8B] mt-1">{data.metrics.qualifiedReferrals}</div>
          </div>
        </div>
      )}

      {/* Plan Review & Safety Flag Resolution Queue */}
      <div className="ios-glass-card rounded-3xl p-5 border border-sr-line space-y-3">
        <div className="text-[11px] font-mono uppercase text-[#FFB020] flex items-center gap-1.5">
          <ShieldAlert size={14} /> {" " + t("Safety & Plan Review Queue (")}{data?.reviews?.length || 0})
        </div>
        {data?.reviews?.length > 0 ? (
          <div className="space-y-2.5">
            {data.reviews.map((rv: any) => (
              <div key={rv.id} className="p-3.5 rounded-2xl bg-sr-canvas border border-sr-line flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-bold text-sr-ink">{rv.trigger_reason}</div>
                  <div className="text-[11px] text-sr-muted mt-0.5 font-mono">
                    {t("Status:") + " "} {rv.status} {" " + t("· Flags:") + " "} {(rv.safety_flags || []).join(", ") || t("None")}
                  </div>
                </div>
                {rv.status === "pending" && (
                  <button
                    type="button"
                    onClick={() =>
                      callCoachAction({
                        action: "approve_review",
                        reviewId: rv.id,
                        userId: rv.user_id,
                        planId: rv.plan_id,
                        coachNotes: "Cleared after safety & modification review."
                      })
                    }
                    className="px-4 py-2 rounded-xl bg-[#28DA8B] text-sr-canvas font-bold shrink-0"
                  >
                    {t("Approve & Unblock")}
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-sr-muted">{t("No pending safety flags or plan modification reviews.")}</p>
        )}
      </div>

      {/* Staging Expiry Simulation Utility */}
      <div className="ios-glass-card rounded-3xl p-5 border border-sr-line space-y-3">
        <div className="text-[11px] font-mono uppercase text-sr-accent flex items-center gap-1.5">
          <Clock size={14} /> {" " + t("Staging Subscription Expiry Simulator")}
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={targetExpireUid}
            onChange={(e) => setTargetExpireUid(e.target.value)}
            placeholder={t("Target sandbox user UUID...")}
            className="flex-1 h-10 px-3 rounded-xl bg-sr-canvas border border-sr-line text-xs text-sr-ink"
          />
          <button
            type="button"
            onClick={() => callCoachAction({ action: "simulate_subscription_expiry", targetUserId: targetExpireUid })}
            className="h-10 px-4 rounded-xl bg-[#FFB020] text-sr-canvas text-xs font-bold shrink-0"
          >
            {t("Simulate Expiry (Staging Only)")}
          </button>
        </div>
      </div>

      {/* Referral Reward Rules */}
      <div className="ios-glass-card rounded-3xl p-5 border border-sr-line space-y-3">
        <div className="text-[11px] font-mono uppercase text-sr-accent flex items-center gap-1.5">
          <Sliders size={14} /> {" " + t("Configured Referral Reward Rules")}
        </div>
        {data?.rewardRules?.map((rule: any) => (
          <div key={rule.id} className="p-3 rounded-2xl bg-sr-canvas border border-sr-line flex items-center justify-between text-xs">
            <div>
              <div className="font-bold text-sr-ink">{t(rule.title)}</div>
              <div className="text-[11px] text-sr-muted font-mono">
                {rule.reward_type} · {rule.reward_value} · {rule.is_test_mode ? t("TEST MODE") : t("LIVE")}
              </div>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-[#28DA8B]/15 text-[#28DA8B] text-[10px] font-mono">
              {rule.is_active ? t("ACTIVE") : t("DISABLED")}
            </span>
          </div>
        ))}
      </div>

      {/* Audit Events Log */}
      <div className="ios-glass-card rounded-3xl p-5 border border-sr-line space-y-3">
        <div className="text-[11px] font-mono uppercase text-sr-muted flex items-center gap-1.5">
          <Activity size={14} /> {" " + t("Recent System Audit Events")}
        </div>
        <div className="space-y-1.5 max-h-64 overflow-y-auto text-[11px] font-mono">
          {data?.auditEvents?.map((ev: any) => (
            <div key={ev.id} className="p-2 rounded-xl bg-sr-canvas flex items-center justify-between gap-2">
              <span className="text-sr-accent">{ev.event_type}</span>
              <span className="text-sr-muted">{new Date(ev.created_at).toLocaleString("en-GB")}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
