import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedSupabaseUser, getSupabaseAdminClient } from "@/lib/billing/sandboxSecurity";
import { probeEupagoChannelStatus, revokeEupagoSubscriptionOAuth } from "@/lib/billing/eupagoClient";
import {
  processRecurringRenewalsAndExpiries,
  reconcileAllPendingPurchases,
  verifyAndApplyPurchase
} from "@/lib/billing/eupagoReconciliation";

async function verifyAdminOnly(req: NextRequest) {
  const user = await getAuthenticatedSupabaseUser(req);
  if (!user) return { error: "Authentication required.", status: 401 as const };

  const admin = getSupabaseAdminClient();
  if (!admin) return { error: "Server billing database unconfigured.", status: 500 as const };

  const { data: profile } = await admin
    .from("profiles")
    .select("role, email")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || profile.role !== "admin") {
    return { error: "Forbidden: administrator role required.", status: 403 as const };
  }

  return { user, profile, admin };
}

export async function GET(req: NextRequest) {
  const auth = await verifyAdminOnly(req);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { admin } = auth;
  const forceProbe = req.nextUrl.searchParams.get("probe") === "1";

  const [
    { data: purchases },
    { data: subscriptions },
    { data: history },
    { data: profiles },
    { data: coupons },
    { data: redemptions },
    diagnostics
  ] = await Promise.all([
    admin
      .from("eupago_purchases")
      .select(
        "id, user_id, plan_id, tier_months, amount, original_amount, discount_amount, coupon_code, is_test_transaction, currency, payment_method, purchase_type, billing_mode, status, provider_reference, provider_transaction_id, entity, paid_trid, verified_via, failure_reason, expires_at, paid_at, last_reconciled_at, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(100),
    admin
      .from("subscriptions")
      .select(
        "id, user_id, provider, is_sandbox, status, tier_months, plan_id, billing_mode, periodicity, eupago_subscription_id, cancel_at_period_end, next_billing_at, current_period_start, current_period_end, last_payment_at, last_payment_amount, failed_payment_count, last_failure_reason, updated_at"
      )
      .order("updated_at", { ascending: false })
      .limit(100),
    admin
      .from("subscription_history")
      .select("id, user_id, provider, event_type, plan_id, tier_months, billing_mode, amount, currency, notes, created_at")
      .order("created_at", { ascending: false })
      .limit(50),
    admin.from("profiles").select("id, email, full_name, membership_status"),
    admin.from("billing_coupons").select("*").order("created_at", { ascending: false }),
    admin
      .from("coupon_redemptions")
      .select("id, coupon_id, user_id, purchase_id, status, original_cents, discount_cents, final_cents, created_at, redeemed_at")
      .order("created_at", { ascending: false })
      .limit(50),
    probeEupagoChannelStatus(forceProbe)
  ]);

  const profileMap = new Map(
    (profiles || []).map((p) => [p.id, { email: p.email, fullName: p.full_name, membershipStatus: p.membership_status }])
  );

  const enrichedPurchases = (purchases || []).map((tx) => ({
    ...tx,
    customerEmail: profileMap.get(tx.user_id)?.email || "Unknown",
    customerName: profileMap.get(tx.user_id)?.fullName || "Member"
  }));

  const enrichedSubscriptions = (subscriptions || []).map((sub) => ({
    ...sub,
    customerEmail: profileMap.get(sub.user_id)?.email || "Unknown",
    customerName: profileMap.get(sub.user_id)?.fullName || "Member"
  }));

  const enrichedRedemptions = (redemptions || []).map((r) => ({
    ...r,
    customerEmail: profileMap.get(r.user_id)?.email || "Unknown"
  }));

  const paidRows = (purchases || []).filter((p) => p.status === "paid");
  const pendingRows = (purchases || []).filter((p) => p.status === "pending");
  const failedRows = (purchases || []).filter((p) => p.status === "failed" || p.status === "expired");

  const nowMs = Date.now();
  const activeSubs = (subscriptions || []).filter(
    (s) =>
      s.status === "active" &&
      !s.is_sandbox &&
      (!s.current_period_end || new Date(s.current_period_end).getTime() > nowMs)
  );
  const expiredSubs = (subscriptions || []).filter(
    (s) =>
      !s.is_sandbox &&
      (s.status === "past_due" ||
        s.status === "canceled" ||
        (s.current_period_end && new Date(s.current_period_end).getTime() <= nowMs))
  );

  // Strictly count ONLY active RECURRING subscriptions in MRR — NEVER pending payments or one-time sales
  const mrrEur = activeSubs
    .filter((sub) => sub.billing_mode === "recurring")
    .reduce((acc, sub) => {
      const amount = Number(sub.last_payment_amount || (sub.tier_months === 12 ? 199 : 29));
      return acc + amount / Math.max(1, sub.tier_months || 1);
    }, 0);

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin;

  return NextResponse.json(
    {
      metrics: {
        totalRevenueEur: Number(paidRows.reduce((s, r) => s + Number(r.amount || 0), 0).toFixed(2)),
        mrrEur: Number(mrrEur.toFixed(2)),
        activeSubscriptions: activeSubs.length,
        activeRecurringSubscriptions: activeSubs.filter((s) => s.billing_mode === "recurring").length,
        activeOneTimeMemberships: activeSubs.filter((s) => s.billing_mode !== "recurring").length,
        pendingPaymentsCount: pendingRows.length,
        pendingPaymentsAmountEur: Number(pendingRows.reduce((s, r) => s + Number(r.amount || 0), 0).toFixed(2)),
        failedPaymentsCount: failedRows.length,
        expiredMembershipsCount: expiredSubs.length
      },
      diagnostics: {
        ...diagnostics,
        webhookEndpointUrl: `${appUrl}/api/billing/eupago/notify`
      },
      purchases: enrichedPurchases,
      subscriptions: enrichedSubscriptions,
      history: history || [],
      coupons: coupons || [],
      redemptions: enrichedRedemptions
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

const AdminActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("reconcile_purchase"), purchaseId: z.string().uuid() }),
  z.object({ action: z.literal("reconcile_all_pending") }),
  z.object({ action: z.literal("run_renewal_sweep") }),
  z.object({ action: z.literal("probe_channel") }),
  z.object({
    action: z.literal("admin_cancel_subscription"),
    subscriptionId: z.string().uuid(),
    immediate: z.boolean().default(true),
    reason: z.string().max(300).optional()
  }),
  z.object({
    action: z.literal("update_coupon"),
    code: z.string().min(2).max(64),
    isActive: z.boolean(),
    isTestOnly: z.boolean().optional(),
    discountPercent: z.number().int().min(1).max(100).optional(),
    allowedEmails: z.array(z.string().email()).max(50),
    maxTotalUses: z.number().int().min(1).max(100000).nullable().optional(),
    expiresAt: z.string().datetime().nullable().optional(),
    singleUsePerUser: z.boolean().optional(),
    disableAfterVerifiedPayment: z.boolean().default(true)
  }),
  z.object({
    action: z.literal("create_coupon"),
    code: z.string().min(3).max(64).regex(/^[A-Za-z0-9_-]+$/),
    discountPercent: z.number().int().min(1).max(100),
    isActive: z.boolean().default(true),
    isTestOnly: z.boolean().default(false),
    allowedEmails: z.array(z.string().email()).max(50).default([]),
    maxTotalUses: z.number().int().min(1).max(100000).nullable().default(100),
    expiresAt: z.string().datetime().nullable().optional(),
    singleUsePerUser: z.boolean().default(true),
    disableAfterVerifiedPayment: z.boolean().default(false)
  })
]);

