import mysql, { type Pool, type PoolConnection, type RowDataPacket, type ResultSetHeader } from "mysql2/promise";
import { getTableMeta } from "./tableMeta";

let globalPool: Pool | null = null;

export function isMysqlConfigured(): boolean {
  return Boolean(
    process.env.MYSQL_URL ||
      (process.env.MYSQL_HOST && process.env.MYSQL_DATABASE && process.env.MYSQL_USER)
  );
}

export function getMysqlPool(): Pool | null {
  if (globalPool) return globalPool;
  if (!isMysqlConfigured()) return null;

  const common = {
    waitForConnections: true,
    connectionLimit: Number(process.env.MYSQL_POOL_LIMIT || 10),
    queueLimit: 0,
    decimalNumbers: true,
    timezone: "Z",
    charset: "utf8mb4"
  };

  if (process.env.MYSQL_URL) {
    globalPool = mysql.createPool({
      uri: process.env.MYSQL_URL,
      ...common
    });
    return globalPool;
  }

  globalPool = mysql.createPool({
    host: process.env.MYSQL_HOST,
    port: Number(process.env.MYSQL_PORT || 3306),
    database: process.env.MYSQL_DATABASE,
    user: process.env.MYSQL_USER,
    password: process.env.MYSQL_PASSWORD || "",
    ...(process.env.MYSQL_SSL === "true" ? { ssl: { rejectUnauthorized: false } } : {}),
    ...common
  });

  return globalPool;
}

export function toMysqlDatetime(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  const date = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toISOString().slice(0, 23).replace("T", " ");
}

export function serializeColumnValue(table: string, col: string, value: unknown): unknown {
  if (value === undefined) return null;
  if (value === null) return null;

  const meta = getTableMeta(table);
  if (meta.jsonCols.has(col)) {
    return typeof value === "string" ? value : JSON.stringify(value);
  }
  if (meta.boolCols.has(col)) {
    return value ? 1 : 0;
  }
  if (meta.dateCols.has(col)) {
    return toMysqlDatetime(value);
  }
  return value;
}

export function deserializeRow(table: string, row: Record<string, unknown>): Record<string, unknown> {
  const meta = getTableMeta(table);
  const out: Record<string, unknown> = {};
  for (const [col, val] of Object.entries(row)) {
    if (val === null || val === undefined) {
      out[col] = val ?? null;
      continue;
    }
    if (meta.jsonCols.has(col)) {
      if (typeof val === "string") {
        try {
          out[col] = JSON.parse(val);
        } catch {
          out[col] = val;
        }
      } else {
        out[col] = val;
      }
      continue;
    }
    if (meta.boolCols.has(col)) {
      out[col] = Boolean(val);
      continue;
    }
    if (meta.dateCols.has(col)) {
      if (val instanceof Date) {
        out[col] = val.toISOString();
      } else {
        const parsed = new Date(String(val));
        out[col] = Number.isNaN(parsed.getTime()) ? String(val) : parsed.toISOString();
      }
      continue;
    }
    out[col] = val;
  }
  return out;
}

export async function withMysqlTransaction<T>(
  fn: (conn: PoolConnection) => Promise<T>
): Promise<T> {
  const pool = getMysqlPool();
  if (!pool) {
    throw new Error("MySQL database is not configured.");
  }
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const res = await fn(conn);
    await conn.commit();
    return res;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function mysqlQuery<T extends RowDataPacket>(
  sql: string,
  params: unknown[] = []
): Promise<T[]> {
  const pool = getMysqlPool();
  if (!pool) throw new Error("MySQL database is not configured.");
  const [rows] = await pool.execute<T[]>(sql, params as any[]);
  return rows;
}

export async function mysqlExecute(
  sql: string,
  params: unknown[] = []
): Promise<ResultSetHeader> {
  const pool = getMysqlPool();
  if (!pool) throw new Error("MySQL database is not configured.");
  const [res] = await pool.execute<ResultSetHeader>(sql, params as any[]);
  return res;
}
