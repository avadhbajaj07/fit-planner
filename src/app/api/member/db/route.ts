import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedServerUser } from "@/lib/auth/session";
import { createMysqlAdminClient } from "@/lib/db/queryBuilder";
import { assertValidIdentifier } from "@/lib/db/tableMeta";

const MEMBER_RW_TABLES = new Set([
  "member_assessments",
  "member_assessment_versions",
  "member_workout_plans",
  "workout_program_weeks",
  "workout_session_states",
  "workout_logs",
  "member_nutrition_plans",
  "member_nutrition_preferences",
  "calorie_plan_history",
  "diet_adherence_logs",
  "body_measurements",
  "progress_photos",
  "member_notifications"
]);

const MEMBER_RI_TABLES = new Set(["plan_review_requests", "consent_records"]);
const MEMBER_RO_TABLES = new Set(["subscriptions"]);

const SAFE_PROFILE_UPDATE_COLS = new Set([
  "full_name",
  "avatar_url",
  "onboarding_dismissed_at",
  "timezone",
  "notification_preferences",
  "updated_at"
]);

const FilterSchema = z.object({
  kind: z.enum(["cmp", "in", "is"]),
  col: z.string(),
  op: z.enum(["=", "!=", ">", ">=", "<", "<=", "LIKE"]).optional(),
  negate: z.boolean().optional(),
  value: z.unknown().optional(),
  values: z.array(z.unknown()).optional()
});

const DbRequestSchema = z.object({
  table: z.string(),
  op: z.enum(["select", "insert", "update", "upsert", "delete"]),
  selectCols: z.string().optional(),
  returnSelected: z.boolean().optional(),
  payload: z.union([z.record(z.string(), z.unknown()), z.array(z.record(z.string(), z.unknown()))]).optional(),
  onConflict: z.string().optional(),
  filters: z.array(FilterSchema).optional(),
  orders: z.array(z.object({ col: z.string(), asc: z.boolean() })).optional(),
  limit: z.number().int().min(0).max(500).optional(),
  rowMode: z.enum(["many", "single", "maybeSingle"]).optional()
});

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedServerUser(req);
  if (!user) {
    return NextResponse.json({ data: null, error: { message: "Authentication required" } }, { status: 401 });
  }

  const parsed = DbRequestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ data: null, error: { message: "Invalid database query" } }, { status: 400 });
  }

  const { table, op, selectCols, returnSelected, payload, onConflict, filters, orders, limit, rowMode } =
    parsed.data;

  const isProfile = table === "profiles";
  const isRW = MEMBER_RW_TABLES.has(table);
  const isRI = MEMBER_RI_TABLES.has(table);
  const isRO = MEMBER_RO_TABLES.has(table);

  if (!isProfile && !isRW && !isRI && !isRO) {
    return NextResponse.json({ data: null, error: { message: "Table access forbidden" } }, { status: 403 });
  }

  if (isRO && op !== "select") {
    return NextResponse.json({ data: null, error: { message: "Write access forbidden" } }, { status: 403 });
  }

  if (isRI && op !== "select" && op !== "insert") {
    return NextResponse.json({ data: null, error: { message: "Mutation forbidden on this table" } }, { status: 403 });
  }

  if (isProfile && op !== "select" && op !== "update") {
    return NextResponse.json({ data: null, error: { message: "Operation forbidden on profile" } }, { status: 403 });
  }

  const db = createMysqlAdminClient();
  if (!db) {
    return NextResponse.json({ data: null, error: { message: "Database unavailable" } }, { status: 503 });
  }

  const ownerCol = isProfile ? "id" : "user_id";

  const applyFilters = (q: any) => {
    // Hard server-side ownership lock on every single request
    q = q.eq(ownerCol, user.id);
    for (const f of filters || []) {
      const col = assertValidIdentifier(f.col);
      if (col === ownerCol || col === "password_hash") continue;
      if (f.kind === "cmp") {
        if (f.op === "=") q = q.eq(col, f.value);
        else if (f.op === "!=") q = q.neq(col, f.value);
        else if (f.op === ">") q = q.gt(col, f.value);
        else if (f.op === ">=") q = q.gte(col, f.value);
        else if (f.op === "<") q = q.lt(col, f.value);
        else if (f.op === "<=") q = q.lte(col, f.value);
        else if (f.op === "LIKE") q = q.ilike(col, String(f.value ?? ""));
      } else if (f.kind === "in" && Array.isArray(f.values)) {
        q = q.in(col, f.values);
      } else if (f.kind === "is") {
        q = f.negate ? q.not(col, "is", f.value) : q.is(col, f.value);
      }
    }
    return q;
  };

  let q: any = db.from(table);

  if (op === "select") {
    let safeCols = selectCols || "*";
    if (isProfile && safeCols.trim() === "*") {
      safeCols =
        "id, email, email_verified, auth_providers, full_name, avatar_url, role, membership_status, membership_tier, is_demo_account, referral_code, referred_by, onboarding_dismissed_at, timezone, notification_preferences, created_at, updated_at";
    }
    q = applyFilters(q.select(safeCols));
    for (const o of orders || []) {
      q = q.order(o.col, { ascending: o.asc });
    }
    if (typeof limit === "number") q = q.limit(limit);
    if (rowMode === "single") q = q.single();
    else if (rowMode === "maybeSingle") q = q.maybeSingle();

    const result = await q;
    return NextResponse.json(result);
  }

  if (op === "insert" || op === "upsert") {
    const sanitizeRow = (row: Record<string, unknown>) => {
      const clean = { ...row, [ownerCol]: user.id };
      if (isRI && table === "plan_review_requests") {
        clean.status = "pending";
        delete clean.reviewed_by;
        delete clean.reviewed_at;
      }
      return clean;
    };

    const sanitizedPayload = Array.isArray(payload)
      ? payload.map(sanitizeRow)
      : payload
      ? sanitizeRow(payload)
      : {};

    q = op === "upsert" ? q.upsert(sanitizedPayload, { onConflict }) : q.insert(sanitizedPayload);
    if (returnSelected) q = q.select(selectCols || "*");
    if (rowMode === "single") q = q.single();
    else if (rowMode === "maybeSingle") q = q.maybeSingle();

    const result = await q;
    return NextResponse.json(result);
  }

  if (op === "update") {
    const rawPatch = (Array.isArray(payload) ? payload[0] : payload) || {};
    const safePatch: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(rawPatch)) {
      if (isProfile && !SAFE_PROFILE_UPDATE_COLS.has(k)) continue;
      if (k === "id" || k === "user_id" || k === "password_hash") continue;
      safePatch[k] = v;
    }
    q = applyFilters(q.update(safePatch));
    if (returnSelected) q = q.select(selectCols || "*");
    if (rowMode === "single") q = q.single();
    else if (rowMode === "maybeSingle") q = q.maybeSingle();

    const result = await q;
    return NextResponse.json(result);
  }

  if (op === "delete") {
    q = applyFilters(q.delete());
    const result = await q;
    return NextResponse.json(result);
  }

  return NextResponse.json({ data: null, error: { message: "Unsupported operation" } }, { status: 400 });
}
