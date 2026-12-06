"use client";

import { useLanguage } from "@/lib/i18n/LanguageContext";
import { LanguageButton } from "@/components/navigation/LanguageButton";
import { BrandMark } from "@/components/brand/BrandMark";
import React, { useState } from "react";
import Link from "next/link";
import { KeyRound, Mail, ArrowRight, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { useAuth } from "@/lib/auth/authContext";
import { supabase } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const { t } = useLanguage();
  const { isSupabaseConfigured } = useAuth();
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      if (supabase && isSupabaseConfigured) {
        const redirectUrl =
          typeof window !== "undefined"
            ? `${window.location.origin}/auth/reset-password`
            : undefined;

        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: redirectUrl
        });

        if (error) {
          setErrorMessage(error.message);
          setIsSubmitting(false);
          return;
        }
      }

      else {
        setErrorMessage("Password recovery is unavailable in demo mode.");
        return;
      }

      setSubmitted(true);
    } catch (err: any) {
      setErrorMessage(err?.message || "Failed to initiate password reset.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-sr-canvas text-sr-ink flex flex-col justify-between p-4 md:p-6">
      <header className="pt-safe flex items-center justify-between max-w-md mx-auto w-full">
        <Link href="/auth/login" className="text-xs text-sr-accent font-medium active:opacity-70">
          {t("← Back to Login")}
        </Link>
        <div className="flex items-center gap-2">
          <LanguageButton compact />
          <BrandMark />
        </div>
      </header>

      <main className="max-w-md w-full mx-auto my-auto py-6">
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-sr-panel border border-sr-accent/30 flex items-center justify-center text-sr-accent mx-auto mb-3">
            <KeyRound size={24} />
          </div>
          <h1 className="text-2xl font-bold text-sr-ink">{t("Reset Password")}</h1>
          <p className="text-xs text-sr-muted mt-1.5">
            {t("Enter your email to receive a secure recovery link.")}
          </p>
        </div>

        {errorMessage && (
          <div className="mb-4 p-3 rounded-xl bg-[#FF5C5C]/15 border border-[#FF5C5C]/40 text-xs text-[#FF5C5C] flex items-center gap-2">
            <AlertCircle size={15} />
            <span>{t(errorMessage)}</span>
          </div>
        )}

        {submitted ? (
          <div className="ios-glass-card rounded-3xl p-6 border border-sr-line text-center">
            <div className="w-10 h-10 rounded-full bg-[#28DA8B]/20 text-[#28DA8B] flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 size={20} />
            </div>
            <h3 className="text-base font-bold text-sr-ink">{t("Recovery Link Sent")}</h3>
            <p className="text-xs text-sr-muted mt-1.5 leading-relaxed">
              {t("If an account matches") + " "} <span className="text-sr-ink font-medium">{email}</span>{t(", password reset instructions have been dispatched.") + " "}
            </p>
            <Link
              href="/auth/login"
              className="mt-5 inline-block px-5 py-2.5 rounded-xl bg-sr-brand text-white text-xs font-bold"
            >
              {t("Return to Login")}
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="ios-inset-group">
              <div className="ios-inset-row">
                <div className="flex items-center gap-3 w-full">
                  <Mail size={18} className="text-sr-muted" />
                  <input
                    type="email"
                    placeholder={t("Enter your registered email")}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    disabled={isSubmitting}
                    className="w-full bg-transparent text-sm text-sr-ink placeholder:text-sr-muted/50 outline-none"
                    style={{ fontSize: "16px" }}
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-[50px] rounded-[14px] bg-sr-brand text-white font-bold text-sm flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(255,48,56,0.3)] active:scale-[0.98] transition-all hover:bg-sr-brand-hover disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={17} className="animate-spin" />
                  <span>{t("Sending Link...")}</span>
                </>
              ) : (
                <>
                  <span>{t("Send Recovery Link")}</span>
                  <ArrowRight size={17} />
                </>
              )}
            </button>
          </form>
        )}
      </main>

      <footer className="text-center text-[11px] text-sr-muted/60 pb-safe">
        {t("Shape Radar · Secure Encrypted Access")}
      </footer>
    </div>
  );
}
