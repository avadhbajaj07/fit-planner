"use client";

import Link from "next/link";
import { ArrowLeft, CreditCard, RotateCcw } from "lucide-react";
import { BrandMark } from "@/components/brand/BrandMark";
import { useLanguage } from "@/lib/i18n/LanguageContext";

export default function PaymentCancelledPage() {
  const { t, currentLanguage } = useLanguage();

  return (
    <main lang={currentLanguage.code} className="flex min-h-screen items-center justify-center bg-sr-canvas px-4 py-10 text-sr-ink">
      <section className="w-full max-w-lg space-y-5 rounded-3xl border border-sr-line bg-sr-panel p-6 sm:p-9">
        <Link href="/" className="inline-flex items-center gap-2 font-bold">
          <BrandMark size={32} /> Shape Radar
        </Link>
        <div className="flex items-center gap-3">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-[#FFB020]/15 text-[#FFB020]">
            <CreditCard size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-black">{t("Checkout Cancelled")}</h1>
            <p className="text-xs text-sr-muted">{t("You exited the payment page before completion.")}</p>
          </div>
        </div>

        <p className="text-sm text-sr-muted">
          {t("No membership charge was completed. Your existing workout logs and profile preferences remain safely stored.")}
        </p>

        <div className="grid gap-2.5 sm:grid-cols-2">
          <Link
            href="/membership"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-sr-brand px-4 text-sm font-bold text-white hover:bg-sr-brand-hover"
          >
            <RotateCcw size={15} />
            {t("Return to Plans")}
          </Link>
          <Link
            href="/app/today"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-sr-line px-4 text-sm font-semibold text-sr-ink"
          >
            <ArrowLeft size={15} />
            {t("Back to Dashboard")}
          </Link>
        </div>
      </section>
    </main>
  );
}
