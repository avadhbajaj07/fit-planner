import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createOAuthStateCookie } from "@/lib/auth/session";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider } = await context.params;
  const origin = (process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin).replace(/\/$/, "");
  const rawNext = req.nextUrl.searchParams.get("next") || "/app/today";
  const safeNext = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/app/today";

  if (provider !== "google" && provider !== "facebook") {
    return NextResponse.redirect(`${origin}/auth/login?error=${encodeURIComponent("Unsupported OAuth provider.")}`);
  }

  const nonce = crypto.randomBytes(16).toString("hex");
  const signedState = createOAuthStateCookie({ provider, next: safeNext, nonce });

  let authUrl: string;
  if (provider === "google") {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) {
      return NextResponse.redirect(
        `${origin}/auth/login?error=${encodeURIComponent("Google Sign-In is not configured yet (missing GOOGLE_CLIENT_ID).")}`
      );
    }
    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.searchParams.set("client_id", clientId);
    url.searchParams.set("redirect_uri", `${origin}/api/auth/callback/google`);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("scope", "openid email profile");
    url.searchParams.set("access_type", "offline");
    url.searchParams.set("prompt", "select_account");
    url.searchParams.set("state", nonce);
    authUrl = url.toString();
  } else {
    const appId = process.env.FACEBOOK_APP_ID;
    if (!appId) {
      return NextResponse.redirect(
        `${origin}/auth/login?error=${encodeURIComponent("Facebook Sign-In is not configured yet (missing FACEBOOK_APP_ID).")}`
      );
    }
    const url = new URL("https://www.facebook.com/v19.0/dialog/oauth");
    url.searchParams.set("client_id", appId);
    url.searchParams.set("redirect_uri", `${origin}/api/auth/callback/facebook`);
    url.searchParams.set("scope", "email,public_profile");
    url.searchParams.set("state", nonce);
    authUrl = url.toString();
  }

  const res = NextResponse.redirect(authUrl);
  res.cookies.set("sr_oauth_state", signedState, {
    httpOnly: true,
    sameSite: "lax",
    secure: origin.startsWith("https://"),
    path: "/",
    maxAge: 900
  });
  return res;
}
