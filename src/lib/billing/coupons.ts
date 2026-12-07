import { ALL_MEMBERSHIP_PLANS, findMembershipPlan } from "./plans";
import { getSupabaseAdminClient } from "./sandboxSecurity";
import type { EupagoPaymentMethod } from "./types";

export interface CentDiscountCalculation {
  originalCents: number;
  discountCents: number;
  finalCents: number;
  originalEur: number;
  discountEur: number;
  finalEur: number;
}

export function getEupagoMethodMinimumCents(method: EupagoPaymentMethod): number {
  switch (method) {
    case "multibanco":
    case "mbway":
      return 100; // €1.00 minimum officially documented for Multibanco & MB WAY
    case "card":
      return 201; // > €2.00 required by Eupago Credit Card acquirer configuration
    default:
      return 100;
  }
}

export function calculateEurCentDiscount(
  originalEur: number,
  discountPercent: number
): CentDiscountCalculation {
  if (!Number.isFinite(originalEur) || originalEur <= 0) {
    throw new Error("Original price must be positive.");
  }
  if (!Number.isInteger(discountPercent) || discountPercent < 1 || discountPercent > 100) {
    throw new Error("Discount percentage must be an integer between 1 and 100.");
  }

  const originalCents = Math.round(originalEur * 100);
  const discountCents = Math.round((originalCents * discountPercent) / 100);
  const finalCents = Math.max(0, originalCents - discountCents);

  return {
    originalCents,
    discountCents,
    finalCents,
    originalEur: Number((originalCents / 100).toFixed(2)),
    discountEur: Number((discountCents / 100).toFixed(2)),
    finalEur: Number((finalCents / 100).toFixed(2))
  };
}

export function getValidCouponTestPlans(
  discountPercent: number,
  method: EupagoPaymentMethod,
  includeRecurring = false
) {
  const minCents = getEupagoMethodMinimumCents(method);
  return ALL_MEMBERSHIP_PLANS.filter((p) => {
    if (!includeRecurring && p.billingMode === "recurring") return false;
    const eur = p.prices.EUR;
    if (eur === null) return false;
    const calc = calculateEurCentDiscount(eur, discountPercent);
    return calc.finalCents >= minCents;
  }).map((p) => {
    const calc = calculateEurCentDiscount(p.prices.EUR!, discountPercent);
    return {
      planId: p.id,
      name: p.name,
      originalEur: calc.originalEur,
      finalEur: calc.finalEur
    };
  });
}

export async function previewCouponForUser(params: {
  code: string;
  userId: string;
  userEmail: string;
  planId: string;
  paymentMethod: EupagoPaymentMethod;
}) {
  const normalizedCode = params.code.trim().toUpperCase();
  if (!normalizedCode || normalizedCode.length > 64) {
    return {
      valid: false as const,
      errorCode: "INVALID_COUPON",
      error: "Coupon code is invalid, expired, or not authorized for this account."
    };
  }

  const plan = findMembershipPlan(params.planId);
  if (!plan || plan.prices.EUR === null) {
    return {
      valid: false as const,
      errorCode: "PLAN_NOT_FOUND",
      error: "Selected plan is not available in EUR."
    };
  }

  const db = getSupabaseAdminClient();
  if (!db) {
    return {
      valid: false as const,
      errorCode: "DB_UNAVAILABLE",
      error: "Billing service unavailable."
    };
  }

  const { data: coupon } = await db
    .from("billing_coupons")
    .select("*")
    .eq("code", normalizedCode)
    .maybeSingle();

  const genericInvalid = {
    valid: false as const,
    errorCode: "INVALID_COUPON",
    error: "Coupon code is invalid, expired, or not authorized for this account."
  };

  if (!coupon || !coupon.is_active) return genericInvalid;
  if (coupon.expires_at && new Date(coupon.expires_at).getTime() <= Date.now()) {
    return {
      valid: false as const,
      errorCode: "COUPON_EXPIRED",
      error: "This testing coupon has expired."
    };
  }

  const normalizedEmail = params.userEmail.trim().toLowerCase();
  if (coupon.is_test_only) {
    const allowlist = Array.isArray(coupon.allowed_emails)
      ? coupon.allowed_emails.map((e: string) => String(e).trim().toLowerCase()).filter(Boolean)
      : [];
    if (!allowlist.includes(normalizedEmail)) {
      return genericInvalid;
    }
  }

  if (coupon.max_total_uses !== null && coupon.current_uses >= coupon.max_total_uses) {
    return {
      valid: false as const,
      errorCode: "USAGE_LIMIT_REACHED",
      error: "This testing coupon has reached its maximum usage limit."
    };
  }

  if (coupon.single_use_per_user) {
    const { data: prior } = await db
      .from("coupon_redemptions")
      .select("id, status")
      .eq("coupon_id", coupon.id)
      .eq("user_id", params.userId)
      .in("status", ["reserved", "redeemed"])
      .maybeSingle();
    if (prior) {
      return {
        valid: false as const,
        errorCode: "ALREADY_USED",
        error: "This coupon is single-use and has already been redeemed on your account."
      };
    }
  }

  const calc = calculateEurCentDiscount(plan.prices.EUR, coupon.discount_percent);
  const minCents = getEupagoMethodMinimumCents(params.paymentMethod);
  if (calc.finalCents > 0 && calc.finalCents < minCents) {
    const alternatives = getValidCouponTestPlans(
      coupon.discount_percent,
      params.paymentMethod,
      process.env.EUPAGO_RECURRING_ENABLED === "true"
    );
    const altText =
      alternatives.length > 0
        ? ` Valid test options for ${params.paymentMethod.toUpperCase()}: ${alternatives
            .map((a) => `${a.name} (€${a.originalEur.toFixed(2)} → €${a.finalEur.toFixed(2)})`)
            .join(" or ")}.`
        : "";
    return {
      valid: false as const,
      errorCode: "BELOW_MINIMUM",
      originalAmount: calc.originalEur,
      discountAmount: calc.discountEur,
      finalAmount: calc.finalEur,
      minAmount: Number((minCents / 100).toFixed(2)),
      alternatives,
      error: `Discounted amount (€${calc.finalEur.toFixed(2)}) is below Eupago's €${(
        minCents / 100
      ).toFixed(2)} minimum for ${params.paymentMethod.toUpperCase()}.${altText}`
    };
  }

  return {
    valid: true as const,
    code: coupon.code as string,
    discountPercent: coupon.discount_percent as number,
    originalAmount: calc.originalEur,
    discountAmount: calc.discountEur,
    finalAmount: calc.finalEur,
    originalCents: calc.originalCents,
    discountCents: calc.discountCents,
    finalCents: calc.finalCents,
    recurringFirstPaymentOnly: Boolean(coupon.recurring_first_payment_only)
  };
}
