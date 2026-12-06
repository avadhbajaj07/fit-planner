"use client";

import { useLanguage } from "@/lib/i18n/LanguageContext";
import React, { useEffect, useState, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ShieldCheck, AlertCircle, ArrowRight } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { syncAuthCookies, USER_STORAGE_KEY, UserProfile } from "@/lib/auth/authContext";
import { hasCompletedLocalAssessment, loadAssessmentProgress, syncAssessmentToSupabase } from "@/lib/assessment/storage";

function CallbackHandler() {
  const { t } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<"processing" | "success" | "error">("processing");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const processedRef = useRef(false);

  useEffect(() => {
    if (processedRef.current) return;
    processedRef.current = true;

    async function handleAuthCallback() {
      // 1. Check for OAuth errors in search params (e.g., cancelled login or access_denied)
      const errorParam = searchParams.get("error");
      const errorDescription = searchParams.get("error_description");
      if (errorParam) {
        setStatus("error");
        const msg =
          errorParam === "access_denied"
            ? "Sign-in was cancelled."
            : errorDescription || errorParam;
        setErrorMessage(msg);
        // Automatically redirect back to login after a brief pause
        setTimeout(() => {
          router.replace(`/auth/login?error=${encodeURIComponent(msg)}`);
        }, 1500);
        return;
      }

      if (!supabase) {
        setStatus("error");
        setErrorMessage("Supabase client is not configured.");
        return;
      }

      const code = searchParams.get("code");
      const nextParam = searchParams.get("next");

      try {
        // 2. Exchange authorization code for Supabase session
        if (code) {
          const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeError) {
            // Check if session was already established (e.g. React StrictMode duplicate invoke)
            const { data: { session: existingSession } } = await supabase.auth.getSession();
            if (!existingSession) {
              setStatus("error");
              setErrorMessage(exchangeError.message || "Failed to exchange authorization code.");
              return;
            }
          }
        }

        // 3. Verify active session (handles both PKCE code exchange and implicit hash tokens)
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.user) {
          setStatus("error");
          setErrorMessage("No authenticated user session found.");
          return;
        }

        const user = session.user;
        const userEmail =
          user.email ||
          user.user_metadata?.email ||
          `athlete_${user.id.slice(0, 8)}@shaperadar.app`;

        const fallbackName =
          user.user_metadata?.full_name ||
          user.user_metadata?.name ||
          (user.email ? user.email.split("@")[0] : "Athlete") ||
          "Athlete";

        // 4. Check existing profile in Supabase to avoid overwriting member roles or status
        const { data: existingProfile } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .maybeSingle();

        if (!existingProfile) {
          // Create initial profile record if not already created by DB trigger
          try {
            await supabase.from("profiles").upsert(
              {
                id: user.id,
                email: userEmail,
                full_name: fallbackName,
                avatar_url: user.user_metadata?.avatar_url || user.user_metadata?.picture || null,
                role: "customer",
                membership_status: "free",
                created_at: new Date().toISOString()
              },
              { onConflict: "id" }
            );
          } catch (profileErr) {
            console.warn("Profile creation sync notice:", profileErr);
          }
        }

        // 5. Construct user profile & sync session cookies for middleware
        const activeProfile: UserProfile = {
          id: user.id,
          email: existingProfile?.email || userEmail,
          fullName: existingProfile?.full_name || fallbackName,
          role: existingProfile?.role || "customer",
          isDemoAccount: false,
          membershipStatus: existingProfile?.membership_status || "free",
          createdAt: existingProfile?.created_at || user.created_at
        };

        syncAuthCookies(activeProfile);
        if (typeof window !== "undefined") {
          localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(activeProfile));
        }

        // 6. Check assessment status to route returning vs new users
        let hasCompletedAssessment = false;
        try {
          const { data: assessmentRecord } = await supabase
            .from("member_assessments")
            .select("id, is_completed")
            .eq("user_id", user.id)
            .maybeSingle();

          const hasLocalAssessment = hasCompletedLocalAssessment();

          if (assessmentRecord?.is_completed) {
            hasCompletedAssessment = true;
          } else if (hasLocalAssessment) {
            // User completed quiz as a guest before logging in with Google
            const localAnswers = loadAssessmentProgress();
            await syncAssessmentToSupabase(localAnswers, user.id);
            hasCompletedAssessment = true;
          }
        } catch (e) {
          console.warn("Assessment check failed", e);
        }

        // 7. Route based on member state
        let destination = "/app/today";

        if (nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//") && !nextParam.startsWith("/auth")) {
          // If a valid safe destination was explicitly requested
          if (hasCompletedAssessment) {
            destination = nextParam;
          } else {
            // Let users returning directly to billing/checkout proceed without trap, otherwise complete onboarding first
            destination =
              nextParam === "/membership" || nextParam === "/app/billing"
                ? nextParam
                : "/assessment";
          }
        } else {
          // Default routing: returning users -> dashboard, new users -> onboarding
          destination = hasCompletedAssessment ? "/app/today" : "/assessment";
        }

        setStatus("success");
        router.replace(destination);
      } catch (err: any) {
        setStatus("error");
        setErrorMessage(err?.message || "An unexpected error occurred during authentication.");
      }
    }

    handleAuthCallback();
  }, [router, searchParams]);

  return (
    <div className="min-h-[100dvh] bg-sr-canvas text-sr-ink flex flex-col items-center justify-center p-4">
      <div className="max-w-md w-full p-8 rounded-3xl bg-sr-panel/80 border border-sr-line/40 shadow-2xl text-center">
        {status === "processing" && (
          <div className="space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-sr-accent/10 border border-sr-accent/30 flex items-center justify-center text-sr-accent mx-auto animate-pulse">
              <div className="w-6 h-6 border-2 border-sr-accent/30 border-t-[#ff858a] rounded-full animate-spin" />
            </div>
            <h1 className="text-xl font-bold text-sr-ink">{t("Securing Your Session")}</h1>
            <p className="text-xs text-sr-muted leading-relaxed">
              {t("Verifying your credentials and preparing your ShapeRadar dashboard...")}
            </p>
          </div>
        )}

        {status === "success" && (
          <div className="space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-sr-accent/20 border border-sr-accent/50 flex items-center justify-center text-sr-accent mx-auto">
              <ShieldCheck size={28} />
            </div>
            <h1 className="text-xl font-bold text-sr-ink">{t("Authenticated Successfully")}</h1>
            <p className="text-xs text-sr-muted">
              {t("Redirecting you to your training program...")}
            </p>
          </div>
        )}

        {status === "error" && (
          <div className="space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-[#FF5C5C]/15 border border-[#FF5C5C]/40 flex items-center justify-center text-[#FF5C5C] mx-auto">
              <AlertCircle size={28} />
            </div>
            <h1 className="text-xl font-bold text-sr-ink">{t("Authentication Failed")}</h1>
            <p className="text-xs text-[#FF5C5C] leading-relaxed">
              {t(errorMessage ?? "Unable to complete sign-in.")}
            </p>
            <div className="pt-2">
              <Link
                href="/auth/login"
                className="w-full h-11 rounded-xl bg-sr-brand text-white font-bold text-xs flex items-center justify-center gap-2 hover:bg-sr-brand-hover transition-all"
              >
                <span>{t("Return to Login")}</span>
                <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[100dvh] bg-sr-canvas text-sr-ink flex items-center justify-center p-4">
          <div className="w-8 h-8 border-2 border-sr-accent/30 border-t-[#ff858a] rounded-full animate-spin" />
        </div>
      }
    >
      <CallbackHandler />
    </Suspense>
  );
}
