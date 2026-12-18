import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createMysqlAdminClient } from "@/lib/db/queryBuilder";
import { getOAuthOrigin, setSessionCookies, verifyOAuthStateCookie } from "@/lib/auth/session";
import { generateReferralCode } from "@/lib/auth/profileMapper";
import { sendTransactionalEmail } from "@/lib/email/resendClient";
import { getAccountWelcomeEmailHtml } from "@/lib/email/templates";

async function exchangeGoogleCode(code: string, redirectUri: string) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new Error("Google OAuth credentials missing.");

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code"
    })
  });
  const tokenJson = await tokenRes.json();
  if (!tokenRes.ok || !tokenJson.access_token) {
    throw new Error(tokenJson.error_description || "Failed to exchange Google OAuth token.");
  }

  const userRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
    headers: { Authorization: `Bearer ${tokenJson.access_token}` }
  });
  const userJson = await userRes.json();
  if (!userRes.ok || !userJson.email) {
    throw new Error("Could not retrieve email from Google account.");
  }

  return {
    email: String(userJson.email).trim().toLowerCase(),
    name: String(userJson.name || userJson.email.split("@")[0]),
    avatarUrl: userJson.picture ? String(userJson.picture) : undefined
  };
}

async function exchangeFacebookCode(code: string, redirectUri: string) {
  const appId = process.env.FACEBOOK_APP_ID;
  const appSecret = process.env.FACEBOOK_APP_SECRET;
  if (!appId || !appSecret) throw new Error("Facebook OAuth credentials missing.");

  const tokenUrl = new URL("https://graph.facebook.com/v19.0/oauth/access_token");
  tokenUrl.searchParams.set("client_id", appId);
  tokenUrl.searchParams.set("client_secret", appSecret);
  tokenUrl.searchParams.set("redirect_uri", redirectUri);
  tokenUrl.searchParams.set("code", code);

  const tokenRes = await fetch(tokenUrl.toString());
  const tokenJson = await tokenRes.json();
  if (!tokenRes.ok || !tokenJson.access_token) {
    throw new Error(tokenJson.error?.message || "Failed to exchange Facebook token.");
  }

  const profileUrl = new URL("https://graph.facebook.com/me");
  profileUrl.searchParams.set("fields", "id,name,email,picture.type(large)");
  profileUrl.searchParams.set("access_token", tokenJson.access_token);
  const profileRes = await fetch(profileUrl.toString());
  const profileJson = await profileRes.json();
  if (!profileRes.ok || !profileJson.email) {
    throw new Error("Facebook account did not provide an email address.");
  }

  return {
    email: String(profileJson.email).trim().toLowerCase(),
    name: String(profileJson.name || profileJson.email.split("@")[0]),
    avatarUrl: profileJson.picture?.data?.url ? String(profileJson.picture.data.url) : undefined
  };
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider } = await context.params;
  const origin = getOAuthOrigin(req);
  const errorParam = req.nextUrl.searchParams.get("error");
  if (errorParam) {
    const msg = errorParam === "access_denied" ? "Sign-in was cancelled." : errorParam;
    return NextResponse.redirect(`${origin}/auth/login?error=${encodeURIComponent(msg)}`);
  }

  const code = req.nextUrl.searchParams.get("code");
  const returnedState = req.nextUrl.searchParams.get("state");
  const stateData = verifyOAuthStateCookie(req.cookies.get("sr_oauth_state")?.value);

  if (!code || !stateData || stateData.provider !== provider || stateData.nonce !== returnedState) {
    return NextResponse.redirect(
      `${origin}/auth/login?error=${encodeURIComponent("OAuth session expired or invalid. Please try again.")}`
    );
  }

  const db = createMysqlAdminClient();
  if (!db) {
    return NextResponse.redirect(`${origin}/auth/login?error=${encodeURIComponent("Database unavailable.")}`);
  }

  try {
    const redirectUri = `${origin}/api/auth/callback/${provider}`;
    const oauthUser =
      provider === "google"
        ? await exchangeGoogleCode(code, redirectUri)
        : await exchangeFacebookCode(code, redirectUri);

    const { data: existing } = await db
      .from("profiles")
      .select("id, email, full_name, avatar_url, role, auth_providers")
      .eq("email", oauthUser.email)
      .maybeSingle();

    let userId: string;
    let role = "customer";

    if (existing) {
      userId = String(existing.id);
      role = String(existing.role || "customer");
      const currentProviders = Array.isArray(existing.auth_providers)
        ? existing.auth_providers.map(String)
        : ["email"];
      const mergedProviders = [...new Set([...currentProviders, provider])];

      const { error: updateError } = await db
        .from("profiles")
        .update({
          email_verified: true,
          auth_providers: mergedProviders,
          full_name: existing.full_name || oauthUser.name,
          avatar_url: existing.avatar_url || oauthUser.avatarUrl || null,
          updated_at: new Date().toISOString()
        })
        .eq("id", userId);
      if (updateError) throw new Error(updateError.message);
    } else {
      userId = crypto.randomUUID();
      const { error: insertError } = await db.from("profiles").insert({
        id: userId,
        email: oauthUser.email,
        email_verified: true,
        auth_providers: [provider],
        full_name: oauthUser.name,
        avatar_url: oauthUser.avatarUrl || null,
        role: "customer",
        membership_status: "free",
        membership_tier: "yearly",
        is_demo_account: false,
        referral_code: generateReferralCode(),
        timezone: "Europe/Zurich",
        notification_preferences: {
          in_app: true,
          email_expiry: true,
          email_workout: true,
          email_referral: true
        }
      });
      if (insertError) throw new Error(insertError.message);

      void sendTransactionalEmail({
        to: oauthUser.email,
        subject: "Welcome to Shape Radar — Your account is ready",
        html: getAccountWelcomeEmailHtml({
          athleteName: oauthUser.name,
          email: oauthUser.email,
          actionUrl: `${origin}${stateData.next}`,
          requiresVerification: false
        })
      });
    }

    const res = NextResponse.redirect(`${origin}${stateData.next}`);
    res.cookies.set("sr_oauth_state", "", { path: "/", maxAge: 0 });
    setSessionCookies(res, { id: userId, email: oauthUser.email, role });
    return res;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "OAuth sign-in failed.";
    return NextResponse.redirect(`${origin}/auth/login?error=${encodeURIComponent(msg)}`);
  }
}
