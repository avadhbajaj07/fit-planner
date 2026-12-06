import { randomUUID } from "node:crypto";
import { getSupabaseAdminClient } from "./sandboxSecurity";
import {
  chargeCreditCardMitRenewal,
  fetchVerifiedEupagoTransaction,
  getEupagoConfig,
  verifyReferenceViaApiKey
} from "./eupagoClient";
import { sendTransactionalEmail } from "@/lib/email/resendClient";
import {
  getBillingLifecycleEmailHtml,
  getSubscriptionReceiptEmailHtml
} from "@/lib/email/templates";

export interface ReconcilePurchaseResult {
  outcome:
    | "activated"
    | "already_paid"
    | "pending"
    | "expired"
    | "failed"
    | "cancelled"
    | "mismatch"
    | "not_found"
    | "unavailable";
  message: string;
  purchase?: Record<string, unknown>;
}

async function dispatchPurchaseReceiptEmail(userId: string, purchase: {
  plan_id: string;
  tier_months: number;
  amount: number;
  original_amount?: number | null;
  coupon_code?: string | null;
  billing_mode: string;
  paid_at?: string;
}) {
  const db = getSupabaseAdminClient();
  if (!db) return;

  try {
    const [{ data: profile }, { data: sub }] = await Promise.all([
      db.from("profiles").select("email").eq("id", userId).maybeSingle(),
      db.from("subscriptions").select("current_period_end").eq("user_id", userId).maybeSingle()
    ]);

    if (!profile?.email) return;

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://www.shaperadar.com";
    const endIso = sub?.current_period_end || new Date(Date.now() + purchase.tier_months * 30 * 86_400_000).toISOString();
    const planTitle =
      purchase.tier_months === 12
        ? "12-Month Membership"
        : `${purchase.tier_months}-Month Membership`;
    const discountNote = purchase.coupon_code && purchase.original_amount
      ? ` (Original €${Number(purchase.original_amount).toFixed(2)} · Code ${purchase.coupon_code})`
      : "";

    const html = getSubscriptionReceiptEmailHtml({
      athleteEmail: profile.email,
      planTitle: `${planTitle}${purchase.billing_mode === "recurring" ? " · Auto-Renew" : ""}`,
      amountFormatted: `€${Number(purchase.amount).toFixed(2)} EUR${discountNote}`,
      currentPeriodEnd: new Date(endIso).toLocaleDateString("en-GB"),
      dashboardUrl: `${appUrl}/app/billing`,
      locale: "en"
    });

    await sendTransactionalEmail({
      to: profile.email,
      subject: "Shape Radar — Payment Confirmation & Membership Receipt",
      html
    });
  } catch (err) {
    console.warn("Receipt email dispatch skipped:", err instanceof Error ? err.message : "unknown");
  }
}

