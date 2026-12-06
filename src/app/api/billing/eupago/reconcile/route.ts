import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedSupabaseUser, getSupabaseAdminClient } from "@/lib/billing/sandboxSecurity";
import { verifyAndApplyPurchase } from "@/lib/billing/eupagoReconciliation";

const ReconcileSchema = z.object({
  purchaseId: z.string().uuid()
});

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedSupabaseUser(req);
  if (!user) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const parsed = ReconcileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid purchase ID." }, { status: 400 });
  }

  const db = getSupabaseAdminClient();
  if (!db) {
    return NextResponse.json({ error: "Billing database unavailable." }, { status: 503 });
  }

  const { data: owned } = await db
    .from("eupago_purchases")
    .select("id")
    .eq("id", parsed.data.purchaseId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!owned) {
    return NextResponse.json({ error: "Purchase not found." }, { status: 404 });
  }

  const result = await verifyAndApplyPurchase(owned.id, { source: "customer_poll" });
  const { data: latest } = await db
    .from("eupago_purchases")
    .select(
      "id, plan_id, tier_months, amount, original_amount, discount_amount, coupon_code, is_test_transaction, currency, payment_method, purchase_type, billing_mode, status, provider_reference, entity, expires_at, paid_at, verified_via, failure_reason, payment_instructions_json, last_reconciled_at"
    )
    .eq("id", owned.id)
    .maybeSingle();

  return NextResponse.json(
    {
      outcome: result.outcome,
      message: result.message,
      purchase: latest
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
