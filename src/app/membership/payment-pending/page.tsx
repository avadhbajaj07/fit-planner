"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BrandMark } from "@/components/brand/BrandMark";
import { supabase } from "@/lib/supabase/client";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { Check, Copy, RefreshCw } from "lucide-react";

type Purchase = {
  id: string;
  plan_id: string;
  amount: number;
  original_amount?: number | null;
  discount_amount?: number | null;
  coupon_code?: string | null;
  currency: string;
  payment_method: string;
  billing_mode?: string;
  status: string;
  provider_reference: string | null;
  entity: string | null;
  expires_at: string | null;
  failure_reason?: string | null;
};

export default function PaymentPendingPage() {
  const { t, currentLanguage } = useLanguage();
  const router = useRouter();
  const [purchase, setPurchase] = useState<Purchase | null>(null);
  const [purchaseId, setPurchaseId] = useState<string>("");
  const [message, setMessage] = useState("Checking payment…");
  const [checkingNow, setCheckingNow] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [now, setNow] = useState(0);

  const loadPurchase = useCallback(async (id: string, reconcileWithProvider = false) => {
    setNow(Date.now());
    const token = (await supabase?.auth.getSession())?.data.session?.access_token;
    if (!token) {
      setMessage("Sign in to check this payment.");
      return;
    }

    if (reconcileWithProvider) {
      setCheckingNow(true);
      try {
        const res = await fetch("/api/billing/eupago/reconcile", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ purchaseId: id }),
          cache: "no-store"
        });
        if (res.ok) {
          const json = await res.json();
          if (json.purchase) setPurchase(json.purchase);
          setMessage(json.message || "");
          if (json.outcome === "activated" || json.outcome === "already_paid") {
            router.replace(`/membership/success?purchase=${encodeURIComponent(id)}`);
          } else if (json.outcome === "failed") {
            router.replace(`/membership/failed?purchase=${encodeURIComponent(id)}`);
          } else if (json.outcome === "cancelled") {
            router.replace(`/membership/cancelled?purchase=${encodeURIComponent(id)}`);
          }
          return;
        }
      } finally {
        setCheckingNow(false);
      }
    }

    const response = await fetch(`/api/billing/eupago/purchase?id=${encodeURIComponent(id)}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store"
    });
    if (response.ok) {
      const data: Purchase = await response.json();
      setPurchase(data);
      setMessage("");
      if (data.status === "paid") {
        router.replace(`/membership/success?purchase=${encodeURIComponent(id)}`);
      } else if (data.status === "failed") {
        router.replace(`/membership/failed?purchase=${encodeURIComponent(id)}`);
      } else if (data.status === "cancelled") {
        router.replace(`/membership/cancelled?purchase=${encodeURIComponent(id)}`);
      }
    } else {
      setMessage("Could not check the payment. Try again.");
    }
  }, [router]);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("purchase");
    if (!id) {
      setMessage("Purchase ID is missing.");
      return;
    }
    setPurchaseId(id);
    loadPurchase(id, true);
    const timer = window.setInterval(() => {
      loadPurchase(id, true);
    }, 8000);
    return () => {
      window.clearInterval(timer);
    };
  }, [loadPurchase]);

  const handleCopy = (label: string, val: string) => {
    navigator.clipboard.writeText(val);
    setCopiedField(label);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const paid = purchase?.status === "paid";
  const expired =
    !paid &&
    (purchase?.status === "expired" ||
      (purchase?.expires_at ? new Date(purchase.expires_at).getTime() <= now : false));

  return (
    <main lang={currentLanguage.code} className="flex min-h-screen items-center justify-center bg-sr-canvas px-4 py-10 text-sr-ink">
      <section className="w-full max-w-lg space-y-5 rounded-3xl border border-sr-line bg-sr-panel p-6 sm:p-9">
        <Link href="/" className="inline-flex items-center gap-2 font-bold">
          <BrandMark size={32} /> Shape Radar
        </Link>
        <h1 className="text-3xl font-black">
          {paid ? t("Payment confirmed") : expired ? t("Payment request expired") : t("Payment pending")}
        </h1>
        <p className="text-sm text-sr-muted">
          {paid
            ? t("Your plan access is active.")
            : expired
            ? t("Start a new payment. If you already paid, click Verify below so Eupago confirms it.")
            : t("Access will activate automatically only after Eupago verifies your payment.")}
        </p>

        {message && <p role="status" className="text-xs text-sr-accent">{t(message)}</p>}

        {purchase && !paid && (
          <div className="space-y-3 rounded-2xl border border-sr-line bg-sr-canvas p-4 text-sm">
            <div className="flex justify-between">
              <span className="text-sr-muted">{t("Amount:")}</span>
              <strong>
                €{Number(purchase.amount).toFixed(2)} {purchase.currency}
                {purchase.coupon_code && purchase.original_amount ? (
                  <span className="ml-2 text-xs text-sr-muted line-through">€{Number(purchase.original_amount).toFixed(2)}</span>
                ) : null}
              </strong>
            </div>
            {purchase.coupon_code && (
              <div className="flex justify-between text-xs text-[#28DA8B]">
                <span>{t("Applied Code:")}</span>
                <span>{purchase.coupon_code} (-€{Number(purchase.discount_amount || 0).toFixed(2)})</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-sr-muted">{t("Method:")}</span>
              <strong>
                {purchase.payment_method === "mbway"
                  ? "MB WAY"
                  : purchase.payment_method === "multibanco"
                  ? "Multibanco"
                  : t("Credit Card")}
              </strong>
            </div>
            {purchase.payment_method === "mbway" && (
              <p className="text-xs text-sr-muted">{t("Confirm the request in your MB WAY app. It expires in about 5 minutes.")}</p>
            )}
            {purchase.entity && (
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-sr-line/60">
                <span><strong>{t("Entity:")}</strong> {purchase.entity}</span>
                <button
                  type="button"
                  onClick={() => handleCopy("entity", purchase.entity!)}
                  className="inline-flex items-center gap-1 rounded-lg border border-sr-line px-2 py-1 text-xs text-sr-accent"
                >
                  {copiedField === "entity" ? <Check size={12} /> : <Copy size={12} />}
                  {copiedField === "entity" ? t("Copied") : t("Copy")}
                </button>
              </div>
            )}
            {purchase.provider_reference && (
              <div className="flex items-center justify-between gap-2">
                <span><strong>{t("Reference:")}</strong> {purchase.provider_reference}</span>
                <button
                  type="button"
                  onClick={() => handleCopy("ref", purchase.provider_reference!)}
                  className="inline-flex items-center gap-1 rounded-lg border border-sr-line px-2 py-1 text-xs text-sr-accent"
                >
                  {copiedField === "ref" ? <Check size={12} /> : <Copy size={12} />}
                  {copiedField === "ref" ? t("Copied") : t("Copy")}
                </button>
              </div>
            )}
            {purchase.expires_at && (
              <p className="text-xs text-sr-muted">
                <strong>{t("Deadline:")}</strong> {new Date(purchase.expires_at).toLocaleString(currentLanguage.code)}
              </p>
            )}
          </div>
        )}

        <div className="space-y-2.5">
          {purchaseId && !paid && (
            <button
              type="button"
              disabled={checkingNow}
              onClick={() => loadPurchase(purchaseId, true)}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-sr-accent/50 bg-sr-accent/15 px-4 text-sm font-bold text-sr-accent hover:bg-sr-accent/25 disabled:opacity-50"
            >
              <RefreshCw size={15} className={checkingNow ? "animate-spin" : ""} />
              {checkingNow ? t("Checking with Eupago…") : t("Verify Payment Status Now")}
            </button>
          )}
          <Link
            href={paid ? "/membership/success" : "/membership"}
            className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-sr-brand px-4 font-bold text-white"
          >
            {paid ? t("Open my plan") : t("Back to plans")}
          </Link>
        </div>

        <p className="text-xs text-sr-muted">
          {purchase?.billing_mode === "recurring"
            ? t("Recurring subscription activates only once Eupago confirms card authorization.")
            : t("This is a one-time purchase. It does not renew automatically.")}
        </p>
      </section>
    </main>
  );
}
