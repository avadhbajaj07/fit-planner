"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, RefreshCw } from "lucide-react";
import { BrandMark } from "@/components/brand/BrandMark";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { supabase } from "@/lib/supabase/client";

export default function PaymentFailedPage() {
  const { t, currentLanguage } = useLanguage();
  const [purchase, setPurchase] = useState<{
    amount?: number;
    currency?: string;
    payment_method?: string;
    provider_reference?: string | null;
    failure_reason?: string | null;
  } | null>(null);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("purchase");
    if (!id) return;
    supabase?.auth.getSession().then(({ data }) => {
      const token = data.session?.access_token;
      if (!token) return;
      fetch(`/api/billing/eupago/purchase?id=${encodeURIComponent(id)}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store"
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((p) => p && setPurchase(p))
        .catch(() => undefined);
    });
  }, []);

  return (
    <main lang={currentLanguage.code} className="flex min-h-screen items-center justify-center bg-sr-canvas px-4 py-10 text-sr-ink">
      <section className="w-full max-w-lg space-y-5 rounded-3xl border border-[#FF5C5C]/40 bg-sr-panel p-6 sm:p-9">
        <Link href="/" className="inline-flex items-center gap-2 font-bold">
          <BrandMark size={32} /> Shape Radar
        </Link>
        <div className="flex items-center gap-3">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-[#FF5C5C]/15 text-[#FF5C5C]">
            <AlertTriangle size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-black">{t("Payment Failed")}</h1>
            <p className="text-xs text-sr-muted">{t("No charge was finalized for this attempt.")}</p>
          </div>
        </div>

        <p className="text-sm text-sr-muted">
          {purchase?.failure_reason || t("Your payment could not be authorized (declined card, 3DS cancellation, or expired mobile prompt).")}
        </p>

        {purchase?.provider_reference && (
          <div className="rounded-2xl border border-sr-line bg-sr-canvas p-4 text-xs space-y-1">
            <p><strong>{t("Reference:")}</strong> {purchase.provider_reference}</p>
            {purchase.amount && (
              <p><strong>{t("Amount:")}</strong> €{Number(purchase.amount).toFixed(2)} {purchase.currency || "EUR"}</p>
            )}
          </div>
        )}

        <div className="grid gap-2.5 sm:grid-cols-2">
          <Link
            href="/membership"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-sr-brand px-4 text-sm font-bold text-white hover:bg-sr-brand-hover"
          >
            <RefreshCw size={15} />
            {t("Try Another Method")}
          </Link>
          <Link
            href="/app/billing"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-sr-line px-4 text-sm font-semibold text-sr-ink"
          >
            <ArrowLeft size={15} />
            {t("Billing Dashboard")}
          </Link>
        </div>
      </section>
    </main>
  );
}
