import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST as checkoutPost } from "@/app/api/billing/checkout/route";
import { POST as cancelPost } from "@/app/api/billing/eupago/subscription/cancel/route";
import { POST as cronPost } from "@/app/api/billing/eupago/cron/route";
import { GET as adminPaymentsGet } from "@/app/api/admin/payments/route";
import { GET as notifyGet } from "@/app/api/billing/eupago/notify/route";

const mockState = vi.hoisted(() => ({
  authUser: { id: "user-123", email: "member@shaperadar.com" } as { id: string; email: string } | null,
  profileRole: "customer" as "customer" | "admin",
  subscriptionRow: null as Record<string, unknown> | null,
  purchaseRow: null as Record<string, unknown> | null,
  dueSubs: [] as Record<string, unknown>[],
  expiredSubs: [] as Record<string, unknown>[],
  upcomingSubs: [] as Record<string, unknown>[],
  rpcCalls: [] as Array<{ fn: string; args: Record<string, unknown> }>,
  inserts: [] as Array<{ table: string; payload: unknown }>,
  updates: [] as Array<{ table: string; payload: unknown }>
}));

vi.mock("@/lib/billing/sandboxSecurity", () => ({
  getAuthenticatedSupabaseUser: async () => mockState.authUser,
  isSandboxAllowed: () => ({ allowed: true }),
  getSupabaseAdminClient: () => ({
    rpc: async (fn: string, args: Record<string, unknown>) => {
      mockState.rpcCalls.push({ fn, args });
      return { error: null };
    },
    from: (table: string) => {
      const chain: Record<string, any> = {
        select: () => chain,
        eq: () => chain,
        not: () => chain,
        gt: () => chain,
        lte: () => chain,
        or: () => chain,
        order: () => chain,
        limit: async () => {
          if (table === "eupago_purchases") return { data: mockState.purchaseRow ? [mockState.purchaseRow] : [], error: null };
          if (table === "subscriptions") return { data: mockState.subscriptionRow ? [mockState.subscriptionRow] : [], error: null };
          return { data: [], error: null };
        },
        maybeSingle: async () => {
          if (table === "profiles") {
            return { data: { role: mockState.profileRole, email: mockState.authUser?.email || "" }, error: null };
          }
          if (table === "subscriptions") return { data: mockState.subscriptionRow, error: null };
          if (table === "eupago_purchases") return { data: mockState.purchaseRow, error: null };
          return { data: null, error: null };
        },
        insert: (payload: unknown) => {
          mockState.inserts.push({ table, payload });
          return {
            select: () => chain,
            then: (resolve: (v: unknown) => void) => resolve({ error: null })
          };
        },
        update: (payload: unknown) => {
          mockState.updates.push({ table, payload });
          return {
            eq: () => ({
              eq: async () => ({ error: null }),
              then: (resolve: (v: unknown) => void) => resolve({ error: null })
            })
          };
        }
      };
      return chain;
    }
  })
}));