export async function verifyAndApplyPurchase(
  purchaseId: string,
  opts?: { trid?: string; source?: string; webhookStatus?: string }
): Promise<ReconcilePurchaseResult> {
  const db = getSupabaseAdminClient();
  if (!db) {
    return { outcome: "unavailable", message: "Billing database unavailable." };
  }

  const cfg = getEupagoConfig();
  if (!cfg.isConfigured) {
    return { outcome: "unavailable", message: "Eupago is not configured." };
  }

  const { data: purchase, error: lookupError } = await db
    .from("eupago_purchases")
    .select("*")
    .eq("id", purchaseId)
    .maybeSingle();

  if (lookupError || !purchase) {
    return { outcome: "not_found", message: "Purchase record not found." };
  }

  if (purchase.status === "paid") {
    return { outcome: "already_paid", message: "Payment already verified and applied.", purchase };
  }

  const expectedRef = String(purchase.provider_reference ?? "").trim();
  if (!expectedRef) {
    return { outcome: "pending", message: "Awaiting Eupago reference assignment.", purchase };
  }

  const explicitStatus = opts?.webhookStatus?.toUpperCase();
  if (explicitStatus === "CANCELED" || explicitStatus === "CANCELLED") {
    await db.rpc("mark_eupago_purchase_status", {
      p_purchase_id: purchaseId,
      p_status: "cancelled",
      p_reason: "Cancelled by customer or provider notification.",
      p_verified_via: opts?.source || "webhook_v2"
    });
    return { outcome: "cancelled", message: "Payment was cancelled." };
  }

  if (explicitStatus === "ERROR" || explicitStatus === "EXPIRED") {
    const nextStatus = explicitStatus === "EXPIRED" ? "expired" : "failed";
    await db.rpc("mark_eupago_purchase_status", {
      p_purchase_id: purchaseId,
      p_status: nextStatus,
      p_reason: `Eupago reported ${explicitStatus}.`,
      p_verified_via: opts?.source || "webhook_v2"
    });
    return { outcome: nextStatus, message: `Payment marked ${nextStatus}.` };
  }

  const candidateTrid = (opts?.trid || purchase.provider_transaction_id || "").trim();

  // Path 1: OAuth TRID verification when management credentials & numeric TRID exist
  if (cfg.oauthConfigured && /^\d{1,30}$/.test(candidateTrid)) {
    const verified = await fetchVerifiedEupagoTransaction(candidateTrid);
    if (verified) {
      if (
        verified.trid !== candidateTrid ||
        verified.reference !== expectedRef ||
        Math.abs(verified.amount - Number(purchase.amount)) > 0.009
      ) {
        return { outcome: "mismatch", message: "Provider transaction does not match order details.", purchase };
      }

      const { error: applyErr } = await db.rpc("apply_eupago_payment", {
        p_purchase_id: purchaseId,
        p_trid: candidateTrid,
        p_reference: expectedRef,
        p_amount: Number(purchase.amount),
        p_paid_at: verified.paidAt,
        p_verified_via: opts?.source || "oauth_trid",
        p_eupago_subscription_id: purchase.eupago_subscription_id || null,
        p_reference_subs: purchase.eupago_reference_subs || null
      });

      if (applyErr) {
        return { outcome: "unavailable", message: applyErr.message };
      }

      await dispatchPurchaseReceiptEmail(purchase.user_id, {
        plan_id: purchase.plan_id,
        tier_months: purchase.tier_months,
        amount: Number(purchase.amount),
        original_amount: purchase.original_amount ?? null,
        coupon_code: purchase.coupon_code ?? null,
        billing_mode: purchase.billing_mode || "one_time",
        paid_at: verified.paidAt
      });

      return { outcome: "activated", message: "Payment verified via OAuth and membership activated.", purchase };
    }
  }

  // Path 2: Official API key-based Reference Verification (/clientes/rest_api/multibanco/info)
  const info = await verifyReferenceViaApiKey({
    reference: expectedRef,
    entity: purchase.entity
  });

  await db
    .from("eupago_purchases")
    .update({
      last_reconciled_at: new Date().toISOString(),
      last_reconciliation_payload: info.rawSanitized,
      updated_at: new Date().toISOString()
    })
    .eq("id", purchaseId);

  if (info.referencia && String(info.referencia) !== expectedRef) {
    return { outcome: "mismatch", message: "Reference mismatch in Eupago verification.", purchase };
  }

  if (info.identificador && String(info.identificador) !== purchase.id) {
    return { outcome: "mismatch", message: "Order identifier mismatch in Eupago verification.", purchase };
  }

  if (info.entidade && purchase.entity && String(info.entidade) !== String(purchase.entity)) {
    return { outcome: "mismatch", message: "Entity mismatch in Eupago verification.", purchase };
  }

  if (info.normalizedStatus === "paid") {
    const paidAt = new Date().toISOString();
    const { error: applyErr } = await db.rpc("apply_eupago_payment", {
      p_purchase_id: purchaseId,
      p_trid: candidateTrid,
      p_reference: expectedRef,
      p_amount: Number(purchase.amount),
      p_paid_at: paidAt,
      p_verified_via: opts?.source || "multibanco_info",
      p_eupago_subscription_id: purchase.eupago_subscription_id || null,
      p_reference_subs: purchase.eupago_reference_subs || null
    });

    if (applyErr) {
      return { outcome: "unavailable", message: applyErr.message };
    }

    await dispatchPurchaseReceiptEmail(purchase.user_id, {
      plan_id: purchase.plan_id,
      tier_months: purchase.tier_months,
      amount: Number(purchase.amount),
      original_amount: purchase.original_amount ?? null,
      coupon_code: purchase.coupon_code ?? null,
      billing_mode: purchase.billing_mode || "one_time",
      paid_at: paidAt
    });

    return { outcome: "activated", message: "Payment verified via Eupago reference info and activated.", purchase };
  }

  if (info.normalizedStatus === "expired" || info.normalizedStatus === "failed" || info.normalizedStatus === "cancelled") {
    await db.rpc("mark_eupago_purchase_status", {
      p_purchase_id: purchaseId,
      p_status: info.normalizedStatus,
      p_reason: `Eupago reference status: ${info.estadoReferencia || info.normalizedStatus}`,
      p_verified_via: opts?.source || "multibanco_info"
    });
    return {
      outcome: info.normalizedStatus,
      message: `Eupago status: ${info.estadoReferencia || info.normalizedStatus}.`,
      purchase
    };
  }

  // MB WAY expires automatically after ~5 minutes if unpaid
  if (
    purchase.payment_method === "mbway" &&
    purchase.expires_at &&
    new Date(purchase.expires_at).getTime() <= Date.now()
  ) {
    await db.rpc("mark_eupago_purchase_status", {
      p_purchase_id: purchaseId,
      p_status: "expired",
      p_reason: "MB WAY 5-minute approval window expired without confirmation.",
      p_verified_via: "expiry_window"
    });
    return { outcome: "expired", message: "MB WAY approval window expired.", purchase };
  }

  return {
    outcome: "pending",
    message: `Awaiting payment confirmation (provider state: ${info.estadoReferencia || "pending"}).`,
    purchase
  };
}

