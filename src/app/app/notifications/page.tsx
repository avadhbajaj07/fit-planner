"use client";

import { useLanguage } from "@/lib/i18n/LanguageContext";
import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Bell, CheckCheck, Sliders } from "lucide-react";
import { IosNavBar } from "@/components/layout/IosNavBar";
import { useAuth } from "@/lib/auth/authContext";
import { dbClient as supabase } from "@/lib/db/browserClient";

export default function NotificationsPage() {
  const { t } = useLanguage();
  const { user, updateProfileFields } = useAuth();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [prefs, setPrefs] = useState({
    email_workout: true,
    email_expiry: true,
    email_referral: true,
    in_app: true
  });
  const [savedNotice, setSavedNotice] = useState(false);

  const loadNotifs = useCallback(async () => {
    if (!user) return;
    if (user.notificationPreferences) {
      setPrefs({
        email_workout: user.notificationPreferences.email_workout ?? true,
        email_expiry: user.notificationPreferences.email_expiry ?? true,
        email_referral: user.notificationPreferences.email_referral ?? true,
        in_app: user.notificationPreferences.in_app ?? true
      });
    }
    if (supabase && !user.isDemoAccount) {
      const { data } = await supabase
        .from("member_notifications")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(50);
      if (data) setNotifications(data);
    }
  }, [user]);

  useEffect(() => {
    loadNotifs();
  }, [loadNotifs]);

  const handleMarkAllRead = async () => {
    if (supabase && user && !user.isDemoAccount) {
      await supabase
        .from("member_notifications")
        .update({ is_read: true })
        .eq("user_id", user.id)
        .eq("is_read", false);
    }
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  const togglePref = async (key: keyof typeof prefs) => {
    const updated = { ...prefs, [key]: !prefs[key] };
    setPrefs(updated);
    await updateProfileFields({ notificationPreferences: updated });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <div className="flex-1 max-w-4xl w-full mx-auto p-4 md:p-6 space-y-6 pb-32 sm:pb-16">
      <IosNavBar
        title={t("Notifications")}
        subtitle={t("Actionable workout progression, subscription, and referral alerts")}
        action={
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-sr-panel border border-sr-line text-xs font-semibold text-sr-accent"
          >
            <CheckCheck size={14} />
            <span>{t("Mark All Read")}</span>
          </button>
        }
      />

      {/* Notification Feed */}
      <div className="ios-glass-card rounded-3xl p-5 border border-sr-line space-y-3">
        <div className="text-[11px] font-mono uppercase text-sr-accent flex items-center gap-1.5">
          <Bell size={13} /> {" " + t("Event Alerts (")}{notifications.length})
        </div>
        {notifications.length > 0 ? (
          <div className="space-y-2.5">
            {notifications.map((n) => (
              <Link
                key={n.id}
                href={n.action_url || "/app/today"}
                className={`block p-3.5 rounded-2xl border transition-colors ${
                  n.is_read
                    ? "bg-sr-canvas/50 border-sr-line/30 opacity-75"
                    : "bg-sr-panel border-sr-accent/40"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-sr-ink">{t(n.title)}</span>
                  <span className="text-[10px] font-mono text-sr-muted">
                    {new Date(n.created_at).toLocaleDateString("en-GB", { month: "short", day: "numeric" })}
                  </span>
                </div>
                <p className="text-xs text-sr-muted mt-1">{n.body}</p>
              </Link>
            ))}
          </div>
        ) : (
          <p className="text-xs text-sr-muted py-4 text-center">
            {t("No notifications recorded yet. Real events will appear when workouts are completed, weeks unlock, or referrals qualify.")}
          </p>
        )}
      </div>

      {/* Preferences */}
      <div className="ios-glass-card rounded-3xl p-5 border border-sr-line space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-[11px] font-mono uppercase text-sr-accent flex items-center gap-1.5">
            <Sliders size={13} /> {" " + t("Notification Preferences")}
          </div>
          {savedNotice && <span className="text-[11px] text-[#28DA8B] font-mono">{t("Saved")}</span>}
        </div>

        <div className="divide-y divide-sr-line/40 text-xs">
          {[
            { key: "in_app" as const, label: "In-app progression & milestone alerts" },
            { key: "email_workout" as const, label: "Email summaries for completed workouts & weekly unlocks" },
            { key: "email_expiry" as const, label: "Membership expiry email reminders" },
            { key: "email_referral" as const, label: "Referral invitation acceptance & reward emails" }
          ].map((item) => (
            <div key={item.key} className="py-3 flex items-center justify-between gap-3">
              <span className="text-sr-ink">{t(item.label)}</span>
              <button
                type="button"
                onClick={() => togglePref(item.key)}
                className={`px-3 py-1 rounded-full font-mono text-[11px] font-bold transition-colors ${
                  prefs[item.key]
                    ? "bg-sr-brand text-white"
                    : "bg-sr-canvas text-sr-muted border border-sr-line"
                }`}
              >
                {prefs[item.key] ? t("Enabled") : t("Off")}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
