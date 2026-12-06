import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { LANGUAGE_CODES } from "@/lib/i18n/messages";
import { getActiveBillingProvider } from "@/lib/billing/provider";
import { findMembershipPlan } from "@/lib/billing/plans";
import { CurrencyCode } from "@/lib/billing/types";
import {
  getAuthenticatedSupabaseUser,
  isSandboxAllowed
} from "@/lib/billing/sandboxSecurity";

const CheckoutRequestSchema = z.object({
  planId: z.string(),
  locale: z.enum(LANGUAGE_CODES).optional(),
  currency: z.enum(["CHF", "EUR", "USD", "INR"]),
  paymentMethod: z.enum(["card", "mbway", "multibanco"]).optional(),
  phone: z.string().optional(),
  idempotencyKey: z.string().min(8).max(128).optional(),
  couponCode: z.string().trim().max(64).optional(),
  tierMonths: z.union([z.literal(1), z.literal(3), z.literal(6), z.literal(12)]).optional(),
  billingMode: z.enum(["one_time", "recurring"]).optional(),
  acceptedTerms: z.literal(true),
  acknowledgedPrivacy: z.literal(true)
});

export async function POST(req: NextRequest) {
  try {
    // 1. Require authenticated Supabase user — never trust client-supplied userId
    const user = await getAuthenticatedSupabaseUser(req);
    if (!user || !user.email) {
      return NextResponse.json(
        { error: "Authentication required to manage membership." },
        { status: 401 }
      );
    }

    const json = await req.json();
    const parsed = CheckoutRequestSchema.safeParse(json);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid checkout request parameters.", details: parsed.error.format() },
        { status: 400 }
      );
    }

    const { planId, currency, locale, idempotencyKey } = parsed.data;

    // 2. Server-side plan, tierMonths, billingMode, and price lookup
    const plan = findMembershipPlan(planId);
    if (!plan) {
      return NextResponse.json({ error: "Selected plan not found." }, { status: 404 });
    }

    const amount = plan.prices[currency as CurrencyCode];
    if (amount === null || isNaN(amount)) {
      return NextResponse.json(
        { error: `Pricing for ${currency} is not configured.` },
        { status: 400 }
      );
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin;
    const provider = getActiveBillingProvider();

    if (provider.name === "eupago" && currency !== "EUR") {
      return NextResponse.json({ error: "Eupago checkout currently supports EUR only." }, { status: 400 });
    }

    if (provider.name === "sandbox") {
      const sandboxCheck = isSandboxAllowed(user.email);
      if (!sandboxCheck.allowed) {
        return NextResponse.json(
          { error: sandboxCheck.reason || "Test checkout is restricted to authorized staging testers." },
          { status: 403 }
        );
      }
    }

    if (provider.name === "none") {
      return NextResponse.json({
        status: "setup_required",
        errorMessage:
          "Live payment gateway is not yet enabled in production, and test checkout is restricted to authorized staging environments/testers."
      });
    }

    const billingMode = plan.billingMode ?? "one_time";
    const resolvedMethod =
      provider.name === "eupago"
        ? billingMode === "recurring"
          ? "card"
          : (parsed.data.paymentMethod ?? "mbway")
        : undefined;

    const result = await provider.createCheckoutSession({
      userId: user.id,
      userEmail: user.email,
      planId: plan.id,
      tierMonths: plan.tierMonths,
      billingMode,
      periodicity: plan.periodicity,
      currency: currency as CurrencyCode,
      amount,
      paymentMethod: resolvedMethod,
      phone: provider.name === "eupago" ? parsed.data.phone : undefined,
      idempotencyKey,
      couponCode: provider.name === "eupago" ? parsed.data.couponCode : undefined,
      locale,
      successUrl: `${appUrl}/membership/success`,
      cancelUrl: `${appUrl}/membership`
    });

    return NextResponse.json(result);
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    return NextResponse.json(
      { error: "Internal server error during checkout initiation.", message: msg },
      { status: 500 }
    );
  }
}
