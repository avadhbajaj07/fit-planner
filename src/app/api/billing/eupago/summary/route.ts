import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSupabaseUser, getSupabaseAdminClient } from "@/lib/billing/sandboxSecurity";
import { probeEupagoChannelStatus } from "@/lib/billing/eupagoClient";
import { ALL_MEMBERSHIP_PLANS } from "@/lib/billing/plans";

export async function GET(req: NextRequest) {
  const user = await getAuthenticatedSupabaseUser(req);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const db = getSupabaseAdminClient();
  if (!db) {
    return NextResponse.json({ error: "Billing database unavailable." }, { status: 503 });
  }

  const [
    { data: subscription },
    { data: purchases },
    { data: history },
    diagnostics
  ] = await Promise.all([
    db.from("subscriptions").select("*").eq("user_id", user.id).maybeSingle(),
    db
      .from("eupago_purchases")
      .select(
        "id, plan_id, tier_months, amount, original_amount, discount_amount, coupon_code, is_test_transaction, currency, payment_method, purchase_type, billing_mode, status, provider_reference, entity, expires_at, paid_at, verified_via, failure_reason, payment_instructions_json, created_at"
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(30),
    db
      .from("subscription_history")
      .select("id, event_type, plan_id, tier_months, billing_mode, amount, currency, notes, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(30),
    probeEupagoChannelStatus()
  ]);

  return NextResponse.json(
    {
      subscription: subscription || null,
      purchases: purchases || [],
      history: history || [],
      plans: ALL_MEMBERSHIP_PLANS,
      channelCapabilities: {
        configured: diagnostics.configured,
        mode: diagnostics.mode,
        multibanco: diagnostics.methods.multibanco,
        mbway: diagnostics.methods.mbway,
        cardOneTime: diagnostics.methods.cardOneTime,
        recurringSubscription: diagnostics.methods.recurringSubscription
      }
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
