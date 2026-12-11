type BrowserFilter = {
  kind: "cmp" | "in" | "is";
  col: string;
  op?: "=" | "!=" | ">" | ">=" | "<" | "<=" | "LIKE";
  negate?: boolean;
  value?: unknown;
  values?: unknown[];
};

class BrowserTableQuery implements PromiseLike<{ data: any; error: { message: string } | null }> {
  private op: "select" | "insert" | "update" | "upsert" | "delete" = "select";
  private selectCols = "*";
  private returnSelected = false;
  private payload: Record<string, unknown> | Record<string, unknown>[] | undefined;
  private onConflict: string | undefined;
  private filters: BrowserFilter[] = [];
  private orders: Array<{ col: string; asc: boolean }> = [];
  private limitNum: number | undefined;
  private rowMode: "many" | "single" | "maybeSingle" = "many";

  constructor(private readonly table: string) {}

  select(cols = "*") {
    if (this.op === "insert" || this.op === "update" || this.op === "upsert") {
      this.returnSelected = true;
    } else {
      this.op = "select";
    }
    this.selectCols = cols;
    return this;
  }

  insert(payload: Record<string, unknown> | Record<string, unknown>[]) {
    this.op = "insert";
    this.payload = payload;
    return this;
  }

  update(payload: Record<string, unknown>) {
    this.op = "update";
    this.payload = payload;
    return this;
  }

  upsert(payload: Record<string, unknown> | Record<string, unknown>[], opts?: { onConflict?: string }) {
    this.op = "upsert";
    this.payload = payload;
    this.onConflict = opts?.onConflict;
    return this;
  }

  delete() {
    this.op = "delete";
    return this;
  }

  eq(col: string, value: unknown) {
    this.filters.push({ kind: "cmp", col, op: "=", value });
    return this;
  }

  neq(col: string, value: unknown) {
    this.filters.push({ kind: "cmp", col, op: "!=", value });
    return this;
  }

  gt(col: string, value: unknown) {
    this.filters.push({ kind: "cmp", col, op: ">", value });
    return this;
  }

  gte(col: string, value: unknown) {
    this.filters.push({ kind: "cmp", col, op: ">=", value });
    return this;
  }

  lt(col: string, value: unknown) {
    this.filters.push({ kind: "cmp", col, op: "<", value });
    return this;
  }

  lte(col: string, value: unknown) {
    this.filters.push({ kind: "cmp", col, op: "<=", value });
    return this;
  }

  ilike(col: string, value: string) {
    this.filters.push({ kind: "cmp", col, op: "LIKE", value });
    return this;
  }

  in(col: string, values: unknown[]) {
    this.filters.push({ kind: "in", col, values });
    return this;
  }

  is(col: string, value: unknown) {
    this.filters.push({ kind: "is", col, negate: false, value });
    return this;
  }

  not(col: string, op: string, value: unknown) {
    if (op === "is") this.filters.push({ kind: "is", col, negate: true, value });
    return this;
  }

  order(col: string, opts?: { ascending?: boolean }) {
    this.orders.push({ col, asc: opts?.ascending !== false });
    return this;
  }

  limit(n: number) {
    this.limitNum = n;
    return this;
  }

  single() {
    this.rowMode = "single";
    this.limitNum = 1;
    return this;
  }

  maybeSingle() {
    this.rowMode = "maybeSingle";
    this.limitNum = 1;
    return this;
  }

  then<TResult1 = { data: any; error: { message: string } | null }, TResult2 = never>(
    onfulfilled?: ((value: { data: any; error: { message: string } | null }) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2> {
    return this.execute().then(onfulfilled, onrejected);
  }

  private async execute(): Promise<{ data: any; error: { message: string } | null }> {
    if (typeof window === "undefined") {
      return { data: null, error: { message: "Browser DB client cannot execute during SSR" } };
    }

    try {
      const res = await fetch("/api/member/db", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          table: this.table,
          op: this.op,
          selectCols: this.selectCols,
          returnSelected: this.returnSelected,
          payload: this.payload,
          onConflict: this.onConflict,
          filters: this.filters,
          orders: this.orders,
          limit: this.limitNum,
          rowMode: this.rowMode
        })
      });
      const json = await res.json();
      if (!res.ok && !json.error) {
        return { data: null, error: { message: `Request failed (${res.status})` } };
      }
      return {
        data: json.data ?? null,
        error: json.error ?? null
      };
    } catch (err: unknown) {
      return {
        data: null,
        error: { message: err instanceof Error ? err.message : "Network error" }
      };
    }
  }
}

function buildStorageUrl(bucket: string, relPath: string): string {
  const clean = relPath.replace(/^\/+/, "");
  return `/api/storage/${encodeURIComponent(bucket)}/${clean
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
}

export const dbClient = {
  from(table: string) {
    return new BrowserTableQuery(table);
  },
  storage: {
    from(bucket: string) {
      return {
        async upload(storagePath: string, file: File, _opts?: { upsert?: boolean }) {
          void _opts;
          try {
            const form = new FormData();
            form.append("path", storagePath);
            form.append("file", file);
            const res = await fetch(`/api/storage/${encodeURIComponent(bucket)}`, {
              method: "POST",
              body: form
            });
            const json = await res.json();
            if (!res.ok) {
              return { data: null, error: { message: json.error || "Upload failed" } };
            }
            return { data: { path: json.path }, error: null };
          } catch (err: unknown) {
            return { data: null, error: { message: err instanceof Error ? err.message : "Upload failed" } };
          }
        },
        getPublicUrl(storagePath: string) {
          return { data: { publicUrl: buildStorageUrl(bucket, storagePath) } };
        },
        async createSignedUrl(storagePath: string, _expiresInSec: number) {
          void _expiresInSec;
          return { data: { signedUrl: buildStorageUrl(bucket, storagePath) }, error: null };
        },
        async remove(paths: string[]) {
          try {
            const res = await fetch(`/api/storage/${encodeURIComponent(bucket)}`, {
              method: "DELETE",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ paths })
            });
            if (!res.ok) {
              const json = await res.json().catch(() => ({}));
              return { data: null, error: { message: json.error || "Delete failed" } };
            }
            return { data: paths, error: null };
          } catch (err: unknown) {
            return { data: null, error: { message: err instanceof Error ? err.message : "Delete failed" } };
          }
        }
      };
    }
  }
};
