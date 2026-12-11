"use client";

import { Suspense, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { BrandMark } from "@/components/brand/BrandMark";
import { useLanguage } from "@/lib/i18n/LanguageContext";

function ResetPasswordInner() {
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || saving) return;
    setError("");
    setSaving(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password })
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Unable to update your password.");
      }
      setPassword("");
      setSaved(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update your password.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="grid min-h-[100dvh] place-items-center bg-sr-canvas p-5 text-sr-ink">
      <section className="w-full max-w-md space-y-5 rounded-3xl border border-sr-line bg-sr-panel p-6">
        <BrandMark />
        <h1 className="text-2xl font-bold">{t("Reset Password")}</h1>
        {saved ? (
          <Link className="font-semibold text-sr-accent" href="/app/today">
            {t("Continue to Shape Radar")}
          </Link>
        ) : token ? (
          <form onSubmit={submit} className="space-y-4">
            <label className="block">
              {t("New password")}
              <input
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="mt-2 w-full rounded-xl border border-sr-line bg-sr-canvas p-3"
              />
            </label>
            {error && (
              <p role="alert" className="text-sr-accent">
                {t(error)}
              </p>
            )}
            <button
              disabled={saving}
              className="w-full rounded-xl bg-sr-brand p-3 font-bold text-white disabled:opacity-50"
            >
              {t(saving ? "Saving…" : "Save new password")}
            </button>
          </form>
        ) : (
          <p className="text-xs text-sr-muted">
            {t("Reset link token is missing or expired.")}
          </p>
        )}
        {!saved && (
          <Link className="inline-block text-sr-accent" href="/auth/forgot-password">
            {t("Request a new recovery link")}
          </Link>
        )}
      </section>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-[100dvh] bg-sr-canvas" />}>
      <ResetPasswordInner />
    </Suspense>
  );
}
