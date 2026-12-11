import { createCipheriv, createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { EupagoBillingAdapter } from "../eupagoAdapter";
import {
  fetchVerifiedEupagoTransaction,
  probeEupagoChannelStatus,
  verifyReferenceViaApiKey
} from "../eupagoClient";
import { verifyAndApplyPurchase } from "../eupagoReconciliation";
import { ALL_MEMBERSHIP_PLANS, DEFAULT_MEMBERSHIP_PLANS, ONE_TIME_CHECKOUT_PLANS, RECURRING_MEMBERSHIP_PLANS } from "../plans";
import { calculateEurCentDiscount, previewCouponForUser } from "../coupons";
import { GET as getAdminPayments } from "@/app/api/admin/payments/route";
import { GET as getAdminOperations } from "@/app/api/admin/operations/route";
import { GET, POST } from "@/app/api/billing/eupago/notify/route";

const dbMock = vi.hoisted(() => ({
  insert: vi.fn(),
  update: vi.fn(),
  eq: vi.fn(),
  select: vi.fn(),
  rpc: vi.fn(),
  maybeSingle: vi.fn(),
  authUser: null as { id: string; email: string } | null,
  fromTable: null as ((table: string) => Record<string, unknown>) | null
}));

const emailMock = vi.hoisted(() => vi.fn().mockResolvedValue({ sent: true }));

vi.mock("../sandboxSecurity", () => ({
  getAuthenticatedSupabaseUser: async () => dbMock.authUser,
  getSupabaseAdminClient: () => ({
    rpc: dbMock.rpc,
    from: (table: string) =>
      dbMock.fromTable
        ? dbMock.fromTable(table)
        : {
            insert: dbMock.insert,
            update: dbMock.update,
            select: dbMock.select
          }
  })
}));

vi.mock("@/lib/email/resendClient", () => ({
  sendTransactionalEmail: emailMock
}));

const purchaseId = "018fbde4-1d81-4f81-9c59-bdcecb00f04d";
const transaction = {
  identifier: purchaseId,
  reference: "456",
  trid: "123",
  status: "PAID",
  amount: { value: 29, currency: "EUR" }
};

function setupApiKeyOnly() {
  vi.stubEnv("EUPAGO_API_KEY", "test-api-key-1234");
  vi.stubEnv("EUPAGO_BASE_URL", "https://clientes.eupago.pt");
  vi.stubEnv("EUPAGO_LIVE_ENABLED", "true");
}

function setupFullSandbox() {
  vi.stubEnv("EUPAGO_MODE", "sandbox");
  vi.stubEnv("EUPAGO_BASE_URL", "https://sandbox.eupago.pt");
  vi.stubEnv("EUPAGO_API_KEY", "demo-test-key");
  vi.stubEnv("EUPAGO_OAUTH_CLIENT_ID", "id");
  vi.stubEnv("EUPAGO_OAUTH_CLIENT_SECRET", "secret");
  vi.stubEnv("EUPAGO_WEBHOOK_KEY", "01234567890123456789012345678901");
  vi.stubEnv("APP_ENV", "preview");
  vi.stubEnv("NODE_ENV", "test");
}

function signedRequest(body: object, tamperSignature = false) {
  const raw = JSON.stringify(body);
  const signature = createHmac("sha256", "01234567890123456789012345678901")
    .update(raw)
    .digest("base64");
  return new NextRequest("https://example.com/api/billing/eupago/notify", {
    method: "POST",
    body: raw,
    headers: { "x-signature": tamperSignature ? "bad-signature" : signature }
  });
}

afterEach(() => {
  dbMock.authUser = null;
  dbMock.fromTable = null;
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("Eupago Complete Payment Gateway Integration", () => {
  it("works in API-key-only production mode without OAuth or Webhook keys, and blocks sandbox in prod", () => {
    const adapter = new EupagoBillingAdapter();
    expect(adapter.isConfigured()).toBe(false);

    setupApiKeyOnly();
    expect(adapter.isConfigured()).toBe(true);

    // Reject placeholder NA webhook key marker
    vi.stubEnv("EUPAGO_WEBHOOK_KEY", "NA");
    expect(adapter.isConfigured()).toBe(false);

    // Sandbox stays blocked in production
    setupFullSandbox();
    expect(adapter.isConfigured()).toBe(true);
    vi.stubEnv("APP_ENV", "production");
    expect(adapter.isConfigured()).toBe(false);
  });

  it("exposes both one-time and recurring EUR plans server-side", () => {
    expect(DEFAULT_MEMBERSHIP_PLANS.map((p) => p.tierMonths)).toEqual([1, 3, 6]);
    expect(RECURRING_MEMBERSHIP_PLANS.map((p) => p.id)).toEqual([
      "plan_monthly_recurring",
      "plan_yearly_recurring"
    ]);
    expect(ALL_MEMBERSHIP_PLANS.find((p) => p.id === "plan_yearly_recurring")?.tierMonths).toBe(12);
  });

  it("creates Multibanco and MB WAY one-time payments using API key only and guards idempotency", async () => {
    setupApiKeyOnly();
    dbMock.insert.mockResolvedValue({ error: null });
    dbMock.eq.mockResolvedValue({ error: null });
    dbMock.update.mockReturnValue({ eq: dbMock.eq });
    dbMock.select.mockReturnValue({
      eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) })
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          sucesso: true,
          estado: 0,
          resposta: "OK",
          entidade: "11249",
          referencia: "999888777"
        })
      )
      .mockResolvedValueOnce(
        Response.json({
          transactionStatus: "Success",
          transactionID: "mbw-tx-1",
          reference: "5554443"
        })
      );
    vi.stubGlobal("fetch", fetchMock);

    const adapter = new EupagoBillingAdapter();
    const mb = await adapter.createCheckoutSession({
      userId: "user-1",
      userEmail: "athlete@shaperadar.com",
      planId: "plan_3_month",
      tierMonths: 3,
      currency: "EUR",
      amount: 69,
      paymentMethod: "multibanco",
      successUrl: "https://www.shaperadar.com/membership/success",
      cancelUrl: "https://www.shaperadar.com/membership"
    });
    expect(mb.status).toBe("pending");
    expect(mb.entity).toBe("11249");
    expect(mb.reference).toBe("999888777");

    const mbway = await adapter.createCheckoutSession({
      userId: "user-1",
      userEmail: "athlete@shaperadar.com",
      planId: "plan_1_month",
      tierMonths: 1,
      currency: "EUR",
      amount: 29,
      paymentMethod: "mbway",
      phone: "912345678",
      successUrl: "https://www.shaperadar.com/membership/success",
      cancelUrl: "https://www.shaperadar.com/membership"
    });
    expect(mbway.status).toBe("pending");
    expect(mbway.reference).toBe("5554443");

    // Duplicate idempotencyKey returns existing pending row without new API call
    dbMock.select.mockReturnValueOnce({
      eq: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: {
              id: purchaseId,
              status: "pending",
              provider_reference: "5554443",
              entity: null,
              expires_at: "2026-12-31T00:00:00Z",
              billing_mode: "one_time"
            }
          })
        })
      })
    });
    const deduped = await adapter.createCheckoutSession({
      userId: "user-1",
      userEmail: "athlete@shaperadar.com",
      planId: "plan_1_month",
      tierMonths: 1,
      currency: "EUR",
      amount: 29,
      paymentMethod: "mbway",
      phone: "912345678",
      idempotencyKey: "idem-key-12345678",
      successUrl: "https://www.shaperadar.com/membership/success",
      cancelUrl: "https://www.shaperadar.com/membership"
    });
    expect(deduped.purchaseId).toBe(purchaseId);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("creates hosted Credit Card payment when EUPAGO_CARD_ENABLED=true and blocks untrusted non-Eupago redirect URLs", async () => {
    setupApiKeyOnly();
    vi.stubEnv("EUPAGO_CARD_ENABLED", "true");
    dbMock.insert.mockResolvedValue({ error: null });
    dbMock.eq.mockResolvedValue({ error: null });
    dbMock.update.mockReturnValue({ eq: dbMock.eq });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          transactionStatus: "Success",
          reference: "123456789",
          transactionID: "hex-id",
          redirectUrl: "https://clientes.eupago.pt/api/extern/creditcard/form/hex-id"
        })
      )
      .mockResolvedValueOnce(
        Response.json({
          transactionStatus: "Success",
          reference: "123456789",
          redirectUrl: "https://evil.example.com/steal"
        })
      );
    vi.stubGlobal("fetch", fetchMock);

    const params = {
      userId: "user-id",
      userEmail: "athlete@example.com",
      planId: "plan_1_month",
      tierMonths: 1 as const,
      currency: "EUR" as const,
      amount: 29,
      paymentMethod: "card" as const,
      successUrl: "https://www.shaperadar.com/membership/success",
      cancelUrl: "https://www.shaperadar.com/membership"
    };

    const result = await new EupagoBillingAdapter().createCheckoutSession(params);
    expect(result.status).toBe("redirect");
    expect(result.checkoutUrl).toContain("clientes.eupago.pt");

    const blocked = await new EupagoBillingAdapter().createCheckoutSession(params);
    expect(blocked.status).toBe("error");
  });

  it("handles recurring Credit Card subscription authorization when EUPAGO_RECURRING_ENABLED=true and marks inactive service rejections cleanly", async () => {
    setupApiKeyOnly();
    vi.stubEnv("EUPAGO_CARD_ENABLED", "true");
    vi.stubEnv("EUPAGO_RECURRING_ENABLED", "true");
    dbMock.insert.mockResolvedValue({ error: null });
    dbMock.eq.mockResolvedValue({ error: null });
    dbMock.update.mockReturnValue({ eq: dbMock.eq });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          transactionStatus: "Success",
          statusSubs: "Pending",
          subscriptionID: "sub-eupago-001",
          referenceSubs: "14551",
          redirectUrl: "https://clientes.eupago.pt/api/extern/creditcard/formsub/sub-eupago-001"
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            transactionStatus: "Rejected",
            code: "INVALID_SERVICE",
            text: "Service is invalid or inactive"
          }),
          { status: 400 }
        )
      );
    vi.stubGlobal("fetch", fetchMock);

    const adapter = new EupagoBillingAdapter();
    const okSub = await adapter.createCheckoutSession({
      userId: "user-1",
      userEmail: "athlete@shaperadar.com",
      planId: "plan_yearly_recurring",
      tierMonths: 12,
      billingMode: "recurring",
      periodicity: "Anual",
      currency: "EUR",
      amount: 199,
      successUrl: "https://www.shaperadar.com/membership/success",
      cancelUrl: "https://www.shaperadar.com/membership"
    });
    expect(okSub.status).toBe("redirect");
    expect(okSub.billingMode).toBe("recurring");

    const inactiveSub = await adapter.createCheckoutSession({
      userId: "user-1",
      userEmail: "athlete@shaperadar.com",
      planId: "plan_monthly_recurring",
      tierMonths: 1,
      billingMode: "recurring",
      periodicity: "Mensal",
      currency: "EUR",
      amount: 29,
      successUrl: "https://www.shaperadar.com/membership/success",
      cancelUrl: "https://www.shaperadar.com/membership"
    });
    expect(inactiveSub.status).toBe("error");
    expect(inactiveSub.errorCode).toBe("INVALID_SERVICE");
  });

  it("reconciles pending payments in API-key-only mode via /multibanco/info and refuses pending/mismatched ones", async () => {
    setupApiKeyOnly();
    dbMock.eq.mockResolvedValue({ error: null });
    dbMock.update.mockReturnValue({ eq: dbMock.eq });
    dbMock.rpc.mockResolvedValue({ error: null });

    const basePurchase = {
      id: purchaseId,
      user_id: "user-1",
      plan_id: "plan_3_month",
      tier_months: 3,
      amount: 69,
      currency: "EUR",
      payment_method: "multibanco",
      billing_mode: "one_time",
      status: "pending",
      provider_reference: "123456789",
      entity: "11249",
      expires_at: "2027-01-01T00:00:00Z"
    };

    dbMock.select.mockReturnValue({
      eq: () => ({ maybeSingle: async () => ({ data: basePurchase, error: null }) })
    });

    // Case 1: still pending on Eupago -> MUST NOT apply payment
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(
        Response.json({
          sucesso: true,
          estado: 0,
          referencia: "123456789",
          entidade: "11249",
          identificador: purchaseId,
          estado_referencia: "pendente"
        })
      )
    );
    const pendingRes = await verifyAndApplyPurchase(purchaseId);
    expect(pendingRes.outcome).toBe("pending");
    expect(dbMock.rpc).not.toHaveBeenCalled();

    // Case 2: mismatched reference from provider -> refused
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(
        Response.json({
          sucesso: true,
          estado: 0,
          referencia: "999999999",
          entidade: "11249",
          identificador: purchaseId,
          estado_referencia: "paga"
        })
      )
    );
    const mismatchRes = await verifyAndApplyPurchase(purchaseId);
    expect(mismatchRes.outcome).toBe("mismatch");
    expect(dbMock.rpc).not.toHaveBeenCalled();

    // Case 3: paid and matched -> applies payment once via apply_eupago_payment
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(
        Response.json({
          sucesso: true,
          estado: 0,
          referencia: "123456789",
          entidade: "11249",
          identificador: purchaseId,
          estado_referencia: "Paga"
        })
      )
    );
    const paidRes = await verifyAndApplyPurchase(purchaseId);
    expect(paidRes.outcome).toBe("activated");
    expect(dbMock.rpc).toHaveBeenCalledWith(
      "apply_eupago_payment",
      expect.objectContaining({
        p_purchase_id: purchaseId,
        p_reference: "123456789",
        p_amount: 69,
        p_verified_via: "multibanco_info"
      })
    );
  });

  it("rejects legacy GET when Webhook 2.0 is active and rejects tampered Webhook 2.0 signatures", async () => {
    setupFullSandbox();
    expect((await GET(new NextRequest("http://localhost:3000/api/billing/eupago/notify"))).status).toBe(405);
    expect((await POST(signedRequest({ transaction }, true))).status).toBe(401);
    expect(dbMock.select).not.toHaveBeenCalled();
  });

  it("verifies TRID through OAuth when configured and applies signed plain & encrypted Webhook 2.0", async () => {
    setupFullSandbox();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ access_token: "oauth-token" }))
      .mockResolvedValueOnce(
        Response.json({
          transactionStatus: "Success",
          transactionInfo: {
            trid: "123",
            reference: "456",
            amount: 29,
            status: "Paga",
            bookingDate: "2026-12-06T10:00:00Z"
          }
        })
      );
    vi.stubGlobal("fetch", fetchMock);
    await expect(fetchVerifiedEupagoTransaction("123")).resolves.toMatchObject({
      reference: "456",
      amount: 29
    });

    // Apply signed Webhook 2.0 POST
    dbMock.select.mockReturnValue({
      eq: () => ({
        maybeSingle: async () => ({
          data: {
            id: purchaseId,
            user_id: "user-1",
            plan_id: "plan_1_month",
            tier_months: 1,
            provider_reference: "456",
            amount: 29,
            currency: "EUR",
            payment_method: "mbway",
            billing_mode: "one_time",
            status: "pending"
          },
          error: null
        })
      })
    });
    dbMock.rpc.mockResolvedValue({ error: null });
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(Response.json({ access_token: "oauth-token" }))
        .mockResolvedValueOnce(
          Response.json({
            transactionStatus: "Success",
            transactionInfo: {
              trid: "123",
              reference: "456",
              amount: 29,
              status: "Paga",
              bookingDate: "2026-12-06T10:00:00Z"
            }
          })
        )
    );
    expect((await POST(signedRequest({ transaction }))).status).toBe(200);
    expect(dbMock.rpc).toHaveBeenCalledWith(
      "apply_eupago_payment",
      expect.objectContaining({ p_purchase_id: purchaseId, p_trid: "123", p_amount: 29 })
    );

    // Encrypted Webhook 2.0 payload with EXPIRED status
    const iv = Buffer.alloc(16, 7);
    const cipher = createCipheriv("aes-256-cbc", Buffer.from("01234567890123456789012345678901"), iv);
    const data = Buffer.concat([
      cipher.update(JSON.stringify({ transaction: { ...transaction, status: "EXPIRED" } })),
      cipher.final()
    ]).toString("base64");
    const signature = createHmac("sha256", "01234567890123456789012345678901")
      .update(data)
      .digest("base64");

    const encRes = await POST(
      new NextRequest("https://example.com/api/billing/eupago/notify", {
        method: "POST",
        body: JSON.stringify({ data }),
        headers: {
          "x-signature": signature,
          "x-initialization-vector": iv.toString("base64")
        }
      })
    );
    expect(encRes.status).toBe(200);
  });

  it("reports channel diagnostics cleanly without leaking API key secrets", async () => {
    setupApiKeyOnly();
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          Response.json({ sucesso: false, estado: -8, resposta: "Referência Inexistente." })
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              transactionStatus: "Rejected",
              code: "INVALID_SERVICE",
              text: "Service is invalid or inactive"
            }),
            { status: 400 }
          )
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              transactionStatus: "Rejected",
              code: "BAD_REQUEST",
              text: "Unable to process request."
            }),
            { status: 400 }
          )
        )
    );

    const diag = await probeEupagoChannelStatus(true);
    expect(diag.apiKeyValid).toBe(true);
    expect(diag.methods.multibanco.enabled).toBe(true);
    expect(diag.methods.mbway.enabled).toBe(true);
    expect(diag.methods.cardOneTime.enabled).toBe(false);
    expect(diag.methods.cardOneTime.code).toBe("DISABLED_BY_ENV");
    expect(diag.methods.recurringSubscription.enabled).toBe(false);
    expect(diag.methods.recurringSubscription.code).toBe("DISABLED_BY_ENV");
    expect(JSON.stringify(diag)).not.toContain("test-api-key-1234");
  });

  it("verifies reference info parser normalizes expired and paid states", async () => {
    setupApiKeyOnly();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(
        Response.json({
          sucesso: true,
          estado: 0,
          referencia: "123456789",
          estado_referencia: "expirada",
          arquivada: true
        })
      )
    );
    const info = await verifyReferenceViaApiKey({ reference: "123456789" });
    expect(info.normalizedStatus).toBe("expired");
  });

  it("blocks Credit Card and Recurring checkout by default until Eupago activates channels", async () => {
    setupApiKeyOnly();
    expect(DEFAULT_MEMBERSHIP_PLANS).toHaveLength(3);
    expect(ONE_TIME_CHECKOUT_PLANS.some((p) => p.id === "plan_12_month" && p.prices.EUR === 199)).toBe(true);
    expect(ALL_MEMBERSHIP_PLANS.some((p) => p.id === "plan_12_month")).toBe(true);
    expect(RECURRING_MEMBERSHIP_PLANS).toHaveLength(2);

    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const adapter = new EupagoBillingAdapter();

    const cardBlocked = await adapter.createCheckoutSession({
      userId: "user-1",
      userEmail: "athlete@shaperadar.com",
      planId: "plan_1_month",
      tierMonths: 1,
      currency: "EUR",
      amount: 29,
      paymentMethod: "card",
      successUrl: "https://www.shaperadar.com/membership/success",
      cancelUrl: "https://www.shaperadar.com/membership"
    });
    expect(cardBlocked.status).toBe("setup_required");
    expect(cardBlocked.errorCode).toBe("CARD_NOT_ACTIVE");

    const recurringBlocked = await adapter.createCheckoutSession({
      userId: "user-1",
      userEmail: "athlete@shaperadar.com",
      planId: "plan_yearly_recurring",
      tierMonths: 12,
      billingMode: "recurring",
      periodicity: "Anual",
      currency: "EUR",
      amount: 199,
      successUrl: "https://www.shaperadar.com/membership/success",
      cancelUrl: "https://www.shaperadar.com/membership"
    });
    expect(recurringBlocked.status).toBe("setup_required");
    expect(recurringBlocked.errorCode).toBe("RECURRING_NOT_ACTIVE");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("calculates SHAPE99TEST integer-cent discounts accurately and enforces Eupago €1.00 minimum", async () => {
    expect(calculateEurCentDiscount(29, 99).finalEur).toBe(0.29);
    expect(calculateEurCentDiscount(69, 99).finalEur).toBe(0.69);
    expect(calculateEurCentDiscount(119, 99).finalEur).toBe(1.19);
    expect(calculateEurCentDiscount(199, 99).finalEur).toBe(1.99);

    const activeCoupon = {
      id: "coupon-99",
      code: "SHAPE99TEST",
      discount_percent: 99,
      is_active: true,
      is_test_only: true,
      allowed_emails: ["founder@shaperadar.com"],
      expires_at: "2099-01-01T00:00:00Z",
      max_total_uses: 5,
      current_uses: 0,
      single_use_per_user: true,
      recurring_first_payment_only: true
    };

    let currentCoupon = { ...activeCoupon };
    let priorRedemption: { id: string; status: string } | null = null;

    dbMock.fromTable = (table: string) => {
      if (table === "billing_coupons") {
        return {
          select: () => ({
            eq: () => ({ maybeSingle: async () => ({ data: currentCoupon, error: null }) })
          })
        };
      }
      return {
        select: () => ({
          eq: () => ({
            eq: () => ({
              in: () => ({ maybeSingle: async () => ({ data: priorRedemption, error: null }) })
            })
          })
        })
      };
    };

    // Unauthorized email gets generic invalid
    const unauth = await previewCouponForUser({
      code: "SHAPE99TEST",
      userId: "user-random",
      userEmail: "random@example.com",
      planId: "plan_6_month",
      paymentMethod: "multibanco"
    });
    expect(unauth.valid).toBe(false);
    if (!unauth.valid) expect(unauth.errorCode).toBe("INVALID_COUPON");

    // Authorized user on €29 (€0.29) or €69 (€0.69) is blocked below €1.00 minimum with valid plan suggestions
    const belowMin = await previewCouponForUser({
      code: "shape99test",
      userId: "founder-1",
      userEmail: "FOUNDER@shaperadar.com",
      planId: "plan_1_month",
      paymentMethod: "mbway"
    });
    expect(belowMin.valid).toBe(false);
    if (!belowMin.valid) {
      expect(belowMin.errorCode).toBe("BELOW_MINIMUM");
      expect(belowMin.finalAmount).toBe(0.29);
      expect(belowMin.alternatives?.map((a) => a.planId)).toEqual(["plan_6_month", "plan_12_month"]);
    }

    // Valid on 6-month (€119 -> €1.19) and 12-month (€199 -> €1.99)
    const valid6m = await previewCouponForUser({
      code: "SHAPE99TEST",
      userId: "founder-1",
      userEmail: "founder@shaperadar.com",
      planId: "plan_6_month",
      paymentMethod: "multibanco"
    });
    expect(valid6m.valid).toBe(true);
    if (valid6m.valid) {
      expect(valid6m.originalAmount).toBe(119);
      expect(valid6m.discountAmount).toBe(117.81);
      expect(valid6m.finalAmount).toBe(1.19);
    }

    // Already redeemed / reserved single-use per user
    priorRedemption = { id: "red-1", status: "redeemed" };
    const dup = await previewCouponForUser({
      code: "SHAPE99TEST",
      userId: "founder-1",
      userEmail: "founder@shaperadar.com",
      planId: "plan_12_month",
      paymentMethod: "multibanco"
    });
    expect(dup.valid).toBe(false);
    if (!dup.valid) expect(dup.errorCode).toBe("ALREADY_USED");
    priorRedemption = null;

    // Expired & usage limit reached checks
    currentCoupon = { ...activeCoupon, expires_at: "2020-01-01T00:00:00Z" };
    const expired = await previewCouponForUser({
      code: "SHAPE99TEST",
      userId: "founder-1",
      userEmail: "founder@shaperadar.com",
      planId: "plan_6_month",
      paymentMethod: "multibanco"
    });
    expect(expired.valid).toBe(false);
    if (!expired.valid) expect(expired.errorCode).toBe("COUPON_EXPIRED");

    currentCoupon = { ...activeCoupon, max_total_uses: 1, current_uses: 1 };
    const maxed = await previewCouponForUser({
      code: "SHAPE99TEST",
      userId: "founder-1",
      userEmail: "founder@shaperadar.com",
      planId: "plan_6_month",
      paymentMethod: "multibanco"
    });
    expect(maxed.valid).toBe(false);
    if (!maxed.valid) expect(maxed.errorCode).toBe("USAGE_LIMIT_REACHED");

    // 100% full-access open coupon reduces total due to €0.00 and bypasses €1 minimum
    expect(calculateEurCentDiscount(29, 100).finalEur).toBe(0);
    currentCoupon = {
      ...activeCoupon,
      code: "VIP100",
      discount_percent: 100,
      is_test_only: false,
      allowed_emails: []
    };
    const free100 = await previewCouponForUser({
      code: "VIP100",
      userId: "member-99",
      userEmail: "member99@example.com",
      planId: "plan_1_month",
      paymentMethod: "mbway"
    });
    expect(free100.valid).toBe(true);
    if (free100.valid) {
      expect(free100.discountPercent).toBe(100);
      expect(free100.finalAmount).toBe(0);
    }
  });

  it("enforces admin RBAC and counts strictly active recurring subscriptions in MRR", async () => {
    // 1. Unauthenticated -> 401
    dbMock.authUser = null;
    const unauthOps = await getAdminOperations(new NextRequest("https://example.com/api/admin/operations"));
    expect(unauthOps.status).toBe(401);

    // 2. Non-admin member -> 403
    dbMock.authUser = { id: "member-1", email: "member@example.com" };
    dbMock.fromTable = () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { role: "member", email: "member@example.com" } }) }) })
    });
    const forbiddenOps = await getAdminOperations(new NextRequest("https://example.com/api/admin/operations"));
    expect(forbiddenOps.status).toBe(403);

    // 3. Admin MRR strictly excludes one-time memberships and pending payments
    dbMock.authUser = { id: "admin-1", email: "admin@shaperadar.com" };
    dbMock.fromTable = (table: string) => {
      if (table === "profiles") {
        return {
          select: (cols: string) =>
            cols.includes("role")
              ? { eq: () => ({ maybeSingle: async () => ({ data: { role: "admin", email: "admin@shaperadar.com" } }) }) }
              : Promise.resolve({
                  data: [{ id: "u1", email: "u1@example.com", full_name: "U1", membership_status: "active" }]
                })
        };
      }
      if (table === "eupago_purchases") {
        return {
          select: () => ({
            order: () => ({
              limit: async () => ({
                data: [
                  { id: "p1", user_id: "u1", status: "paid", amount: 119 },
                  { id: "p2", user_id: "u1", status: "pending", amount: 69 }
                ]
              })
            })
          })
        };
      }
      if (table === "subscriptions") {
        return {
          select: () => ({
            order: () => ({
              limit: async () => ({
                data: [
                  {
                    id: "s1",
                    user_id: "u1",
                    status: "active",
                    is_sandbox: false,
                    billing_mode: "one_time",
                    tier_months: 6,
                    last_payment_amount: 119,
                    current_period_end: "2099-01-01T00:00:00Z"
                  },
                  {
                    id: "s2",
                    user_id: "u1",
                    status: "active",
                    is_sandbox: false,
                    billing_mode: "recurring",
                    tier_months: 1,
                    last_payment_amount: 29,
                    current_period_end: "2099-01-01T00:00:00Z"
                  }
                ]
              })
            })
          })
        };
      }
      if (table === "billing_coupons") {
        return { select: () => ({ order: async () => ({ data: [] }) }) };
      }
      return { select: () => ({ order: () => ({ limit: async () => ({ data: [] }) }) }) };
    };

    const adminRes = await getAdminPayments(new NextRequest("https://example.com/api/admin/payments"));
    expect(adminRes.status).toBe(200);
    const body = await adminRes.json();
    expect(body.metrics.totalRevenueEur).toBe(119);
    expect(body.metrics.mrrEur).toBe(29);
    expect(body.metrics.activeOneTimeMemberships).toBe(1);
    expect(body.metrics.activeRecurringSubscriptions).toBe(1);
  });
});