export async function POST(req: NextRequest) {
  const auth = await verifyAdminOnly(req);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { admin, user } = auth;

  const parsed = AdminActionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid admin payment action.", details: parsed.error.format() }, { status: 400 });
  }

  const data = parsed.data;

  if (data.action === "reconcile_purchase") {
    const res = await verifyAndApplyPurchase(data.purchaseId, { source: "admin_reconcile" });
    await admin.from("audit_events").insert({
      actor_id: user.id,
      event_type: "admin_payment_reconcile",
      entity_type: "eupago_purchase",
      entity_id: data.purchaseId,
      metadata_json: { outcome: res.outcome }
    });
    return NextResponse.json({ ok: true, result: res });
  }

  if (data.action === "reconcile_all_pending") {
    const summary = await reconcileAllPendingPurchases(100);
    await admin.from("audit_events").insert({
      actor_id: user.id,
      event_type: "admin_bulk_reconcile",
      entity_type: "eupago_purchases",
      metadata_json: summary
    });
    return NextResponse.json({ ok: true, summary });
  }

  if (data.action === "run_renewal_sweep") {
    const summary = await processRecurringRenewalsAndExpiries();
    await admin.from("audit_events").insert({
      actor_id: user.id,
      event_type: "admin_renewal_sweep",
      entity_type: "subscriptions",
      metadata_json: summary
    });
    return NextResponse.json({ ok: true, summary });
  }

  if (data.action === "admin_cancel_subscription") {
    const { data: sub } = await admin
      .from("subscriptions")
      .select("*")
      .eq("id", data.subscriptionId)
      .maybeSingle();

    if (!sub) {
      return NextResponse.json({ error: "Subscription not found." }, { status: 404 });
    }

    const nowIso = new Date().toISOString();
    if (sub.provider === "eupago" && sub.eupago_subscription_id) {
      await revokeEupagoSubscriptionOAuth(sub.eupago_subscription_id).catch(() => undefined);
    }

    await admin
      .from("subscriptions")
      .update({
        status: data.immediate ? "canceled" : sub.status,
        cancel_at_period_end: !data.immediate,
        canceled_at: nowIso,
        next_billing_at: null,
        current_period_end: data.immediate ? nowIso : sub.current_period_end,
        updated_at: nowIso
      })
      .eq("id", sub.id);

    if (data.immediate) {
      await admin.from("profiles").update({ membership_status: "cancelled", updated_at: nowIso }).eq("id", sub.user_id);
    }

    await admin.from("subscription_history").insert({
      user_id: sub.user_id,
      subscription_id: sub.id,
      provider: sub.provider || "eupago",
      event_type: data.immediate ? "canceled" : "cancel_scheduled",
      plan_id: sub.plan_id,
      tier_months: sub.tier_months,
      billing_mode: sub.billing_mode || "one_time",
      notes: data.reason || "Cancelled by administrator."
    });

    await admin.from("audit_events").insert({
      user_id: sub.user_id,
      actor_id: user.id,
      event_type: "admin_subscription_cancelled",
      entity_type: "subscription",
      entity_id: sub.id,
      metadata_json: { immediate: data.immediate }
    });

    return NextResponse.json({ ok: true });
  }

  if (data.action === "update_coupon") {
    const normalizedCode = data.code.trim().toUpperCase();
    const cleanedEmails = [...new Set(data.allowedEmails.map((e) => e.trim().toLowerCase()))];

    const patch: Record<string, unknown> = {
      is_active: data.isActive,
      allowed_emails: cleanedEmails,
      max_total_uses: data.maxTotalUses ?? null,
      expires_at: data.expiresAt ?? null,
      disable_after_verified_payment: data.disableAfterVerifiedPayment,
      updated_at: new Date().toISOString()
    };
    if (typeof data.isTestOnly === "boolean") patch.is_test_only = data.isTestOnly;
    if (typeof data.discountPercent === "number") patch.discount_percent = data.discountPercent;
    if (typeof data.singleUsePerUser === "boolean") patch.single_use_per_user = data.singleUsePerUser;

    const { error: upErr } = await admin
      .from("billing_coupons")
      .update(patch)
      .eq("code", normalizedCode);

    if (upErr) {
      return NextResponse.json({ error: "Failed to update coupon: " + upErr.message }, { status: 500 });
    }

    await admin.from("audit_events").insert({
      actor_id: user.id,
      event_type: "admin_coupon_updated",
      entity_type: "billing_coupon",
      entity_id: normalizedCode,
      metadata_json: {
        isActive: data.isActive,
        allowlistedCount: cleanedEmails.length,
        maxTotalUses: data.maxTotalUses ?? null
      }
    });

    return NextResponse.json({ ok: true });
  }

  if (data.action === "create_coupon") {
    const normalizedCode = data.code.trim().toUpperCase();
    const cleanedEmails = [...new Set(data.allowedEmails.map((e) => e.trim().toLowerCase()))];

    const { error: insErr } = await admin.from("billing_coupons").insert({
      code: normalizedCode,
      discount_percent: data.discountPercent,
      is_active: data.isActive,
      is_test_only: data.isTestOnly,
      allowed_emails: cleanedEmails,
      max_total_uses: data.maxTotalUses,
      expires_at: data.expiresAt ?? null,
      single_use_per_user: data.singleUsePerUser,
      recurring_first_payment_only: true,
      disable_after_verified_payment: data.disableAfterVerifiedPayment,
      created_by: user.id
    });

    if (insErr) {
      return NextResponse.json({ error: "Failed to create coupon: " + insErr.message }, { status: 400 });
    }

    await admin.from("audit_events").insert({
      actor_id: user.id,
      event_type: "admin_coupon_created",
      entity_type: "billing_coupon",
      entity_id: normalizedCode,
      metadata_json: {
        discountPercent: data.discountPercent,
        isActive: data.isActive,
        isTestOnly: data.isTestOnly,
        maxTotalUses: data.maxTotalUses
      }
    });

    return NextResponse.json({ ok: true, code: normalizedCode });
  }

  const diagnostics = await probeEupagoChannelStatus(true);
  return NextResponse.json({ ok: true, diagnostics });
}
