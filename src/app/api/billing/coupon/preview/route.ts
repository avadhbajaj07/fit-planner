import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedSupabaseUser } from "@/lib/billing/sandboxSecurity";
import { previewCouponForUser } from "@/lib/billing/coupons";

const PreviewSchema = z.object({
  code: z.string().min(1).max(64),
  planId: z.string().min(1),
  paymentMethod: z.enum(["card", "mbway", "multibanco"]).default("multibanco")
});

const couponRateMap = new Map<string, { count: number; resetAt: number }>();

function checkCouponRateLimit(userId: string): boolean {
  const now = Date.now();
  const entry = couponRateMap.get(userId);
  if (!entry || entry.resetAt <= now) {
    couponRateMap.set(userId, { count: 1, resetAt: now + 15 * 60_000 });
    return true;
  }
  if (entry.count >= 25) return false;
  entry.count++;
  return true;
}

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedSupabaseUser(req);
  if (!user || !user.email) {
    return NextResponse.json({ error: "Sign in required to validate a coupon." }, { status: 401 });
  }

  if (!checkCouponRateLimit(user.id)) {
    return NextResponse.json(
      { valid: false, error: "Too many coupon attempts. Please wait before trying again." },
      { status: 429 }
    );
  }

  const parsed = PreviewSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ valid: false, error: "Invalid coupon request." }, { status: 400 });
  }

  const result = await previewCouponForUser({
    code: parsed.data.code,
    userId: user.id,
    userEmail: user.email,
    planId: parsed.data.planId,
    paymentMethod: parsed.data.paymentMethod
  });

  if (!result.valid) {
    const status = result.errorCode === "BELOW_MINIMUM" ? 422 : 400;
    return NextResponse.json(result, { status, headers: { "Cache-Control": "no-store" } });
  }

  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}
