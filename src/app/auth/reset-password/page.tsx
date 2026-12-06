"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { BrandMark } from "@/components/brand/BrandMark";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { isPasswordRecoveryActive, supabase } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const { t } = useLanguage();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!supabase) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setReady(true);
      if (event === "SIGNED_OUT") setReady(false);
    });
    setReady(isPasswordRecoveryActive());
    return () => subscription.unsubscribe();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !ready || saving) return;
    setError("");
    setSaving(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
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
          <Link className="font-semibold text-sr-accent" href="/app/today">{t("Continue to Shape Radar")}</Link>
        ) : ready && (
          <form onSubmit={submit} className="space-y-4">
            <label className="block">
              {t("New password")}
              <input type="password" autoComplete="new-password" required minLength={8}
                value={password} onChange={(event) => setPassword(event.target.value)}
                className="mt-2 w-full rounded-xl border border-sr-line bg-sr-canvas p-3" />
            </label>
            {error && <p role="alert" className="text-sr-accent">{t(error)}</p>}
            <button disabled={saving} className="w-full rounded-xl bg-sr-brand p-3 font-bold text-white disabled:opacity-50">
              {t(saving ? "Saving…" : "Save new password")}
            </button>
          </form>
        )}
        {!saved && <Link className="inline-block text-sr-accent" href="/auth/forgot-password">{t("Request a new recovery link")}</Link>}
      </section>
    </main>
  );
}
