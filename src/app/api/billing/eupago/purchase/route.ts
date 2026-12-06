import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSupabaseUser, getSupabaseAdminClient } from "@/lib/billing/sandboxSecurity";

export async function GET(req: NextRequest) {
  const user = await getAuthenticatedSupabaseUser(req);
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const purchaseId = req.nextUrl.searchParams.get("id") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(purchaseId)) {
    return NextResponse.json({ error: "Invalid purchase." }, { status: 400 });
  }

  const db = getSupabaseAdminClient();
  if (!db) return NextResponse.json({ error: "Billing database unavailable." }, { status: 503 });

  const { data, error } = await db
    .from("eupago_purchases")
    .select(
      "id, plan_id, tier_months, amount, original_amount, discount_amount, coupon_code, is_test_transaction, currency, payment_method, purchase_type, billing_mode, status, provider_reference, entity, expires_at, paid_at, verified_via, failure_reason, payment_instructions_json, last_reconciled_at, created_at"
    )
    .eq("id", purchaseId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) return NextResponse.json({ error: "Purchase lookup failed." }, { status: 503 });
  if (!data) return NextResponse.json({ error: "Purchase not found." }, { status: 404 });

  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
}
