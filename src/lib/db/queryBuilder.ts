import { randomUUID } from "node:crypto";
import type { RowDataPacket } from "mysql2/promise";
import { deserializeRow, getMysqlPool, mysqlExecute, mysqlQuery, serializeColumnValue } from "./mysql";
import { runMysqlRpc } from "./rpc";
import { assertValidIdentifier, getTableMeta } from "./tableMeta";

type FilterClause =
  | { kind: "cmp"; col: string; op: "=" | "!=" | ">" | ">=" | "<" | "<=" | "LIKE"; value: unknown }
  | { kind: "in"; col: string; values: unknown[] }
  | { kind: "is"; col: string; negate: boolean; value: unknown }
  | { kind: "or"; expr: string };

interface QueryResult<T = any> {
  data: T;
  error: { message: string; code?: string } | null;
  count?: number | null;
}

function parseOrExpression(expr: string): { sql: string; params: unknown[] } {
  const parts: string[] = [];
  const params: unknown[] = [];

  for (const rawItem of expr.split(",")) {
    const item = rawItem.trim();
    if (!item) continue;
    const firstDot = item.indexOf(".");
    const secondDot = item.indexOf(".", firstDot + 1);
    if (firstDot <= 0 || secondDot <= firstDot) continue;

    const col = assertValidIdentifier(item.slice(0, firstDot));
    const op = item.slice(firstDot + 1, secondDot);
    const val = item.slice(secondDot + 1);

    if (op === "eq") {
      if (val === "true") {
        parts.push(`\`${col}\` = ?`);
        params.push(1);
      } else if (val === "false") {
        parts.push(`\`${col}\` = ?`);
        params.push(0);
      } else {
        parts.push(`\`${col}\` = ?`);
        params.push(val);
      }
    } else if (op === "is" && val === "null") {
      parts.push(`\`${col}\` IS NULL`);
    } else if (op === "neq") {
      parts.push(`\`${col}\` != ?`);
      params.push(val);
    }
  }

  return {
    sql: parts.length > 0 ? `(${parts.join(" OR ")})` : "1=1",
    params
  };
}

class MysqlTableQuery<TData = any> implements PromiseLike<QueryResult<TData>> {
  private op: "select" | "insert" | "update" | "upsert" | "delete" = "select";
  private selectCols = "*";
  private countExact = false;
  private headOnly = false;
  private returnSelected = false;
  private payload: Record<string, unknown> | Record<string, unknown>[] | null = null;
  private conflictCols: string[] | null = null;
  private filters: FilterClause[] = [];
  private orders: Array<{ col: string; asc: boolean }> = [];
  private limitNum: number | null = null;
  private offsetNum: number | null = null;
  private rowMode: "many" | "single" | "maybeSingle" = "many";

  constructor(private readonly table: string) {
    getTableMeta(table);
  }

  select(columns = "*", opts?: { count?: "exact"; head?: boolean }): MysqlTableQuery<Record<string, any>[]> {
    if (this.op === "insert" || this.op === "update" || this.op === "upsert") {
      this.returnSelected = true;
    } else {
      this.op = "select";
    }
    this.selectCols = columns;
    if (opts?.count === "exact") this.countExact = true;
    if (opts?.head) this.headOnly = true;
    return this as unknown as MysqlTableQuery<Record<string, any>[]>;
  }

  insert(rows: Record<string, unknown> | Record<string, unknown>[]) {
    this.op = "insert";
    this.payload = rows;
    return this;
  }

  update(patch: Record<string, unknown>) {
    this.op = "update";
    this.payload = patch;
    return this;
  }

  upsert(
    rows: Record<string, unknown> | Record<string, unknown>[],
    opts?: { onConflict?: string }
  ) {
    this.op = "upsert";
    this.payload = rows;
    const meta = getTableMeta(this.table);
    const conflictStr = opts?.onConflict || meta.defaultConflict || meta.primaryKey;
    this.conflictCols = conflictStr.split(",").map((c) => assertValidIdentifier(c.trim()));
    return this;
  }

