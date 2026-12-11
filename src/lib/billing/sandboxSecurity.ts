import crypto from "crypto";
import { NextRequest } from "next/server";
import { createMysqlAdminClient } from "@/lib/db/queryBuilder";
import { getAuthenticatedServerUser } from "@/lib/auth/session";

export function getSupabaseAdminClient() {
  return createMysqlAdminClient();
}

export async function getAuthenticatedSupabaseUser(req: NextRequest) {
  return getAuthenticatedServerUser(req);
}

/**
 * Determines whether sandbox billing is permitted for the current environment & user.
 * In production (APP_ENV === 'production' || NODE_ENV === 'production'), sandbox is hard-blocked
 * unless ENABLE_SANDBOX_BILLING === 'true' AND userEmail is in SANDBOX_TEST_EMAILS.
 */
export function isSandboxAllowed(userEmail?: string | null): { allowed: boolean; reason?: string } {
  const isProd = process.env.APP_ENV === "production" || process.env.NODE_ENV === "production";

  if (isProd) {
    if (process.env.ENABLE_SANDBOX_BILLING !== "true") {
      return { allowed: false, reason: "Sandbox billing is disabled in production." };
    }
    const allowList = (process.env.SANDBOX_TEST_EMAILS || "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);

    if (!userEmail || !allowList.includes(userEmail.toLowerCase())) {
      return { allowed: false, reason: "User is not an authorized sandbox tester." };
    }
    return { allowed: true };
  }

  const allowList = (process.env.SANDBOX_TEST_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  if (allowList.length > 0 && (!userEmail || !allowList.includes(userEmail.toLowerCase()))) {
    return { allowed: false, reason: "User is not in SANDBOX_TEST_EMAILS." };
  }

  return { allowed: true };
}

function getSandboxSigningSecret(): string | null {
  if (process.env.SANDBOX_WEBHOOK_SECRET) {
    return process.env.SANDBOX_WEBHOOK_SECRET;
  }
  if (process.env.APP_ENV === "production" || process.env.NODE_ENV === "production") {
    return null;
  }
  return process.env.AUTH_SECRET || "local-dev-sandbox-secret";
}

export function signSandboxWebhook(rawBody: string, timestampSec?: number): string | null {
  const secret = getSandboxSigningSecret();
  if (!secret) return null;
  const ts = timestampSec ?? Math.floor(Date.now() / 1000);
  const sig = crypto
    .createHmac("sha256", secret)
    .update(`${ts}.${rawBody}`)
    .digest("hex");
  return `t=${ts},v1=${sig}`;
}

export function verifySandboxWebhookSignature(
  rawBody: string,
  signatureHeader: string
): { valid: boolean; error?: string } {
  const secret = getSandboxSigningSecret();
  if (!secret) {
    return { valid: false, error: "Sandbox webhook secret is not configured." };
  }
  if (!signatureHeader) {
    return { valid: false, error: "Missing sandbox signature header." };
  }

  const parts = Object.fromEntries(
    signatureHeader.split(",").map((kv) => {
      const [k, v] = kv.split("=");
      return [k?.trim(), v?.trim()];
    })
  );

  const ts = Number(parts.t);
  const v1 = parts.v1;
  if (!ts || !v1 || Number.isNaN(ts)) {
    return { valid: false, error: "Malformed sandbox signature header." };
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - ts) > 300) {
    return { valid: false, error: "Webhook signature timestamp expired (replay protection)." };
  }

  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${ts}.${rawBody}`)
    .digest("hex");

  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(v1, "utf8");

  if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
    return { valid: false, error: "Invalid sandbox webhook HMAC signature." };
  }

  return { valid: true };
}
