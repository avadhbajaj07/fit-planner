import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { mysqlQuery } from "@/lib/db/mysql";

export const SESSION_COOKIE_NAME = "sr_session";
export const PRESENCE_COOKIE_NAME = "fit_planner_session";

export interface SessionJwtPayload {
  sub: string;
  email: string;
  role: string;
  iat: number;
  exp: number;
}

export interface AuthenticatedServerUser {
  id: string;
  email: string;
  role: string;
  email_confirmed_at?: string | null;
  user_metadata: {
    full_name?: string;
    avatar_url?: string;
  };
  app_metadata: {
    provider?: string;
    providers?: string[];
  };
}

function getAuthSecret(): string | null {
  const explicit = process.env.AUTH_SECRET || process.env.SESSION_SECRET || process.env.NEXTAUTH_SECRET;
  if (explicit && explicit.length >= 16) return explicit;

  const isProd = process.env.APP_ENV === "production" || process.env.NODE_ENV === "production";
  if (isProd) {
    // Allow deriving from EUPAGO_CRON_SECRET or MYSQL_PASSWORD only if explicitly configured when AUTH_SECRET omitted?
    // Fail closed if neither AUTH_SECRET nor fallback secret exists in prod.
    const fallback = process.env.AUTH_FALLBACK_SECRET || process.env.CRON_SECRET;
    return fallback || null;
  }

  return "local-dev-insecure-shaperadar-session-secret";
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, "base64url").toString("utf8");
}

export function createSessionToken(payload: { sub: string; email: string; role: string }, ttlSeconds = 60 * 60 * 24 * 30): string {
  const secret = getAuthSecret();
  if (!secret) {
    throw new Error("AUTH_SECRET must be configured in production.");
  }

  const now = Math.floor(Date.now() / 1000);
  const fullPayload: SessionJwtPayload = {
    sub: payload.sub,
    email: payload.email,
    role: payload.role,
    iat: now,
    exp: now + ttlSeconds
  };

  const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = base64UrlEncode(JSON.stringify(fullPayload));
  const sig = crypto.createHmac("sha256", secret).update(`${header}.${body}`).digest("base64url");
  return `${header}.${body}.${sig}`;
}

export function verifySessionToken(token: string): SessionJwtPayload | null {
  try {
    const secret = getAuthSecret();
    if (!secret) return null;

    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [header, body, sig] = parts;
    const expectedSig = crypto.createHmac("sha256", secret).update(`${header}.${body}`).digest("base64url");
    const sigBuf = Buffer.from(sig, "utf8");
    const expBuf = Buffer.from(expectedSig, "utf8");
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }

    const decoded = JSON.parse(base64UrlDecode(body)) as SessionJwtPayload;
    if (!decoded?.sub || !decoded?.email || typeof decoded.exp !== "number") return null;
    if (decoded.exp <= Math.floor(Date.now() / 1000)) return null;
    return decoded;
  } catch {
    return null;
  }
}

export function setSessionCookies(
  res: NextResponse,
  user: { id: string; email: string; role: string }
): void {
  const token = createSessionToken({ sub: user.id, email: user.email, role: user.role });
  const isSecure =
    process.env.NODE_ENV === "production" ||
    (process.env.NEXT_PUBLIC_APP_URL || "").startsWith("https://");

  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecure,
    path: "/",
    maxAge: 60 * 60 * 24 * 30
  });

  res.cookies.set(PRESENCE_COOKIE_NAME, "active", {
    httpOnly: false,
    sameSite: "lax",
    secure: isSecure,
    path: "/",
    maxAge: 60 * 60 * 24 * 30
  });
}

export function clearSessionCookies(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE_NAME, "", { path: "/", maxAge: 0 });
  res.cookies.set(PRESENCE_COOKIE_NAME, "", { path: "/", maxAge: 0 });
}

export async function getAuthenticatedServerUser(
  req: NextRequest
): Promise<AuthenticatedServerUser | null> {
  let token: string | null = null;
  const authHeader = req.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    token = authHeader.slice(7).trim();
  }
  if (!token) {
    token = req.cookies.get(SESSION_COOKIE_NAME)?.value ?? null;
  }
  if (!token) return null;

  const claims = verifySessionToken(token);
  if (!claims) return null;

  try {
    const rows = await mysqlQuery<RowDataPacket>(
      "SELECT `id`, `email`, `full_name`, `avatar_url`, `role`, `email_verified`, `created_at`, `auth_providers` FROM `profiles` WHERE `id` = ? LIMIT 1",
      [claims.sub]
    );
    const row = rows[0];
    if (!row) return null;

    let providers: string[] = ["email"];
    if (Array.isArray(row.auth_providers)) {
      providers = row.auth_providers.map(String);
    } else if (typeof row.auth_providers === "string") {
      try {
        const parsed = JSON.parse(row.auth_providers);
        if (Array.isArray(parsed)) providers = parsed.map(String);
      } catch {}
    }

    return {
      id: String(row.id),
      email: String(row.email),
      role: String(row.role || "customer"),
      email_confirmed_at: row.email_verified ? String(row.created_at || new Date().toISOString()) : null,
      user_metadata: {
        full_name: row.full_name ? String(row.full_name) : undefined,
        avatar_url: row.avatar_url ? String(row.avatar_url) : undefined
      },
      app_metadata: {
        provider: providers[0] || "email",
        providers
      }
    };
  } catch {
    return null;
  }
}

export function createOAuthStateCookie(data: { provider: string; next: string; nonce: string }): string {
  const secret = getAuthSecret() || "local-dev-oauth-state";
  const payload = base64UrlEncode(JSON.stringify({ ...data, iat: Date.now() }));
  const sig = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyOAuthStateCookie(raw: string | undefined): { provider: string; next: string; nonce: string } | null {
  if (!raw) return null;
  try {
    const secret = getAuthSecret() || "local-dev-oauth-state";
    const [payload, sig] = raw.split(".");
    if (!payload || !sig) return null;
    const expected = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    const parsed = JSON.parse(base64UrlDecode(payload));
    if (!parsed?.provider || typeof parsed.iat !== "number") return null;
    if (Date.now() - parsed.iat > 15 * 60 * 1000) return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Resolves the safe public origin for OAuth redirects and cookies so
 * apex (shaperadar.com) and www (www.shaperadar.com) never mismatch cookies.
 */
export function getOAuthOrigin(req: NextRequest): string {
  const rawHost = (req.headers.get("x-forwarded-host") || req.headers.get("host") || "")
    .split(",")[0]
    .trim()
    .toLowerCase();
  const hostname = rawHost.split(":")[0];
  const isAllowed =
    hostname === "shaperadar.com" ||
    hostname === "www.shaperadar.com" ||
    hostname.endsWith(".hostingersite.com") ||
    hostname === "localhost" ||
    hostname === "127.0.0.1";

  if (isAllowed && rawHost) {
    const proto =
      req.headers.get("x-forwarded-proto")?.split(",")[0].trim() ||
      (hostname === "localhost" || hostname === "127.0.0.1" ? "http" : "https");
    return `${proto}://${rawHost}`;
  }

  return (process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin).replace(/\/$/, "");
}