  delete() {
    this.op = "delete";
    return this;
  }

  eq(col: string, value: unknown) {
    this.filters.push({ kind: "cmp", col: assertValidIdentifier(col), op: "=", value });
    return this;
  }

  neq(col: string, value: unknown) {
    this.filters.push({ kind: "cmp", col: assertValidIdentifier(col), op: "!=", value });
    return this;
  }

  gt(col: string, value: unknown) {
    this.filters.push({ kind: "cmp", col: assertValidIdentifier(col), op: ">", value });
    return this;
  }

  gte(col: string, value: unknown) {
    this.filters.push({ kind: "cmp", col: assertValidIdentifier(col), op: ">=", value });
    return this;
  }

  lt(col: string, value: unknown) {
    this.filters.push({ kind: "cmp", col: assertValidIdentifier(col), op: "<", value });
    return this;
  }

  lte(col: string, value: unknown) {
    this.filters.push({ kind: "cmp", col: assertValidIdentifier(col), op: "<=", value });
    return this;
  }

  ilike(col: string, pattern: string) {
    this.filters.push({ kind: "cmp", col: assertValidIdentifier(col), op: "LIKE", value: pattern });
    return this;
  }

  in(col: string, values: unknown[]) {
    this.filters.push({ kind: "in", col: assertValidIdentifier(col), values });
    return this;
  }

  is(col: string, value: unknown) {
    this.filters.push({ kind: "is", col: assertValidIdentifier(col), negate: false, value });
    return this;
  }

  not(col: string, op: string, value: unknown) {
    if (op === "is") {
      this.filters.push({ kind: "is", col: assertValidIdentifier(col), negate: true, value });
    }
    return this;
  }

  or(expr: string) {
    this.filters.push({ kind: "or", expr });
    return this;
  }

  order(col: string, opts?: { ascending?: boolean }) {
    this.orders.push({ col: assertValidIdentifier(col), asc: opts?.ascending !== false });
    return this;
  }

  limit(n: number) {
    this.limitNum = Math.max(0, Math.trunc(n));
    return this;
  }

  range(from: number, to: number) {
    const start = Math.max(0, Math.trunc(from));
    const end = Math.max(start, Math.trunc(to));
    this.offsetNum = start;
    this.limitNum = end - start + 1;
    return this;
  }

  single(): MysqlTableQuery<Record<string, any>> {
    this.rowMode = "single";
    this.limitNum = 1;
    return this as unknown as MysqlTableQuery<Record<string, any>>;
  }

  maybeSingle(): MysqlTableQuery<Record<string, any>> {
    this.rowMode = "maybeSingle";
    this.limitNum = 1;
    return this as unknown as MysqlTableQuery<Record<string, any>>;
  }

