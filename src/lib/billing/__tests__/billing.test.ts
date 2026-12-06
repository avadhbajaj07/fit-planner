import { describe, it, expect, vi } from "vitest";
import { createHmac } from "node:crypto";
import { getActiveBillingProvider } from "../provider";
import { formatPrice, DEFAULT_MEMBERSHIP_PLANS } from "../plans";

describe("FIT Planner Billing Provider Abstraction", () => {
  it("returns unconfigured null adapter when provider is none or unconfigured", async () => {
    const provider = getActiveBillingProvider("none");
    expect(provider.name).toBe("none");
    expect(provider.isConfigured()).toBe(false);

    const result = await provider.createCheckoutSession({
      userId: "test_user_1",
      userEmail: "test@fitplanner.app",
      planId: "plan_1_month",
      tierMonths: 1,
      currency: "EUR",
      amount: 29.0,
      successUrl: "http://localhost:3000/success",
      cancelUrl: "http://localhost:3000/cancel"
    });

    expect(result.status).toBe("setup_required");
    expect(result.errorMessage).toContain("No payment provider is currently configured");
  });

  it("handles Stripe adapter with clean setup_required when keys are not in environment", async () => {
    const provider = getActiveBillingProvider("stripe");
    expect(provider.name).toBe("stripe");

    // Since STRIPE_SECRET_KEY is empty in test environment
    expect(provider.isConfigured()).toBe(false);

    const result = await provider.createCheckoutSession({
      userId: "test_user_stripe",
      userEmail: "stripe_test@fitplanner.app",
      planId: "plan_3_month",
      tierMonths: 3,
      currency: "CHF",
      amount: 69.0,
      successUrl: "http://localhost:3000/success",
      cancelUrl: "http://localhost:3000/cancel"
    });

    expect(result.status).toBe("setup_required");
    expect(result.errorMessage).toContain("Stripe is not configured");
  });

  it("handles Razorpay adapter with clean setup_required when keys are missing", async () => {
    const provider = getActiveBillingProvider("razorpay");
    expect(provider.name).toBe("razorpay");
    expect(provider.isConfigured()).toBe(false);

    const result = await provider.createCheckoutSession({
      userId: "test_user_razorpay",
      userEmail: "razorpay_test@fitplanner.app",
      planId: "plan_6_month",
      tierMonths: 6,
      currency: "INR",
      amount: 7999.0,
      successUrl: "http://localhost:3000/success",
      cancelUrl: "http://localhost:3000/cancel"
    });

    expect(result.status).toBe("setup_required");
    expect(result.errorMessage).toContain("Razorpay is not configured");
  });

  it("uses Portugal Portuguese in hosted Stripe checkout", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "placeholder");
    vi.stubEnv("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY", "placeholder");
    const createSession = vi.fn().mockResolvedValue(Response.json({ url: "https://example.com/checkout" }));
    vi.stubGlobal("fetch", createSession);

    try {
      const result = await getActiveBillingProvider("stripe").createCheckoutSession({
        userId: "test",
        userEmail: "test@example.com",
        planId: "plan_3_month",
        tierMonths: 3,
        currency: "EUR",
        amount: 69,
        locale: "pt-PT",
        successUrl: "http://localhost:3000/success",
        cancelUrl: "http://localhost:3000/cancel",
      });

      expect(result.status).toBe("redirect");
      const body = new URLSearchParams(createSession.mock.calls[0][1].body);
      expect(body.get("locale")).toBe("pt");
      expect(body.get("metadata[locale]")).toBe("pt-PT");
      expect(body.get("line_items[0][price_data][product_data][name]")).toBe("Shape Radar · Plano de 3 meses");
      expect(body.get("line_items[0][price_data][unit_amount]")).toBe("6900");
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    }
  });

  it("formats currency prices accurately across CHF, EUR, USD, and INR", () => {
    expect(formatPrice(29.0, "EUR")).toBe("€29.00");
    expect(formatPrice(69.0, "CHF")).toBe("CHF 69.00");
    expect(formatPrice(32.0, "USD")).toBe("$32.00");
    expect(formatPrice(1999.0, "INR")).toBe("₹1,999");
    expect(formatPrice(null, "EUR")).toBe("Pricing not configured");
  });

  it("rejects invalid Stripe webhooks and accepts a current valid signature", async () => {
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "stripe_webhook_test_secret");
    vi.setSystemTime(new Date("2026-12-02T06:00:00Z"));
    const timestamp = Math.floor(Date.now() / 1000);
    const rawBody = JSON.stringify({ type: "checkout.session.completed", data: { object: { metadata: { userId: "user_1", tierMonths: "3" } } } });
    const validSignature = createHmac("sha256", "stripe_webhook_test_secret").update(`${timestamp}.${rawBody}`).digest("hex");

    try {
      const provider = getActiveBillingProvider("stripe");
      expect((await provider.verifyWebhook({ rawBody, signature: `t=${timestamp},v1=wrong`, headers: {} })).verified).toBe(false);
      expect((await provider.verifyWebhook({ rawBody, signature: `t=${timestamp},v1=${validSignature}`, headers: {} })).verified).toBe(true);
    } finally {
      vi.useRealTimers();
      vi.unstubAllEnvs();
    }
  });

  it("rejects invalid Razorpay webhooks and accepts a valid HMAC", async () => {
    vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", "razorpay_webhook_test_secret");
    const rawBody = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { notes: { userId: "user_2", tierMonths: "1" } } } } });
    const signature = createHmac("sha256", "razorpay_webhook_test_secret").update(rawBody).digest("hex");

    try {
      const provider = getActiveBillingProvider("razorpay");
      expect((await provider.verifyWebhook({ rawBody, signature: "wrong", headers: {} })).verified).toBe(false);
      expect((await provider.verifyWebhook({ rawBody, signature, headers: {} })).verified).toBe(true);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("provides 1-month, 3-month, and 6-month tier configurations", () => {
    expect(DEFAULT_MEMBERSHIP_PLANS.length).toBe(3);
    const months = DEFAULT_MEMBERSHIP_PLANS.map((p) => p.tierMonths);
    expect(months).toEqual([1, 3, 6]);
  });
});
