import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedSupabaseUser, getSupabaseAdminClient } from "@/lib/billing/sandboxSecurity";
import { revokeEupagoSubscriptionOAuth } from "@/lib/billing/eupagoClient";
import { sendTransactionalEmail } from "@/lib/email/resendClient";
import { getBillingLifecycleEmailHtml } from "@/lib/email/templates";

const CancelSchema = z.object({
  immediate: z.boolean().optional().default(false),
  reason: z.string().max(300).optional()
});

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedSupabaseUser(req);
  if (!user || !user.email) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const parsed = CancelSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid cancellation payload." }, { status: 400 });
  }

  const db = getSupabaseAdminClient();
  if (!db) {
    return NextResponse.json({ error: "Billing database unavailable." }, { status: 503 });
  }

  const { data: sub, error: subErr } = await db
    .from("subscriptions")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (subErr) return NextResponse.json({ error: "Could not read subscription." }, { status: 503 });
  if (!sub || sub.status === "canceled") {
    return NextResponse.json({ error: "No active subscription found to cancel." }, { status: 404 });
  }

  const nowIso = new Date().toISOString();
  let providerRevoked = false;
  let providerRevokeNote: string | undefined;

  if (sub.provider === "eupago" && sub.eupago_subscription_id) {
    const revokeRes = await revokeEupagoSubscriptionOAuth(sub.eupago_subscription_id);
    providerRevoked = revokeRes.revoked;
    providerRevokeNote = revokeRes.reason;
  }

  const immediate = parsed.data.immediate;
  const reason = parsed.data.reason?.trim() || "Cancelled by member from billing dashboard.";

  const subUpdate: Record<string, unknown> = immediate
    ? {
        status: "canceled",
        cancel_at_period_end: false,
        canceled_at: nowIso,
        next_billing_at: null,
        current_period_end: nowIso,
        updated_at: nowIso
      }
    : {
        cancel_at_period_end: true,
        canceled_at: nowIso,
        next_billing_at: null,
        updated_at: nowIso
      };

  const { error: updateErr } = await db
    .from("subscriptions")
    .update(subUpdate)
    .eq("id", sub.id)
    .eq("user_id", user.id);

  if (updateErr) {
    return NextResponse.json({ error: "Failed to update subscription cancellation." }, { status: 500 });
  }

  if (immediate) {
    await db
      .from("profiles")
      .update({ membership_status: "cancelled", updated_at: nowIso })
      .eq("id", user.id);
  }

  await db.from("subscription_history").insert({
    user_id: user.id,
    subscription_id: sub.id,
    provider: sub.provider || "eupago",
    event_type: immediate ? "canceled" : "cancel_scheduled",
    plan_id: sub.plan_id,
    tier_months: sub.tier_months,
    billing_mode: sub.billing_mode || "one_time",
    notes: providerRevokeNote ? `${reason} (${providerRevokeNote})` : reason,
    metadata_json: { immediate, providerRevoked }
  });

  const endStr = sub.current_period_end && !immediate
    ? new Date(sub.current_period_end).toLocaleDateString("en-GB")
    : new Date().toLocaleDateString("en-GB");

  await db.from("member_notifications").insert({
    user_id: user.id,
    type: "subscription_canceled",
    title: immediate ? "Subscription Cancelled" : "Auto-Renewal Cancelled",
    body: immediate
      ? "Your ShapeRadar subscription was cancelled. Historical workout logs and progress remain preserved."
      : `Auto-renewal was turned off. Your paid access remains active until ${endStr}.`,
    action_url: "/app/billing",
    dedupe_key: `sub_cancel:${sub.id}:${nowIso.slice(0, 16)}`
  });

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin;
  await sendTransactionalEmail({
    to: user.email,
    subject: "Shape Radar — Subscription Cancellation Confirmation",
    html: getBillingLifecycleEmailHtml({
      athleteEmail: user.email,
      heading: immediate ? "Subscription Cancelled" : "Cancellation Scheduled",
      summary: immediate
        ? "Your subscription has been cancelled cleanly. Your workout history and profile answers remain safely preserved."
        : `Future automatic renewals have been disabled. You will keep full access until ${endStr}.`,
      planTitle: sub.tier_months === 12 ? "Yearly Membership" : `${sub.tier_months}-Month Membership`,
      effectiveDate: endStr,
      ctaLabel: "View Billing Details",
      ctaUrl: `${appUrl}/app/billing`
    })
  }).catch(() => undefined);

  return NextResponse.json({
    ok: true,
    immediate,
    providerRevoked,
    cancelAtPeriodEnd: !immediate,
    activeThrough: immediate ? nowIso : sub.current_period_end
  });
}