  then<TResult1 = QueryResult<TData>, TResult2 = never>(
    onfulfilled?: ((value: QueryResult<TData>) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2> {
    return (this.execute() as Promise<QueryResult<TData>>).then(onfulfilled, onrejected);
  }

  private buildWhere(): { sql: string; params: unknown[] } {
    if (this.filters.length === 0) return { sql: "", params: [] };
    const clauses: string[] = [];
    const params: unknown[] = [];

    for (const f of this.filters) {
      if (f.kind === "cmp") {
        clauses.push(`\`${f.col}\` ${f.op} ?`);
        params.push(serializeColumnValue(this.table, f.col, f.value));
      } else if (f.kind === "in") {
        if (f.values.length === 0) {
          clauses.push("1=0");
        } else {
          const placeholders = f.values.map(() => "?").join(", ");
          clauses.push(`\`${f.col}\` IN (${placeholders})`);
          for (const v of f.values) {
            params.push(serializeColumnValue(this.table, f.col, v));
          }
        }
      } else if (f.kind === "is") {
        if (f.value === null) {
          clauses.push(`\`${f.col}\` IS ${f.negate ? "NOT NULL" : "NULL"}`);
        } else {
          clauses.push(`\`${f.col}\` ${f.negate ? "!=" : "="} ?`);
          params.push(serializeColumnValue(this.table, f.col, f.value));
        }
      } else if (f.kind === "or") {
        const parsed = parseOrExpression(f.expr);
        clauses.push(parsed.sql);
        params.push(...parsed.params);
      }
    }

    return {
      sql: clauses.length > 0 ? ` WHERE ${clauses.join(" AND ")}` : "",
      params
    };
  }

  private formatSelectProjection(): string {
    const trimmed = this.selectCols.trim();
    if (trimmed === "*") return "*";
    const cols = trimmed
      .split(",")
      .map((c) => c.trim())
      .filter(Boolean)
      .map((c) => `\`${assertValidIdentifier(c)}\``);
    return cols.length > 0 ? cols.join(", ") : "*";
  }

  private prepareInsertRow(raw: Record<string, unknown>): Record<string, unknown> {
    const meta = getTableMeta(this.table);
    const out: Record<string, unknown> = { ...raw };
    if (meta.autoUuidPk && (out[meta.primaryKey] === undefined || out[meta.primaryKey] === null)) {
      out[meta.primaryKey] = randomUUID();
    }
    return out;
  }

  private async execute(): Promise<QueryResult<any>> {
    try {
      const pool = getMysqlPool();
      if (!pool) {
        return { data: null, error: { message: "MySQL database is not configured." } };
      }

      const meta = getTableMeta(this.table);

      if (this.op === "select") {
        const where = this.buildWhere();
        let count: number | null = null;

        if (this.countExact) {
          const cntRows = await mysqlQuery<RowDataPacket>(
            `SELECT COUNT(*) AS cnt FROM \`${this.table}\`${where.sql}`,
            where.params
          );
          count = Number(cntRows[0]?.cnt ?? 0);
          if (this.headOnly) {
            return { data: null, error: null, count };
          }
        }

        const proj = this.formatSelectProjection();
        const orderSql =
          this.orders.length > 0
            ? ` ORDER BY ${this.orders.map((o) => `\`${o.col}\` ${o.asc ? "ASC" : "DESC"}`).join(", ")}`
            : "";
        const limitSql =
          this.limitNum !== null
            ? this.offsetNum !== null
              ? ` LIMIT ${this.offsetNum}, ${this.limitNum}`
              : ` LIMIT ${this.limitNum}`
            : "";

        const rows = await mysqlQuery<RowDataPacket>(
          `SELECT ${proj} FROM \`${this.table}\`${where.sql}${orderSql}${limitSql}`,
          where.params
        );
        const formatted = rows.map((r) => deserializeRow(this.table, r));

        if (this.rowMode === "single") {
          if (formatted.length === 0) {
            return { data: null, error: { message: "No rows returned" }, count };
          }
          return { data: formatted[0], error: null, count };
        }
        if (this.rowMode === "maybeSingle") {
          return { data: formatted[0] ?? null, error: null, count };
        }
        return { data: formatted, error: null, count };
      }

      if (this.op === "insert" || this.op === "upsert") {
        const inputArr = Array.isArray(this.payload)
          ? this.payload
          : this.payload
          ? [this.payload]
          : [];
        if (inputArr.length === 0) {
          return { data: [], error: null };
        }

        const prepared = inputArr.map((r) => this.prepareInsertRow(r));
        const colSet = new Set<string>();
        for (const r of prepared) {
          for (const k of Object.keys(r)) {
            if (r[k] !== undefined) colSet.add(assertValidIdentifier(k));
          }
        }
        const cols = [...colSet];
        const colListSql = cols.map((c) => `\`${c}\``).join(", ");
        const rowPlaceholder = `(${cols.map(() => "?").join(", ")})`;
        const allPlaceholders = prepared.map(() => rowPlaceholder).join(", ");
        const params: unknown[] = [];

        for (const row of prepared) {
          for (const col of cols) {
            params.push(serializeColumnValue(this.table, col, row[col]));
          }
        }

        let sql = `INSERT INTO \`${this.table}\` (${colListSql}) VALUES ${allPlaceholders}`;
        if (this.op === "upsert") {
          const skipCols = new Set([meta.primaryKey, ...(this.conflictCols ?? [])]);
          const updateCols = cols.filter((c) => !skipCols.has(c));
          const updateAssignments =
            updateCols.length > 0
              ? updateCols.map((c) => `\`${c}\` = VALUES(\`${c}\`)`).join(", ")
              : `\`${meta.primaryKey}\` = \`${meta.primaryKey}\``;
          sql += ` ON DUPLICATE KEY UPDATE ${updateAssignments}`;
        }

        await mysqlExecute(sql, params);

        if (this.returnSelected) {
          const lookupCol =
            this.op === "upsert" && this.conflictCols && this.conflictCols.length === 1
              ? this.conflictCols[0]
              : meta.primaryKey;
          const lookupVals = prepared
            .map((r) => serializeColumnValue(this.table, lookupCol, r[lookupCol]))
            .filter((v) => v !== undefined && v !== null);
          if (lookupVals.length > 0) {
            const ph = lookupVals.map(() => "?").join(", ");
            const rows = await mysqlQuery<RowDataPacket>(
              `SELECT * FROM \`${this.table}\` WHERE \`${lookupCol}\` IN (${ph})`,
              lookupVals
            );
            const formatted = rows.map((r) => deserializeRow(this.table, r));
            if (this.rowMode === "single" || this.rowMode === "maybeSingle") {
              return { data: formatted[0] ?? null, error: null };
            }
            return { data: formatted, error: null };
          }
        }

        const out = prepared.map((r) => deserializeRow(this.table, r));
        if (this.rowMode === "single" || this.rowMode === "maybeSingle") {
          return { data: out[0] ?? null, error: null };
        }
        return { data: Array.isArray(this.payload) ? out : out[0], error: null };
      }

      if (this.op === "update") {
        const patch = (this.payload as Record<string, unknown>) || {};
        const entries = Object.entries(patch).filter(([, v]) => v !== undefined);
        if (entries.length === 0) return { data: null, error: null };

        const setClauses = entries.map(([k]) => `\`${assertValidIdentifier(k)}\` = ?`).join(", ");
        const setParams = entries.map(([k, v]) => serializeColumnValue(this.table, k, v));
        const where = this.buildWhere();

        await mysqlExecute(
          `UPDATE \`${this.table}\` SET ${setClauses}${where.sql}`,
          [...setParams, ...where.params]
        );

        if (this.returnSelected) {
          const rows = await mysqlQuery<RowDataPacket>(
            `SELECT ${this.formatSelectProjection()} FROM \`${this.table}\`${where.sql}`,
            where.params
          );
          const formatted = rows.map((r) => deserializeRow(this.table, r));
          if (this.rowMode === "single" || this.rowMode === "maybeSingle") {
            return { data: formatted[0] ?? null, error: null };
          }
          return { data: formatted, error: null };
        }

        return { data: null, error: null };
      }

      if (this.op === "delete") {
        const where = this.buildWhere();
        await mysqlExecute(`DELETE FROM \`${this.table}\`${where.sql}`, where.params);
        return { data: null, error: null };
      }

      return { data: null, error: null };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Database error";
      const code =
        typeof err === "object" && err !== null && "code" in err
          ? String((err as { code?: unknown }).code)
          : undefined;
      return { data: null, error: { message: msg, code } };
    }
  }
}

export function createMysqlAdminClient() {
  const pool = getMysqlPool();
  if (!pool) return null;

  return {
    from(table: string) {
      return new MysqlTableQuery(table);
    },
    rpc(fn: string, args: Record<string, unknown> = {}): Promise<{ data: any; error: { message: string } | null }> {
      return runMysqlRpc(fn, args);
    }
  };
}

export type MysqlAdminClient = NonNullable<ReturnType<typeof createMysqlAdminClient>>;
