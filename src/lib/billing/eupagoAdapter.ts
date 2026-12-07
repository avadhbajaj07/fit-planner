import { randomUUID } from "node:crypto";
import { getSupabaseAdminClient } from "./sandboxSecurity";
import { getEupagoMethodMinimumCents, getValidCouponTestPlans } from "./coupons";
import {
  createCreditCardPayment,
  createCreditCardSubscriptionAuthorization,
  createMbwayPayment,
  createMultibancoPayment,
  getEupagoConfig,
  normalizePortuguesePhone
} from "./eupagoClient";
import type { BillingProvider, CheckoutResult, CheckoutSessionParams, EupagoPaymentMethod } from "./types";

export { fetchVerifiedEupagoTransaction } from "./eupagoClient";

function buildAppReturnUrls(baseSuccessUrl: string, baseCancelUrl: string, purchaseId: string) {
  const origin = new URL(baseSuccessUrl).origin;
  const success = new URL("/membership/success", origin);
  success.searchParams.set("purchase", purchaseId);

  const failed = new URL("/membership/failed", origin);
  failed.searchParams.set("purchase", purchaseId);

  const cancelled = new URL("/membership/cancelled", origin || new URL(baseCancelUrl).origin);
  cancelled.searchParams.set("purchase", purchaseId);

  return {
    successUrl: success.href,
    failUrl: failed.href,
    backUrl: cancelled.href
  };
}

export class EupagoBillingAdapter implements BillingProvider {
  name = "eupago" as const;

  isConfigured(): boolean {
    return getEupagoConfig().isConfigured;
  }

