import { NextRequest, NextResponse } from "next/server";
import { safeTimingEqual } from "@/lib/billing/eupagoClient";
import {
  processRecurringRenewalsAndExpiries,
  reconcileAllPendingPurchases
} from "@/lib/billing/eupagoReconciliation";

function isAuthorizedCron(req: NextRequest): boolean {
  const secret = process.env.EUPAGO_CRON_SECRET?.trim() || process.env.CRON_SECRET?.trim() || "";
  if (!secret) return false;
  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  return Boolean(token) && safeTimingEqual(token, secret);
}

export async function POST(req: NextRequest) {
  if (!isAuthorizedCron(req)) {
    return NextResponse.json({ error: "Unauthorized cron execution." }, { status: 401 });
  }

  try {
    const reconciliation = await reconcileAllPendingPurchases(100);
    const lifecycle = await processRecurringRenewalsAndExpiries();
    return NextResponse.json({
      ok: true,
      ranAt: new Date().toISOString(),
      reconciliation,
      lifecycle
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Scheduled Eupago billing run failed.", message: err instanceof Error ? err.message : "unknown" },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  // Supports Vercel Cron GET invocations when Bearer CRON_SECRET is verified
  return POST(req);
}