export async function reconcileAllPendingPurchases(limit = 50) {
  const db = getSupabaseAdminClient();
  if (!db) throw new Error("Billing database unavailable.");

  const { data: pendingRows, error } = await db
    .from("eupago_purchases")
    .select("id")
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw new Error("Failed to load pending purchases.");

  const summary = {
    checked: 0,
    activated: 0,
    expired: 0,
    failed: 0,
    cancelled: 0,
    stillPending: 0
  };

  for (const row of pendingRows || []) {
    summary.checked++;
    try {
      const res = await verifyAndApplyPurchase(row.id, { source: "admin_reconcile" });
      if (res.outcome === "activated") summary.activated++;
      else if (res.outcome === "expired") summary.expired++;
      else if (res.outcome === "failed") summary.failed++;
      else if (res.outcome === "cancelled") summary.cancelled++;
      else summary.stillPending++;
    } catch {
      summary.stillPending++;
    }
  }

  return summary;
}

export async function processRecurringRenewalsAndExpiries() {
  const db = getSupabaseAdminClient();
  if (!db) throw new Error("Billing database unavailable.");

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://www.shaperadar.com";
  const now = new Date();
  const nowIso = now.toISOString();
  const threeDaysAheadIso = new Date(now.getTime() + 3 * 86_400_000).toISOString();

  const stats = {
    remindersSent: 0,
    renewalsAttempted: 0,
    renewalsPaid: 0,
    renewalsFailed: 0,
    membershipsExpired: 0
  };

  // 1. Send upcoming renewal/expiry reminders within 3 days
  const { data: upcoming } = await db
    .from("subscriptions")
    .select("id, user_id, plan_id, tier_months, billing_mode, cancel_at_period_end, current_period_end, last_renewal_notified_at")
    .eq("provider", "eupago")
    .eq("status", "active")
    .gt("current_period_end", nowIso)
    .lte("current_period_end", threeDaysAheadIso);

  for (const sub of upcoming || []) {
    const recentlyNotified =
      sub.last_renewal_notified_at &&
      now.getTime() - new Date(sub.last_renewal_notified_at).getTime() < 7 * 86_400_000;
    if (recentlyNotified) continue;

    const { data: profile } = await db
      .from("profiles")
      .select("email")
      .eq("id", sub.user_id)
      .maybeSingle();

    const dateStr = new Date(sub.current_period_end).toLocaleDateString("en-GB");
    const isAutoRenew = sub.billing_mode === "recurring" && !sub.cancel_at_period_end;
    const title = isAutoRenew ? "Upcoming Membership Renewal" : "Membership Expiring Soon";
    const body = isAutoRenew
      ? `Your ${sub.tier_months === 12 ? "Yearly" : "Monthly"} subscription is scheduled to renew on ${dateStr}.`
      : `Your ${sub.tier_months}-month membership period ends on ${dateStr}. Renew anytime to keep continuous access.`;

    await db.from("member_notifications").insert({
      user_id: sub.user_id,
      type: "renewal_reminder",
      title,
      body,
      action_url: "/app/billing",
      dedupe_key: `renewal_notice:${sub.id}:${dateStr}`
    });

    if (profile?.email) {
      await sendTransactionalEmail({
        to: profile.email,
        subject: `Shape Radar — ${title}`,
        html: getBillingLifecycleEmailHtml({
          athleteEmail: profile.email,
          heading: title,
          summary: body,
          planTitle: sub.tier_months === 12 ? "Yearly Membership" : `${sub.tier_months}-Month Membership`,
          effectiveDate: dateStr,
          ctaLabel: "Manage Billing",
          ctaUrl: `${appUrl}/app/billing`
        })
      }).catch(() => undefined);
    }

    await db
      .from("subscriptions")
      .update({ last_renewal_notified_at: nowIso, updated_at: nowIso })
      .eq("id", sub.id);

    stats.remindersSent++;
  }

  // 2. Process due recurring MIT renewals
  const { data: dueSubs } = await db
    .from("subscriptions")
    .select("*")
    .eq("provider", "eupago")
    .eq("status", "active")
    .eq("billing_mode", "recurring")
    .eq("cancel_at_period_end", false)
    .not("eupago_subscription_id", "is", null)
    .lte("next_billing_at", nowIso);

  for (const sub of dueSubs || []) {
    stats.renewalsAttempted++;
    const billingCycleKey = `mit:${sub.id}:${String(sub.next_billing_at).slice(0, 10)}`;

    const { data: existingRenewal } = await db
      .from("eupago_purchases")
      .select("id")
      .eq("idempotency_key", billingCycleKey)
      .maybeSingle();

    if (existingRenewal) continue;

    const { data: profile } = await db
      .from("profiles")
      .select("email")
      .eq("id", sub.user_id)
      .maybeSingle();

    const amount = Number(sub.last_payment_amount || (sub.tier_months === 12 ? 199 : 29));
    const purchaseId = randomUUID();

    await db.from("eupago_purchases").insert({
      id: purchaseId,
      user_id: sub.user_id,
      plan_id: sub.plan_id || (sub.tier_months === 12 ? "plan_yearly_recurring" : "plan_monthly_recurring"),
      tier_months: sub.tier_months,
      amount,
      currency: "EUR",
      payment_method: "card",
      purchase_type: "subscription_renewal",
      billing_mode: "recurring",
      eupago_subscription_id: sub.eupago_subscription_id,
      eupago_reference_subs: sub.eupago_reference_subs,
      idempotency_key: billingCycleKey,
      status: "pending",
      expires_at: new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString()
    });

    try {
      const charge = await chargeCreditCardMitRenewal({
        recurrentId: sub.eupago_subscription_id,
        identifier: purchaseId,
        amount,
        successUrl: `${appUrl}/membership/success?purchase=${purchaseId}`,
        failUrl: `${appUrl}/membership/failed?purchase=${purchaseId}`,
        backUrl: `${appUrl}/membership/cancelled?purchase=${purchaseId}`,
        customerEmail: profile?.email || ""
      });

      await db
        .from("eupago_purchases")
        .update({
          provider_reference: charge.reference || sub.eupago_reference_subs || purchaseId,
          provider_transaction_id: charge.transactionId,
          updated_at: new Date().toISOString()
        })
        .eq("id", purchaseId);

      if (charge.paid) {
        await db.rpc("apply_eupago_payment", {
          p_purchase_id: purchaseId,
          p_trid: charge.transactionId || "",
          p_reference: charge.reference || sub.eupago_reference_subs || purchaseId,
          p_amount: amount,
          p_paid_at: new Date().toISOString(),
          p_verified_via: "mit_renewal",
          p_eupago_subscription_id: sub.eupago_subscription_id,
          p_reference_subs: sub.eupago_reference_subs
        });
        stats.renewalsPaid++;
      }
    } catch (err) {
      const reason = err instanceof Error ? err.message : "Recurring charge declined.";
      await db.rpc("mark_eupago_purchase_status", {
        p_purchase_id: purchaseId,
        p_status: "failed",
        p_reason: reason,
        p_verified_via: "mit_renewal"
      });
      stats.renewalsFailed++;
    }
  }

  // 3. Expire lapsed one-time or canceled-at-period-end memberships
  const { data: expiredSubs } = await db
    .from("subscriptions")
    .select("*")
    .eq("provider", "eupago")
    .eq("status", "active")
    .lte("current_period_end", nowIso)
    .or("billing_mode.eq.one_time,cancel_at_period_end.eq.true,eupago_subscription_id.is.null");

  for (const sub of expiredSubs || []) {
    const newSubStatus = sub.cancel_at_period_end ? "canceled" : "past_due";
    await db
      .from("subscriptions")
      .update({
        status: newSubStatus,
        next_billing_at: null,
        updated_at: nowIso
      })
      .eq("id", sub.id);

    await db
      .from("profiles")
      .update({ membership_status: "expired", updated_at: nowIso })
      .eq("id", sub.user_id);

    await db.from("subscription_history").insert({
      user_id: sub.user_id,
      subscription_id: sub.id,
      provider: "eupago",
      event_type: sub.cancel_at_period_end ? "canceled" : "expired",
      plan_id: sub.plan_id,
      tier_months: sub.tier_months,
      billing_mode: sub.billing_mode,
      notes: sub.cancel_at_period_end
        ? "Subscription ended at scheduled period end."
        : "Membership period expired. Historical workout logs preserved."
    });

    stats.membershipsExpired++;
  }

  return stats;
}
