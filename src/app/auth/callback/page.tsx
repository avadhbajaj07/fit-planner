"use client";

import { useLanguage } from "@/lib/i18n/LanguageContext";
import React, { useEffect, useState, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ShieldCheck, AlertCircle, ArrowRight } from "lucide-react";
import { dbClient } from "@/lib/db/browserClient";
import { syncAuthCookies, USER_STORAGE_KEY, UserProfile } from "@/lib/auth/authContext";
import { hasCompletedLocalAssessment, loadAssessmentProgress, syncAssessmentToDb } from "@/lib/assessment/storage";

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
      const errorParam = searchParams.get("error");
      const errorDescription = searchParams.get("error_description");
      if (errorParam) {
        setStatus("error");
        const msg =
          errorParam === "access_denied"
            ? "Sign-in was cancelled."
            : errorDescription || errorParam;
        setErrorMessage(msg);
        setTimeout(() => {
          router.replace(`/auth/login?error=${encodeURIComponent(msg)}`);
        }, 1200);
        return;
      }

      const nextParam = searchParams.get("next");

      try {
        const res = await fetch("/api/auth/session", { cache: "no-store" });
        const json = await res.json().catch(() => ({ user: null }));
        const user = json.user as UserProfile | null;
        if (!user) {
          setStatus("error");
          setErrorMessage("No authenticated user session found.");
          return;
        }

        syncAuthCookies(user);
        if (typeof window !== "undefined") {
          localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
        }

        let hasCompletedAssessment = false;
        try {
          const { data: assessmentRecord } = await dbClient
            .from("member_assessments")
            .select("id, is_completed")
            .eq("user_id", user.id)
            .maybeSingle();

          const hasLocalAssessment = hasCompletedLocalAssessment();
          if (assessmentRecord?.is_completed) {
            hasCompletedAssessment = true;
          } else if (hasLocalAssessment) {
            await syncAssessmentToDb(loadAssessmentProgress(), user.id);
            hasCompletedAssessment = true;
          }
        } catch (e) {
          console.warn("Assessment check failed", e);
        }

        let destination = "/app/today";
        if (nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//") && !nextParam.startsWith("/auth")) {
          if (hasCompletedAssessment) {
            destination = nextParam;
          } else {
            destination =
              nextParam === "/membership" || nextParam === "/app/billing"
                ? nextParam
                : "/assessment";
          }
        } else {
          destination = hasCompletedAssessment ? "/app/today" : "/assessment";
        }

        setStatus("success");
        router.replace(destination);
      } catch (err: unknown) {
        setStatus("error");
        setErrorMessage(err instanceof Error ? err.message : "An unexpected error occurred during authentication.");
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