  async createCheckoutSession(params: CheckoutSessionParams): Promise<CheckoutResult> {
    const cfg = getEupagoConfig();
    if (!cfg.isConfigured) {
      return {
        status: "setup_required",
        errorMessage: "Eupago is not configured for verified payments yet."
      };
    }

    if (params.currency !== "EUR" || !Number.isFinite(params.amount) || params.amount <= 0) {
      return {
        status: "error",
        errorMessage: "Eupago checkout supports EUR currency only."
      };
    }

    const billingMode = params.billingMode ?? "one_time";
    const method: EupagoPaymentMethod =
      billingMode === "recurring" ? "card" : (params.paymentMethod ?? "mbway");

    // Unsupported payment methods MUST remain disabled until Eupago activates & verifies them
    if (billingMode === "recurring" && cfg.recurringOverride !== "enabled") {
      return {
        status: "setup_required",
        errorCode: "RECURRING_NOT_ACTIVE",
        errorMessage:
          "Recurring card subscriptions are disabled until Eupago activates Recurring Billing on the ShapeRadar channel. Please select a single-purchase plan with MB WAY or Multibanco."
      };
    }

    if (method === "card" && cfg.cardOverride !== "enabled") {
      return {
        status: "setup_required",
        errorCode: "CARD_NOT_ACTIVE",
        errorMessage:
          "Credit card payments are disabled until Eupago activates Credit Card on the ShapeRadar channel. Please use MB WAY or Multibanco."
      };
    }

    const normalizedPhone = method === "mbway" ? normalizePortuguesePhone(params.phone) : null;
    if (method === "mbway" && !normalizedPhone && !params.couponCode?.trim()) {
      return {
        status: "error",
        errorMessage: "Enter the 9-digit Portuguese phone number linked to MB WAY."
      };
    }

    const db = getSupabaseAdminClient();
    if (!db) {
      return {
        status: "setup_required",
        errorMessage: "Billing database is not configured."
      };
    }

    // Idempotency guard: avoid creating duplicate Eupago references on retries/double-clicks
    if (params.idempotencyKey) {
      const { data: existingByKey } = await db
        .from("eupago_purchases")
        .select("id, status, provider_reference, entity, expires_at, billing_mode, amount, original_amount, discount_amount, coupon_code")
        .eq("user_id", params.userId)
        .eq("idempotency_key", params.idempotencyKey)
        .maybeSingle();

      if (existingByKey && existingByKey.status === "pending") {
        return {
          status: "pending",
          purchaseId: existingByKey.id,
          reference: existingByKey.provider_reference ?? undefined,
          entity: existingByKey.entity ?? undefined,
          expiresAt: existingByKey.expires_at ?? undefined,
          billingMode: (existingByKey.billing_mode as "one_time" | "recurring") ?? billingMode,
          amount: Number(existingByKey.amount),
          originalAmount: existingByKey.original_amount !== null ? Number(existingByKey.original_amount) : undefined,
          discountAmount: existingByKey.discount_amount !== null ? Number(existingByKey.discount_amount) : undefined,
          couponCode: existingByKey.coupon_code ?? undefined
        };
      }
    }

    const purchaseId = randomUUID();
    const expirySeconds =
      method === "mbway" ? 5 * 60 : method === "card" ? 24 * 60 * 60 : 3 * 24 * 60 * 60;
    const expiresAt = new Date(Date.now() + expirySeconds * 1000);
    const purchaseType = billingMode === "recurring" ? "subscription_initial" : "one_time";

    const originalCents = Math.round(params.amount * 100);
    const minCents = getEupagoMethodMinimumCents(method);
    let finalCents = originalCents;
    let discountCents = 0;
    let couponId: string | null = null;
    let resolvedCouponCode: string | null = null;
    let isTestTx = false;

    if (finalCents < minCents && !params.couponCode) {
      return {
        status: "error",
        errorCode: "BELOW_MINIMUM",
        errorMessage: `Amount €${(finalCents / 100).toFixed(2)} is below Eupago's €${(minCents / 100).toFixed(
          2
        )} minimum for ${method.toUpperCase()}.`
      };
    }

    // Reserve insert first so coupon_redemptions FK can reference purchase_id atomically
    const { error: insertError } = await db.from("eupago_purchases").insert({
      id: purchaseId,
      user_id: params.userId,
      plan_id: params.planId,
      tier_months: params.tierMonths,
      amount: Number((originalCents / 100).toFixed(2)),
      original_amount: Number((originalCents / 100).toFixed(2)),
      discount_amount: 0,
      original_cents: originalCents,
      discount_cents: 0,
      final_cents: originalCents,
      currency: "EUR",
      payment_method: method,
      purchase_type: purchaseType,
      billing_mode: billingMode,
      idempotency_key: params.idempotencyKey ?? null,
      status: "pending",
      expires_at: expiresAt.toISOString(),
      payment_instructions_json: normalizedPhone ? { phoneLast4: normalizedPhone.slice(-4) } : {}
    });

    if (insertError) {
      return {
        status: "setup_required",
        errorMessage: "Eupago purchase storage is not ready. Apply latest SQL migrations first."
      };
    }

    if (params.couponCode?.trim()) {
      const { data: couponRes, error: couponErr } = await db.rpc("reserve_billing_coupon", {
        p_code: params.couponCode.trim().toUpperCase(),
        p_user_id: params.userId,
        p_user_email: params.userEmail,
        p_original_cents: originalCents,
        p_min_cents: minCents,
        p_purchase_id: purchaseId
      });

      if (couponErr || !couponRes || !couponRes.ok) {
        // Delete unreferenced pending purchase if coupon reservation failed cleanly
        await db.from("eupago_purchases").delete().eq("id", purchaseId);

        let message =
          couponRes?.message || couponErr?.message || "Coupon code is invalid, expired, or not authorized for this account.";

        if (couponRes?.error_code === "BELOW_MINIMUM") {
          const alts = getValidCouponTestPlans(99, method, cfg.recurringOverride === "enabled");
          if (alts.length > 0) {
            message += ` Valid test plans: ${alts
              .map((a) => `${a.name} (€${a.originalEur.toFixed(2)} → €${a.finalEur.toFixed(2)})`)
              .join(" or ")}.`;
          }
        }

        return {
          status: "error",
          errorCode: couponRes?.error_code || "COUPON_REJECTED",
          errorMessage: message
        };
      }

      couponId = couponRes.coupon_id;
      resolvedCouponCode = couponRes.code;
      discountCents = Number(couponRes.discount_cents);
      finalCents = Number(couponRes.final_cents);
      isTestTx = true;

      await db
        .from("eupago_purchases")
        .update({
          coupon_id: couponId,
          coupon_code: resolvedCouponCode,
          original_amount: Number((originalCents / 100).toFixed(2)),
          discount_amount: Number((discountCents / 100).toFixed(2)),
          amount: Number((finalCents / 100).toFixed(2)),
          original_cents: originalCents,
          discount_cents: discountCents,
          final_cents: finalCents,
          is_test_transaction: true,
          updated_at: new Date().toISOString()
        })
        .eq("id", purchaseId);
    }

    const chargeEur = Number((finalCents / 100).toFixed(2));
    const originalEur = Number((originalCents / 100).toFixed(2));
    const discountEur = Number((discountCents / 100).toFixed(2));
    const urls = buildAppReturnUrls(params.successUrl, params.cancelUrl, purchaseId);

    // 100% access coupon: settle immediately on the server without sending a €0 transaction to Eupago
    if (finalCents === 0 && resolvedCouponCode) {
      const couponRef = `COUPON100:${purchaseId}`;
      const paidAt = new Date().toISOString();

      await db
        .from("eupago_purchases")
        .update({
          provider_reference: couponRef,
          provider_transaction_id: couponRef,
          updated_at: paidAt
        })
        .eq("id", purchaseId);

      const { error: applyErr } = await db.rpc("apply_eupago_payment", {
        p_purchase_id: purchaseId,
        p_trid: couponRef,
        p_reference: couponRef,
        p_amount: 0,
        p_paid_at: paidAt,
        p_verified_via: "coupon_100pct",
        p_eupago_subscription_id: null,
        p_reference_subs: null
      });

      if (applyErr) {
        await db.rpc("release_billing_coupon_reservation", { p_purchase_id: purchaseId });
        await db
          .from("eupago_purchases")
          .update({
            status: "failed",
            failure_reason: applyErr.message,
            updated_at: new Date().toISOString()
          })
          .eq("id", purchaseId);
        return {
          status: "error",
          purchaseId,
          errorMessage: "Could not activate 100% coupon membership: " + applyErr.message
        };
      }

      return {
        status: "redirect",
        checkoutUrl: `${urls.successUrl}&coupon=100`,
        purchaseId,
        reference: couponRef,
        billingMode: "one_time",
        amount: 0,
        originalAmount: originalEur,
        discountAmount: discountEur,
        couponCode: resolvedCouponCode
      };
    }

    if (method === "mbway" && !normalizedPhone) {
      if (resolvedCouponCode) {
        await db.rpc("release_billing_coupon_reservation", { p_purchase_id: purchaseId });
      }
      await db
        .from("eupago_purchases")
        .update({
          status: "failed",
          failure_reason: "Missing MB WAY phone number.",
          updated_at: new Date().toISOString()
        })
        .eq("id", purchaseId);
      return {
        status: "error",
        purchaseId,
        errorMessage: "Enter the 9-digit Portuguese phone number linked to MB WAY."
      };
    }

    try {
      if (billingMode === "recurring") {
        const periodicity = params.periodicity ?? (params.tierMonths >= 12 ? "Anual" : "Mensal");
        const subResult = await createCreditCardSubscriptionAuthorization({
          identifier: purchaseId,
          amount: chargeEur,
          periodicity,
          successUrl: urls.successUrl,
          failUrl: urls.failUrl,
          backUrl: urls.backUrl,
          customerEmail: params.userEmail
        });

        await db
          .from("eupago_purchases")
          .update({
            provider_reference: subResult.reference,
            eupago_subscription_id: subResult.subscriptionId,
            eupago_reference_subs: subResult.reference,
            payment_instructions_json: { statusSubs: subResult.statusSubs, periodicity },
            updated_at: new Date().toISOString()
          })
          .eq("id", purchaseId);

        return {
          status: "redirect",
          checkoutUrl: subResult.checkoutUrl,
          purchaseId,
          reference: subResult.reference,
          expiresAt: expiresAt.toISOString(),
          billingMode: "recurring",
          amount: chargeEur,
          originalAmount: originalEur,
          discountAmount: discountEur,
          couponCode: resolvedCouponCode ?? undefined
        };
      }

      if (method === "card") {
        const cardResult = await createCreditCardPayment({
          identifier: purchaseId,
          amount: chargeEur,
          successUrl: urls.successUrl,
          failUrl: urls.failUrl,
          backUrl: urls.backUrl,
          locale: params.locale,
          customerEmail: params.userEmail
        });

        await db
          .from("eupago_purchases")
          .update({
            provider_reference: cardResult.reference,
            provider_transaction_id: cardResult.transactionId,
            updated_at: new Date().toISOString()
          })
          .eq("id", purchaseId);

        return {
          status: "redirect",
          checkoutUrl: cardResult.checkoutUrl,
          purchaseId,
          reference: cardResult.reference,
          expiresAt: expiresAt.toISOString(),
          billingMode: "one_time",
          amount: chargeEur,
          originalAmount: originalEur,
          discountAmount: discountEur,
          couponCode: resolvedCouponCode ?? undefined
        };
      }

      if (method === "mbway") {
        const mbwayResult = await createMbwayPayment({
          identifier: purchaseId,
          amount: chargeEur,
          phone: normalizedPhone!,
          customerEmail: params.userEmail
        });

        await db
          .from("eupago_purchases")
          .update({
            provider_reference: mbwayResult.reference,
            provider_transaction_id: mbwayResult.transactionId,
            updated_at: new Date().toISOString()
          })
          .eq("id", purchaseId);

        return {
          status: "pending",
          purchaseId,
          reference: mbwayResult.reference,
          expiresAt: expiresAt.toISOString(),
          billingMode: "one_time",
          amount: chargeEur,
          originalAmount: originalEur,
          discountAmount: discountEur,
          couponCode: resolvedCouponCode ?? undefined
        };
      }

      const mbResult = await createMultibancoPayment({
        identifier: purchaseId,
        amount: chargeEur,
        deadlineDate: expiresAt.toISOString().slice(0, 10),
        customerEmail: params.userEmail
      });

      await db
        .from("eupago_purchases")
        .update({
          provider_reference: mbResult.reference,
          entity: mbResult.entity,
          payment_instructions_json: {
            entity: mbResult.entity,
            reference: mbResult.reference,
            deadline: expiresAt.toISOString().slice(0, 10),
            ...(isTestTx ? { couponCode: resolvedCouponCode, discountEur } : {})
          },
          updated_at: new Date().toISOString()
        })
        .eq("id", purchaseId);

      return {
        status: "pending",
        purchaseId,
        reference: mbResult.reference,
        entity: mbResult.entity,
        expiresAt: expiresAt.toISOString(),
        billingMode: "one_time",
        amount: chargeEur,
        originalAmount: originalEur,
        discountAmount: discountEur,
        couponCode: resolvedCouponCode ?? undefined
      };
    } catch (error) {
      if (couponId) {
        await db.rpc("release_billing_coupon_reservation", { p_purchase_id: purchaseId });
      }
      const err = error as Error & { code?: string };
      const message = err.message || "Eupago payment creation failed.";
      await db
        .from("eupago_purchases")
        .update({
          status: "failed",
          failure_reason: message,
          updated_at: new Date().toISOString()
        })
        .eq("id", purchaseId);

      return {
        status: "error",
        purchaseId,
        errorCode: err.code,
        errorMessage: message
      };
    }
  }

  async verifyWebhook() {
    return {
      verified: false,
      eventType: "none",
      error: "Use /api/billing/eupago/notify for Eupago notifications."
    };
  }
}
