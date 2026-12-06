"use client";

import { useLanguage } from "@/lib/i18n/LanguageContext";
import React, { useState, useEffect, useCallback } from "react";
import {
  Gift,
  Copy,
  Check,
  Send,
  Users,
  Award,
  Clock,
  ShieldCheck,
  AlertCircle
} from "lucide-react";
import { IosNavBar } from "@/components/layout/IosNavBar";
import { useAuth } from "@/lib/auth/authContext";
import { supabase } from "@/lib/supabase/client";

export default function ReferralsPage() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [referralCode, setReferralCode] = useState("");
  const [referralUrl, setReferralUrl] = useState("");
  const [invitations, setInvitations] = useState<any[]>([]);
  const [rewards, setRewards] = useState<any[]>([]);
  const [rewardRules, setRewardRules] = useState<any[]>([]);
  const [friendEmail, setFriendEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const loadReferrals = useCallback(async () => {
    if (!user) return;
    if (supabase && !user.isDemoAccount) {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) return;
      const res = await fetch("/api/referrals", {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setReferralCode(data.referralCode);
        setReferralUrl(data.referralUrl);
        setInvitations(data.invitations || []);
        setRewards(data.rewards || []);
        setRewardRules(data.rewardRules || []);
      }
    } else {
      const code = user.referralCode || "SR-DEMO2026";
      setReferralCode(code);
      setReferralUrl(
        typeof window !== "undefined" ? `${window.location.origin}/auth/signup?ref=${code}` : ""
      );
    }
  }, [user]);

  useEffect(() => {
    loadReferrals();
  }, [loadReferrals]);

  const handleCopyLink = async () => {
    if (!referralUrl) return;
    await navigator.clipboard.writeText(referralUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!friendEmail.trim() || sending) return;
    setSending(true);
    setFeedback(null);

    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (supabase) {
        const { data: sessionData } = await supabase.auth.getSession();
        if (sessionData?.session?.access_token) {
          headers["Authorization"] = `Bearer ${sessionData.session.access_token}`;
        }
      }

      const res = await fetch("/api/referrals", {
        method: "POST",
        headers,
        body: JSON.stringify({ friendEmail: friendEmail.trim() })
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Failed to send invitation." });
      } else {
        setFeedback({
          type: "ok",
          text: data.mocked
            ? "Invitation recorded in staging (mail key unconfigured in local env)."
            : "Branded ShapeRadar invitation sent successfully!"
        });
        setFriendEmail("");
        await loadReferrals();
      }
    } catch (err: any) {
      setFeedback({ type: "err", text: err.message });
    } finally {
      setSending(false);
    }
  };

  const registeredCount = invitations.filter((i) =>
    ["registered", "verified", "qualified", "reward_granted"].includes(i.status)
  ).length;
  const qualifiedCount = invitations.filter((i) =>
    ["qualified", "reward_granted"].includes(i.status)
  ).length;
  const earnedCount = rewards.filter((r) => r.status === "granted" || r.status === "redeemed").length;

  return (
    <div className="flex-1 max-w-4xl w-full mx-auto p-4 md:p-6 space-y-6 pb-32 sm:pb-16">
      <IosNavBar
        title={t("Invite Friends")}
        subtitle={t("Share your ShapeRadar referral link and track verified rewards")}
      />

      {/* KPI Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="ios-glass-card rounded-2xl p-4 border border-sr-line">
          <div className="text-[11px] text-sr-muted flex items-center gap-1"><Send size={12} /> {" " + t("Sent")}</div>
          <div className="text-2xl font-bold text-sr-ink mt-1">{invitations.length}</div>
        </div>
        <div className="ios-glass-card rounded-2xl p-4 border border-sr-line">
          <div className="text-[11px] text-sr-muted flex items-center gap-1"><Users size={12} /> {" " + t("Registered")}</div>
          <div className="text-2xl font-bold text-sr-accent mt-1">{registeredCount}</div>
        </div>
        <div className="ios-glass-card rounded-2xl p-4 border border-sr-line">
          <div className="text-[11px] text-sr-muted flex items-center gap-1"><ShieldCheck size={12} /> {" " + t("Qualified")}</div>
          <div className="text-2xl font-bold text-[#28DA8B] mt-1">{qualifiedCount}</div>
        </div>
        <div className="ios-glass-card rounded-2xl p-4 border border-sr-line">
          <div className="text-[11px] text-sr-muted flex items-center gap-1"><Award size={12} /> {" " + t("Rewards")}</div>
          <div className="text-2xl font-bold text-[#FFB020] mt-1">{earnedCount}</div>
        </div>
      </div>

      {/* Personal Code & Share Link */}
      <div className="ios-glass-card rounded-3xl p-5 md:p-6 border border-sr-line space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-mono uppercase text-sr-accent flex items-center gap-1.5">
              <Gift size={13} /> {" " + t("Personal Referral Code")}
            </span>
            <div className="text-xl font-extrabold font-mono text-sr-ink mt-1">{referralCode || t("Generating...")}</div>
          </div>
          {rewardRules[0] && (
            <span className="px-3 py-1 rounded-full bg-[#FFB020]/15 border border-[#FFB020]/40 text-xs font-mono text-[#FFB020]">
              {t(rewardRules[0].title)}
            </span>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            readOnly
            value={referralUrl}
            className="flex-1 h-11 px-3 rounded-xl bg-sr-canvas border border-sr-line text-xs font-mono text-sr-muted"
          />
          <button
            type="button"
            onClick={handleCopyLink}
            className="h-11 px-5 rounded-xl bg-sr-brand text-white text-xs font-bold flex items-center justify-center gap-1.5 shrink-0"
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            <span>{copied ? t("Copied Link") : t("Copy Link")}</span>
          </button>
        </div>
      </div>

      {/* Invite By Email */}
      <form
        onSubmit={handleSendInvite}
        className="ios-glass-card rounded-3xl p-5 md:p-6 border border-sr-line space-y-3"
      >
        <div>
          <h3 className="text-base font-bold text-sr-ink">{t("Invite a Friend by Email")}</h3>
          <p className="text-xs text-sr-muted mt-0.5">
            {t("Sends a one-time branded ShapeRadar invitation containing your referral link. Zero personal health or fitness data is ever shared.")}
          </p>
        </div>

        {feedback && (
          <div
            className={`p-3 rounded-xl text-xs flex items-center gap-2 border ${
              feedback.type === "ok"
                ? "bg-[#28DA8B]/15 border-[#28DA8B]/40 text-[#28DA8B]"
                : "bg-[#FF5C5C]/15 border-[#FF5C5C]/40 text-[#FF5C5C]"
            }`}
          >
            <AlertCircle size={14} />
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="email"
            required
            value={friendEmail}
            onChange={(e) => setFriendEmail(e.target.value)}
            placeholder={t("friend@example.com")}
            className="flex-1 h-11 px-3.5 rounded-xl bg-sr-canvas border border-sr-line text-xs text-sr-ink"
          />
          <button
            type="submit"
            disabled={sending}
            className="h-11 px-6 rounded-xl bg-sr-brand text-white text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <Send size={14} />
            <span>{sending ? t("Sending...") : t("Send Invitation")}</span>
          </button>
        </div>
      </form>

      {/* Invitations History */}
      <div className="ios-glass-card rounded-3xl p-5 md:p-6 border border-sr-line space-y-3">
        <div className="text-[11px] font-mono uppercase text-sr-accent flex items-center gap-1.5">
          <Clock size={13} /> {" " + t("Invitation Tracking")}
        </div>
        {invitations.length > 0 ? (
          <div className="space-y-2">
            {invitations.map((inv) => (
              <div key={inv.id} className="p-3 rounded-2xl bg-sr-canvas/70 border border-sr-line/50 flex items-center justify-between text-xs">
                <span className="font-mono text-sr-ink">{inv.inviteeMasked}</span>
                <span className="px-2.5 py-0.5 rounded-full bg-sr-panel border border-sr-line text-[10px] font-mono text-sr-accent uppercase">
                  {inv.status.replace(/_/g, " ")}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-sr-muted">{t("No invitations sent yet. Enter a friend's email above to invite them.")}</p>
        )}
      </div>

      {/* Rewards Ledger */}
      <div className="ios-glass-card rounded-3xl p-5 md:p-6 border border-sr-line space-y-3">
        <div className="text-[11px] font-mono uppercase text-[#FFB020] flex items-center gap-1.5">
          <Award size={13} /> {" " + t("Earned & Pending Rewards")}
        </div>
        {rewards.length > 0 ? (
          <div className="space-y-2">
            {rewards.map((rw) => (
              <div key={rw.id} className="p-3 rounded-2xl bg-sr-canvas/70 border border-[#FFB020]/40 flex items-center justify-between text-xs">
                <div>
                  <div className="font-bold text-sr-ink">{rw.reward_label}</div>
                  <div className="text-[10px] text-sr-muted font-mono">
                    {rw.is_test_reward ? t("TEST REWARD (Staging)") : t("Production Reward")}
                  </div>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-[#28DA8B]/15 text-[#28DA8B] text-[10px] font-mono uppercase">
                  {rw.status}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-sr-muted">
            {t("Rewards are issued once an invited friend registers and completes email verification.")}
          </p>
        )}
      </div>
    </div>
  );
}
