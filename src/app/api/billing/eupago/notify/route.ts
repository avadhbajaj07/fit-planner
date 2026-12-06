import { createDecipheriv, createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getEupagoConfig, safeTimingEqual } from "@/lib/billing/eupagoClient";
import { verifyAndApplyPurchase } from "@/lib/billing/eupagoReconciliation";
import { getSupabaseAdminClient } from "@/lib/billing/sandboxSecurity";

type EupagoTransaction = {
  identifier?: unknown;
  reference?: unknown;
  trid?: unknown;
  status?: unknown;
  amount?: { value?: unknown; currency?: unknown };
};

function validWebhookKey(key: string | undefined): key is string {
  return !!key?.trim() && key.trim().toUpperCase() !== "NA";
}

function signedPayload(rawBody: string, signature: string | null, iv: string | null, key: string) {
  if (!signature || rawBody.length > 65_536) return null;
  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return null;
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const envelope = body as Record<string, unknown>;
  const encrypted = typeof envelope.data === "string";
  const signed = encrypted ? (envelope.data as string) : rawBody;
  const expected = createHmac("sha256", key).update(signed).digest();
  const received = Buffer.from(signature, "base64");
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) return null;
  if (!encrypted) return envelope;
  if (!iv) return null;
  try {
    const ivBytes = Buffer.from(iv, "base64");
    if (ivBytes.length !== 16) return null;
    const keyBytes = Buffer.alloc(32);
    Buffer.from(key).copy(keyBytes, 0, 0, 32);
    const decipher = createDecipheriv("aes-256-cbc", keyBytes, ivBytes);
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(envelope.data as string, "base64")),
      decipher.final()
    ]).toString("utf8");
    const result = JSON.parse(decrypted);
    return result && typeof result === "object" && !Array.isArray(result)
      ? (result as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/**
 * Webhook 1.0 (GET) is rejected whenever Webhook 2.0 is active.
 * In initial API-key-only setups where EUPAGO_ALLOW_WEBHOOK_V1_TRIGGER="true"
 * and no EUPAGO_WEBHOOK_KEY exists yet, GET ONLY acts as a notification trigger
 * after validating chave_api and STILL requires server-side Eupago API verification
 * (/clientes/rest_api/multibanco/info) before touching any subscription.
 */
export async function GET(req?: NextRequest) {
  const cfg = getEupagoConfig();
  if (cfg.webhookV2Configured || !cfg.allowWebhookV1Trigger || !req || !cfg.apiKey) {
    return NextResponse.json(
      { error: "Configure signed Eupago Webhook 2.0 POST notifications." },
      { status: 405 }
    );
  }

  const sp = req.nextUrl.searchParams;
  const chaveApi = sp.get("chave_api") ?? "";
  const purchaseId = sp.get("identificador") ?? "";
  const reference = sp.get("referencia") ?? "";
  const trid = sp.get("transacao") ?? "";
  const valor = Number(sp.get("valor"));

  if (
    !chaveApi ||
    !safeTimingEqual(chaveApi, cfg.apiKey) ||
    !/^[0-9a-f-]{36}$/i.test(purchaseId) ||
    !reference ||
    !Number.isFinite(valor) ||
    valor <= 0
  ) {
    return NextResponse.json({ error: "Invalid Webhook 1.0 notification parameters." }, { status: 401 });
  }

  const db = getSupabaseAdminClient();
  if (!db) return NextResponse.json({ error: "Billing database unavailable." }, { status: 503 });

  const { data: purchase } = await db
    .from("eupago_purchases")
    .select("id, provider_reference, amount, status")
    .eq("id", purchaseId)
    .maybeSingle();

  if (
    !purchase ||
    String(purchase.provider_reference) !== reference ||
    Math.abs(Number(purchase.amount) - valor) > 0.009
  ) {
    return NextResponse.json({ error: "Notification does not match a purchase." }, { status: 422 });
  }

  const result = await verifyAndApplyPurchase(purchaseId, {
    trid,
    source: "webhook_v1_verified"
  });

  if (result.outcome === "unavailable") {
    return NextResponse.json({ error: result.message }, { status: 503 });
  }
  if (result.outcome === "mismatch") {
    return NextResponse.json({ error: result.message }, { status: 422 });
  }

  return NextResponse.json({
    received: true,
    duplicate: result.outcome === "already_paid",
    outcome: result.outcome
  });
}

export async function POST(req: NextRequest) {
  const key = process.env.EUPAGO_WEBHOOK_KEY;
  if (!validWebhookKey(key)) {
    return NextResponse.json({ error: "Webhook signing key is not configured." }, { status: 503 });
  }

  const payload = signedPayload(
    await req.text(),
    req.headers.get("x-signature"),
    req.headers.get("x-initialization-vector"),
    key
  );
  if (!payload) {
    return NextResponse.json({ error: "Invalid webhook signature or payload." }, { status: 401 });
  }

  const tx = (payload.transaction ?? payload.transactions) as EupagoTransaction | undefined;
  if (!tx || typeof tx !== "object" || Array.isArray(tx)) {
    return NextResponse.json({ error: "Invalid transaction." }, { status: 400 });
  }

  const statusUpper = String(tx.status ?? "").toUpperCase();
  const purchaseId = String(tx.identifier ?? "");
  const reference = String(tx.reference ?? "");
  const trid = String(tx.trid ?? "");
  const amount = Number(tx.amount?.value);

  if (statusUpper !== "PAID") {
    if (/^[0-9a-f-]{36}$/i.test(purchaseId) && ["CANCELED", "CANCELLED", "ERROR", "EXPIRED"].includes(statusUpper)) {
      await verifyAndApplyPurchase(purchaseId, {
        trid,
        webhookStatus: statusUpper,
        source: "webhook_v2"
      }).catch(() => undefined);
    }
    return NextResponse.json({ received: true, paymentApplied: false });
  }

  if (
    !/^[0-9a-f-]{36}$/i.test(purchaseId) ||
    !/^\d{1,30}$/.test(trid) ||
    !reference ||
    tx.amount?.currency !== "EUR" ||
    !Number.isFinite(amount) ||
    amount <= 0
  ) {
    return NextResponse.json({ error: "Invalid payment details." }, { status: 400 });
  }

  const db = getSupabaseAdminClient();
  if (!db) return NextResponse.json({ error: "Billing database unavailable." }, { status: 503 });

  const { data: purchase, error: lookupError } = await db
    .from("eupago_purchases")
    .select("id, provider_reference, amount, status")
    .eq("id", purchaseId)
    .maybeSingle();

  if (lookupError) return NextResponse.json({ error: "Purchase lookup failed." }, { status: 503 });
  if (
    !purchase ||
    String(purchase.provider_reference) !== reference ||
    Math.abs(Number(purchase.amount) - amount) > 0.009
  ) {
    return NextResponse.json({ error: "Notification does not match a purchase." }, { status: 422 });
  }
  if (purchase.status === "paid") {
    return NextResponse.json({ received: true, duplicate: true });
  }

  try {
    const result = await verifyAndApplyPurchase(purchaseId, {
      trid,
      webhookStatus: statusUpper,
      source: "webhook_v2"
    });

    if (result.outcome === "mismatch") {
      return NextResponse.json({ error: "Provider transaction does not match." }, { status: 422 });
    }
    if (result.outcome === "unavailable" || result.outcome === "not_found" || result.outcome === "pending") {
      return NextResponse.json({ error: "Payment could not be independently verified." }, { status: 503 });
    }
    return NextResponse.json({ received: true, duplicate: result.outcome === "already_paid" });
  } catch {
    return NextResponse.json({ error: "Provider verification unavailable." }, { status: 503 });
  }
}