vi.mock("@/lib/email/resendClient", () => ({
  sendTransactionalEmail: vi.fn().mockResolvedValue({ sent: true })
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  mockState.authUser = { id: "user-123", email: "member@shaperadar.com" };
  mockState.profileRole = "customer";
  mockState.subscriptionRow = null;
  mockState.purchaseRow = null;
  mockState.rpcCalls = [];
  mockState.inserts = [];
  mockState.updates = [];
});

describe("Eupago Routes, Security & Lifecycle", () => {
  it("validates server-side plan price & EUR currency on /api/billing/checkout", async () => {
    vi.stubEnv("NEXT_PUBLIC_PAYMENT_PROVIDER", "eupago");
    vi.stubEnv("EUPAGO_API_KEY", "test-api-key");
    vi.stubEnv("EUPAGO_BASE_URL", "https://clientes.eupago.pt");

    const fetchMock = vi.fn().mockResolvedValueOnce(
      Response.json({
        sucesso: true,
        estado: 0,
        entidade: "11249",
        referencia: "777888999"
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    // Rejects USD with Eupago
    const usdReq = new NextRequest("https://www.shaperadar.com/api/billing/checkout", {
      method: "POST",
      body: JSON.stringify({
        planId: "plan_3_month",
        currency: "USD",
        paymentMethod: "multibanco",
        acceptedTerms: true,
        acknowledgedPrivacy: true
      })
    });
    expect((await checkoutPost(usdReq)).status).toBe(400);

    // Enforces server price 69 EUR regardless of extra client fields
    const mbReq = new NextRequest("https://www.shaperadar.com/api/billing/checkout", {
      method: "POST",
      body: JSON.stringify({
        planId: "plan_3_month",
        currency: "EUR",
        amount: 0.01,
        paymentMethod: "multibanco",
        acceptedTerms: true,
        acknowledgedPrivacy: true
      })
    });
    const res = await checkoutPost(mbReq);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.status).toBe("pending");
    expect(json.entity).toBe("11249");
    expect(json.reference).toBe("777888999");

    const sentBody = JSON.parse(String(fetchMock.mock.calls[0][1].body));
    expect(sentBody.valor).toBe(69);
  });

  it("blocks non-admin access to /api/admin/payments and grants admin diagnostics", async () => {
    vi.stubEnv("EUPAGO_API_KEY", "test-api-key");
    vi.stubEnv("EUPAGO_BASE_URL", "https://clientes.eupago.pt");

    mockState.profileRole = "customer";
    const denied = await adminPaymentsGet(new NextRequest("https://www.shaperadar.com/api/admin/payments"));
    expect(denied.status).toBe(403);

    mockState.profileRole = "admin";
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(Response.json({ sucesso: false, estado: -8, resposta: "Referência Inexistente." }))
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ transactionStatus: "Rejected", code: "INVALID_SERVICE" }), { status: 400 })
        )
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ transactionStatus: "Rejected", code: "BAD_REQUEST" }), { status: 400 })
        )
    );
    const ok = await adminPaymentsGet(new NextRequest("https://www.shaperadar.com/api/admin/payments?probe=1"));
    expect(ok.status).toBe(200);
    const body = await ok.json();
    expect(body.diagnostics.apiKeyValid).toBe(true);
    expect(JSON.stringify(body)).not.toContain("test-api-key");
  });

  it("handles customer subscription cancellation cleanly and preserves logs", async () => {
    mockState.subscriptionRow = {
      id: "sub-uuid-1",
      user_id: "user-123",
      provider: "eupago",
      status: "active",
      tier_months: 12,
      plan_id: "plan_yearly_recurring",
      billing_mode: "recurring",
      current_period_end: "2027-12-06T00:00:00Z"
    };

    const res = await cancelPost(
      new NextRequest("https://www.shaperadar.com/api/billing/eupago/subscription/cancel", {
        method: "POST",
        body: JSON.stringify({ immediate: false, reason: "Testing cancel flow" })
      })
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.cancelAtPeriodEnd).toBe(true);
    expect(mockState.inserts.some((i) => i.table === "subscription_history")).toBe(true);
    expect(mockState.inserts.some((i) => i.table === "member_notifications")).toBe(true);
  });

  it("rejects unauthorized cron invocations and executes authorized lifecycle sweeps", async () => {
    vi.stubEnv("EUPAGO_CRON_SECRET", "super-cron-secret-123");
    const unauthorized = await cronPost(
      new NextRequest("https://www.shaperadar.com/api/billing/eupago/cron", {
        method: "POST",
        headers: { Authorization: "Bearer wrong" }
      })
    );
    expect(unauthorized.status).toBe(401);

    const authorized = await cronPost(
      new NextRequest("https://www.shaperadar.com/api/billing/eupago/cron", {
        method: "POST",
        headers: { Authorization: "Bearer super-cron-secret-123" }
      })
    );
    expect(authorized.status).toBe(200);
    const json = await authorized.json();
    expect(json.ok).toBe(true);
    expect(json.reconciliation).toBeDefined();
    expect(json.lifecycle).toBeDefined();
  });

  it("guards Webhook 1.0 trigger against spoofed chave_api and verifies against Eupago server", async () => {
    vi.stubEnv("EUPAGO_API_KEY", "test-api-key");
    vi.stubEnv("EUPAGO_ALLOW_WEBHOOK_V1_TRIGGER", "true");

    const purchaseId = "018fbde4-1d81-4f81-9c59-bdcecb00f04d";
    const spoofed = await notifyGet(
      new NextRequest(
        `https://www.shaperadar.com/api/billing/eupago/notify?chave_api=wrong&identificador=${purchaseId}&referencia=123456&valor=29.00`
      )
    );
    expect(spoofed.status).toBe(401);

    mockState.purchaseRow = {
      id: purchaseId,
      user_id: "user-123",
      plan_id: "plan_1_month",
      tier_months: 1,
      amount: 29,
      currency: "EUR",
      payment_method: "multibanco",
      billing_mode: "one_time",
      status: "pending",
      provider_reference: "123456",
      entity: "11249"
    };

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(
        Response.json({
          sucesso: true,
          estado: 0,
          referencia: "123456",
          entidade: "11249",
          identificador: purchaseId,
          estado_referencia: "paga"
        })
      )
    );

    const validTrigger = await notifyGet(
      new NextRequest(
        `https://www.shaperadar.com/api/billing/eupago/notify?chave_api=test-api-key&identificador=${purchaseId}&referencia=123456&valor=29.00&transacao=987654`
      )
    );
    expect(validTrigger.status).toBe(200);
    expect(mockState.rpcCalls[0]?.fn).toBe("apply_eupago_payment");
    expect(mockState.rpcCalls[0]?.args?.p_verified_via).toBe("webhook_v1_verified");
  });
});
