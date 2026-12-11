import { randomUUID } from "node:crypto";
import type { RowDataPacket } from "mysql2/promise";
import { withMysqlTransaction, toMysqlDatetime } from "./mysql";

function parseJsonArray<T = unknown>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function addMonthsIso(baseDate: Date, months: number): Date {
  const next = new Date(baseDate.getTime());
  next.setUTCMonth(next.getUTCMonth() + months);
  return next;
}

export async function runMysqlRpc(
  fn: string,
  args: Record<string, unknown>
): Promise<{ data: unknown; error: { message: string } | null }> {
  try {
    if (fn === "reserve_billing_coupon") {
      const code = String(args.p_code ?? "").trim().toUpperCase();
      const userId = String(args.p_user_id ?? "");
      const userEmail = String(args.p_user_email ?? "").trim().toLowerCase();
      const originalCents = Number(args.p_original_cents ?? 0);
      const minCents = Number(args.p_min_cents ?? 100);
      const purchaseId = String(args.p_purchase_id ?? "");

      const data = await withMysqlTransaction(async (conn) => {
        const [coupons] = await conn.execute<RowDataPacket[]>(
          "SELECT * FROM `billing_coupons` WHERE `code` = ? LIMIT 1 FOR UPDATE",
          [code]
        );
        const c = coupons[0];
        if (!c) {
          return {
            ok: false,
            error_code: "INVALID_COUPON",
            message: "Coupon code is invalid, expired, or not authorized for this account."
          };
        }
        if (!Boolean(c.is_active)) {
          return {
            ok: false,
            error_code: "COUPON_INACTIVE",
            message: "Coupon code is invalid, expired, or not authorized for this account."
          };
        }
        if (c.expires_at && new Date(c.expires_at).getTime() <= Date.now()) {
          return {
            ok: false,
            error_code: "COUPON_EXPIRED",
            message: "This coupon has expired."
          };
        }
        if (Boolean(c.is_test_only)) {
          const allowlist = parseJsonArray<string>(c.allowed_emails)
            .map((e) => String(e).trim().toLowerCase())
            .filter(Boolean);
          if (!allowlist.includes(userEmail)) {
            return {
              ok: false,
              error_code: "NOT_ALLOWLISTED",
              message: "Coupon code is invalid, expired, or not authorized for this account."
            };
          }
        }
        if (c.max_total_uses !== null && Number(c.current_uses) >= Number(c.max_total_uses)) {
          return {
            ok: false,
            error_code: "USAGE_LIMIT_REACHED",
            message: "Coupon redemption limit has been reached."
          };
        }
        if (Boolean(c.single_use_per_user)) {
          const [prior] = await conn.execute<RowDataPacket[]>(
            "SELECT `id` FROM `coupon_redemptions` WHERE `coupon_id` = ? AND `user_id` = ? AND `status` IN ('reserved', 'redeemed') LIMIT 1 FOR UPDATE",
            [c.id, userId]
          );
          if (prior.length > 0) {
            return {
              ok: false,
              error_code: "ALREADY_USED",
              message: "This coupon has already been used by your account."
            };
          }
        }

        const discountPercent = Number(c.discount_percent);
        const discountCents = Math.round((originalCents * discountPercent) / 100);
        const finalCents = Math.max(0, originalCents - discountCents);

        if (finalCents > 0 && finalCents < minCents) {
          return {
            ok: false,
            error_code: "BELOW_MINIMUM",
            original_cents: originalCents,
            discount_cents: discountCents,
            final_cents: finalCents,
            min_cents: minCents,
            message: `Discounted amount (€${(finalCents / 100).toFixed(2)}) is below the Eupago €${(
              minCents / 100
            ).toFixed(2)} minimum transaction requirement.`
          };
        }

        await conn.execute(
          "INSERT INTO `coupon_redemptions` (`id`, `coupon_id`, `user_id`, `purchase_id`, `status`, `original_cents`, `discount_cents`, `final_cents`) VALUES (?, ?, ?, ?, 'reserved', ?, ?, ?)",
          [randomUUID(), c.id, userId, purchaseId, originalCents, discountCents, finalCents]
        );

        await conn.execute(
          "UPDATE `billing_coupons` SET `current_uses` = `current_uses` + 1, `updated_at` = NOW(3) WHERE `id` = ?",
          [c.id]
        );

        return {
          ok: true,
          coupon_id: c.id,
          code: c.code,
          discount_percent: discountPercent,
          original_cents: originalCents,
          discount_cents: discountCents,
          final_cents: finalCents,
          recurring_first_payment_only: Boolean(c.recurring_first_payment_only),
          disable_after_verified_payment: Boolean(c.disable_after_verified_payment)
        };
      });

      return { data, error: null };
    }

    if (fn === "release_billing_coupon_reservation") {
      const purchaseId = String(args.p_purchase_id ?? "");
      const released = await withMysqlTransaction(async (conn) => {
        const [rows] = await conn.execute<RowDataPacket[]>(
          "SELECT `id`, `coupon_id` FROM `coupon_redemptions` WHERE `purchase_id` = ? AND `status` = 'reserved' LIMIT 1 FOR UPDATE",
          [purchaseId]
        );
        const red = rows[0];
        if (!red) return false;

        await conn.execute(
          "UPDATE `coupon_redemptions` SET `status` = 'released' WHERE `id` = ?",
          [red.id]
        );
        await conn.execute(
          "UPDATE `billing_coupons` SET `current_uses` = GREATEST(0, `current_uses` - 1), `updated_at` = NOW(3) WHERE `id` = ?",
          [red.coupon_id]
        );
        return true;
      });
      return { data: released, error: null };
    }

    if (fn === "apply_eupago_payment") {
      const purchaseId = String(args.p_purchase_id ?? "");
      const trid = args.p_trid ? String(args.p_trid) : "";
      const reference = String(args.p_reference ?? "");
      const amount = Number(args.p_amount ?? 0);
      const paidAtRaw = String(args.p_paid_at ?? new Date().toISOString());
      const paidAtDate = new Date(paidAtRaw);
      const paidAtMysql = toMysqlDatetime(paidAtDate)!;
      const verifiedVia = String(args.p_verified_via ?? "multibanco_info");
      const subIdArg = args.p_eupago_subscription_id ? String(args.p_eupago_subscription_id) : null;
      const refSubsArg = args.p_reference_subs ? String(args.p_reference_subs) : null;

      const applied = await withMysqlTransaction(async (conn) => {
        const [pRows] = await conn.execute<RowDataPacket[]>(
          "SELECT * FROM `eupago_purchases` WHERE `id` = ? LIMIT 1 FOR UPDATE",
          [purchaseId]
        );
        const purchase = pRows[0];
        if (!purchase) throw new Error("Purchase not found");
        if (purchase.status === "paid") return false;

        if (
          !["pending", "expired"].includes(String(purchase.status)) ||
          (purchase.provider_reference ?? null) !== (reference || null) ||
          Math.abs(Number(purchase.amount) - amount) > 0.001 ||
          purchase.currency !== "EUR"
        ) {
          throw new Error("Verified payment does not match pending purchase");
        }

        const [sRows] = await conn.execute<RowDataPacket[]>(
          "SELECT * FROM `subscriptions` WHERE `user_id` = ? LIMIT 1 FOR UPDATE",
          [purchase.user_id]
        );
        const existingSub = sRows[0];

        let periodStart: Date;
        let historyEvent: string;
        if (
          existingSub &&
          existingSub.status === "active" &&
          !Boolean(existingSub.is_sandbox) &&
          existingSub.current_period_end &&
          new Date(existingSub.current_period_end).getTime() > paidAtDate.getTime()
        ) {
          periodStart = new Date(existingSub.current_period_end);
          historyEvent = purchase.purchase_type === "subscription_renewal" ? "renewed" : "upgraded";
        } else {
          periodStart = paidAtDate;
          historyEvent = purchase.purchase_type === "subscription_renewal" ? "renewed" : "activated";
        }

        const tierMonths = Number(purchase.tier_months);
        const periodEnd = addMonthsIso(periodStart, tierMonths);
        const effectivePeriodicity =
          purchase.billing_mode === "recurring"
            ? tierMonths >= 12
              ? "Anual"
              : "Mensal"
            : null;

        let effectiveCancelAtEnd = false;
        if (purchase.coupon_id) {
          const [cRows] = await conn.execute<RowDataPacket[]>(
            "SELECT * FROM `billing_coupons` WHERE `id` = ? LIMIT 1 FOR UPDATE",
            [purchase.coupon_id]
          );
          const couponRow = cRows[0];
          await conn.execute(
            "UPDATE `coupon_redemptions` SET `status` = 'redeemed', `redeemed_at` = ? WHERE `purchase_id` = ? AND `status` = 'reserved'",
            [paidAtMysql, purchaseId]
          );
          if (couponRow) {
            if (Boolean(couponRow.recurring_first_payment_only) && purchase.billing_mode === "recurring") {
              effectiveCancelAtEnd = true;
            }
            if (Boolean(couponRow.disable_after_verified_payment)) {
              await conn.execute(
                "UPDATE `billing_coupons` SET `is_active` = 0, `updated_at` = NOW(3) WHERE `id` = ?",
                [couponRow.id]
              );
            }
          }
        }

        const nextBill =
          purchase.billing_mode === "recurring" && !effectiveCancelAtEnd ? toMysqlDatetime(periodEnd) : null;
        const eventKey = `eupago:${trid.trim() ? trid.trim() : `purchase:${purchaseId}`}`;

        await conn.execute(
          "INSERT IGNORE INTO `billing_events` (`id`, `event_id`, `provider`, `event_type`, `user_id`, `is_sandbox`) VALUES (?, ?, 'eupago', 'payment.paid', ?, 0)",
          [randomUUID(), eventKey, purchase.user_id]
        );

        const resolvedSubId = subIdArg || purchase.eupago_subscription_id || existingSub?.eupago_subscription_id || null;
        const resolvedRefSubs = refSubsArg || purchase.eupago_reference_subs || existingSub?.eupago_reference_subs || null;
        const subRowId = existingSub?.id || randomUUID();

        await conn.execute(
          `INSERT INTO \`subscriptions\` (
            \`id\`, \`user_id\`, \`provider\`, \`provider_subscription_id\`, \`is_sandbox\`, \`status\`,
            \`tier_months\`, \`plan_id\`, \`billing_mode\`, \`periodicity\`,
            \`eupago_subscription_id\`, \`eupago_reference_subs\`,
            \`cancel_at_period_end\`, \`canceled_at\`, \`next_billing_at\`,
            \`last_payment_at\`, \`last_payment_amount\`, \`last_payment_currency\`,
            \`failed_payment_count\`, \`last_failure_reason\`,
            \`current_period_start\`, \`current_period_end\`, \`updated_at\`
          ) VALUES (?, ?, 'eupago', ?, 0, 'active', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'EUR', 0, NULL, ?, ?, NOW(3))
          ON DUPLICATE KEY UPDATE
            \`provider\` = 'eupago',
            \`provider_subscription_id\` = VALUES(\`provider_subscription_id\`),
            \`is_sandbox\` = 0,
            \`status\` = 'active',
            \`tier_months\` = VALUES(\`tier_months\`),
            \`plan_id\` = VALUES(\`plan_id\`),
            \`billing_mode\` = VALUES(\`billing_mode\`),
            \`periodicity\` = VALUES(\`periodicity\`),
            \`eupago_subscription_id\` = COALESCE(VALUES(\`eupago_subscription_id\`), \`eupago_subscription_id\`),
            \`eupago_reference_subs\` = COALESCE(VALUES(\`eupago_reference_subs\`), \`eupago_reference_subs\`),
            \`cancel_at_period_end\` = VALUES(\`cancel_at_period_end\`),
            \`canceled_at\` = VALUES(\`canceled_at\`),
            \`next_billing_at\` = VALUES(\`next_billing_at\`),
            \`last_payment_at\` = VALUES(\`last_payment_at\`),
            \`last_payment_amount\` = VALUES(\`last_payment_amount\`),
            \`last_payment_currency\` = 'EUR',
            \`failed_payment_count\` = 0,
            \`last_failure_reason\` = NULL,
            \`current_period_start\` = VALUES(\`current_period_start\`),
            \`current_period_end\` = VALUES(\`current_period_end\`),
            \`updated_at\` = NOW(3)`,
          [
            subRowId,
            purchase.user_id,
            purchaseId,
            tierMonths,
            purchase.plan_id,
            purchase.billing_mode || "one_time",
            effectivePeriodicity,
            resolvedSubId,
            resolvedRefSubs,
            effectiveCancelAtEnd ? 1 : 0,
            effectiveCancelAtEnd ? paidAtMysql : null,
            nextBill,
            paidAtMysql,
            Number(purchase.amount),
            paidAtMysql,
            toMysqlDatetime(periodEnd)
          ]
        );

        await conn.execute(
          "UPDATE `profiles` SET `membership_status` = 'active', `membership_tier` = ?, `updated_at` = NOW(3) WHERE `id` = ?",
          [tierMonths >= 12 ? "yearly" : "monthly", purchase.user_id]
        );

        await conn.execute(
          `UPDATE \`eupago_purchases\` SET
            \`status\` = 'paid',
            \`paid_trid\` = COALESCE(NULLIF(TRIM(?), ''), \`paid_trid\`),
            \`verified_via\` = ?,
            \`eupago_subscription_id\` = COALESCE(?, \`eupago_subscription_id\`),
            \`eupago_reference_subs\` = COALESCE(?, \`eupago_reference_subs\`),
            \`paid_at\` = ?,
            \`last_reconciled_at\` = NOW(3),
            \`updated_at\` = NOW(3)
          WHERE \`id\` = ?`,
          [trid, verifiedVia, subIdArg, refSubsArg, paidAtMysql, purchaseId]
        );

        const couponTag = purchase.coupon_code ? ` [coupon ${purchase.coupon_code}]` : "";
        await conn.execute(
          `INSERT INTO \`subscription_history\` (
            \`id\`, \`user_id\`, \`subscription_id\`, \`purchase_id\`, \`provider\`, \`event_type\`,
            \`plan_id\`, \`tier_months\`, \`billing_mode\`, \`amount\`, \`currency\`, \`notes\`, \`metadata_json\`
          ) VALUES (?, ?, ?, ?, 'eupago', ?, ?, ?, ?, ?, 'EUR', ?, ?)`,
          [
            randomUUID(),
            purchase.user_id,
            subRowId,
            purchaseId,
            historyEvent,
            purchase.plan_id,
            tierMonths,
            purchase.billing_mode || "one_time",
            Number(purchase.amount),
            `Verified via ${verifiedVia} (ref ${reference})${couponTag}`,
            JSON.stringify({
              trid,
              reference,
              verified_via: verifiedVia,
              coupon_code: purchase.coupon_code ?? null
            })
          ]
        );

        await conn.execute(
          `INSERT IGNORE INTO \`member_notifications\` (
            \`id\`, \`user_id\`, \`type\`, \`title\`, \`body\`, \`action_url\`, \`dedupe_key\`
          ) VALUES (?, ?, 'payment_confirmed', 'Membership Payment Confirmed', ?, '/app/billing', ?)`,
          [
            randomUUID(),
            purchase.user_id,
            `Your €${Number(purchase.amount).toFixed(2)} Eupago payment (${
              purchase.payment_method
            }) is confirmed. Full ShapeRadar access is active through ${periodEnd.toISOString().slice(0, 10)}.`,
            `eupago_paid:${purchaseId}`
          ]
        );

        return true;
      });

      return { data: applied, error: null };
    }

    if (fn === "mark_eupago_purchase_status") {
      const purchaseId = String(args.p_purchase_id ?? "");
      const status = String(args.p_status ?? "");
      const reason = args.p_reason ? String(args.p_reason) : null;
      const verifiedVia = String(args.p_verified_via ?? "reconciliation");

      if (!["failed", "expired", "cancelled", "refunded"].includes(status)) {
        throw new Error(`Invalid terminal purchase status: ${status}`);
      }

      await withMysqlTransaction(async (conn) => {
        const [pRows] = await conn.execute<RowDataPacket[]>(
          "SELECT * FROM `eupago_purchases` WHERE `id` = ? LIMIT 1 FOR UPDATE",
          [purchaseId]
        );
        const purchase = pRows[0];
        if (!purchase) throw new Error("Purchase not found");
        if (purchase.status === "paid" && status !== "refunded") return;

        await conn.execute(
          "UPDATE `eupago_purchases` SET `status` = ?, `failure_reason` = COALESCE(?, `failure_reason`), `verified_via` = ?, `last_reconciled_at` = NOW(3), `updated_at` = NOW(3) WHERE `id` = ?",
          [status, reason, verifiedVia, purchaseId]
        );

        const [redRows] = await conn.execute<RowDataPacket[]>(
          "SELECT `id`, `coupon_id` FROM `coupon_redemptions` WHERE `purchase_id` = ? AND `status` = 'reserved' LIMIT 1 FOR UPDATE",
          [purchaseId]
        );
        if (redRows[0]) {
          await conn.execute("UPDATE `coupon_redemptions` SET `status` = 'released' WHERE `id` = ?", [
            redRows[0].id
          ]);
          await conn.execute(
            "UPDATE `billing_coupons` SET `current_uses` = GREATEST(0, `current_uses` - 1), `updated_at` = NOW(3) WHERE `id` = ?",
            [redRows[0].coupon_id]
          );
        }

        const [sRows] = await conn.execute<RowDataPacket[]>(
          "SELECT * FROM `subscriptions` WHERE `user_id` = ? LIMIT 1 FOR UPDATE",
          [purchase.user_id]
        );
        const subRow = sRows[0];

        if (status === "refunded" && subRow) {
          await conn.execute(
            "UPDATE `subscriptions` SET `status` = 'canceled', `canceled_at` = NOW(3), `next_billing_at` = NULL, `last_failure_reason` = COALESCE(?, 'Refunded via Eupago'), `updated_at` = NOW(3) WHERE `id` = ?",
            [reason, subRow.id]
          );
          await conn.execute(
            "UPDATE `profiles` SET `membership_status` = 'free', `updated_at` = NOW(3) WHERE `id` = ?",
            [purchase.user_id]
          );
          await conn.execute(
            "INSERT INTO `subscription_history` (`id`, `user_id`, `subscription_id`, `purchase_id`, `provider`, `event_type`, `plan_id`, `tier_months`, `billing_mode`, `amount`, `currency`, `notes`) VALUES (?, ?, ?, ?, 'eupago', 'refunded', ?, ?, ?, ?, 'EUR', ?)",
            [
              randomUUID(),
              purchase.user_id,
              subRow.id,
              purchaseId,
              purchase.plan_id,
              purchase.tier_months,
              purchase.billing_mode || "one_time",
              Number(purchase.amount),
              reason || "Refunded"
            ]
          );
        } else if (purchase.purchase_type === "subscription_renewal" && subRow) {
          await conn.execute(
            "UPDATE `subscriptions` SET `status` = 'past_due', `failed_payment_count` = `failed_payment_count` + 1, `last_failure_reason` = ?, `updated_at` = NOW(3) WHERE `id` = ?",
            [reason || "Recurring renewal charge failed", subRow.id]
          );
          await conn.execute(
            "INSERT INTO `subscription_history` (`id`, `user_id`, `subscription_id`, `purchase_id`, `provider`, `event_type`, `plan_id`, `tier_months`, `billing_mode`, `amount`, `currency`, `notes`) VALUES (?, ?, ?, ?, 'eupago', 'renewal_failed', ?, ?, 'recurring', ?, 'EUR', ?)",
            [
              randomUUID(),
              purchase.user_id,
              subRow.id,
              purchaseId,
              purchase.plan_id,
              purchase.tier_months,
              Number(purchase.amount),
              reason || "Renewal failed"
            ]
          );
        }
      });

      return { data: null, error: null };
    }

    throw new Error(`Unsupported RPC: ${fn}`);
  } catch (err: unknown) {
    return {
      data: null,
      error: { message: err instanceof Error ? err.message : "Database RPC failure" }
    };
  }
}
