import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const NOINDEX_PATHS = [
  "/app",
  "/admin",
  "/api",
  "/membership/payment-pending",
  "/membership/failed",
  "/membership/cancelled",
  "/membership/sandbox-checkout"
];

export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  const hasSessionCookie =
    req.cookies.has("fit_planner_session") ||
    Array.from(req.cookies.getAll()).some(
      (c) => c.name.startsWith("sb-") && c.name.includes("-auth-token")
    );

  // 1. Guard athlete app routes (/app/*)
  if (pathname.startsWith("/app")) {
    if (!hasSessionCookie) {
      const loginUrl = new URL("/auth/login", req.url);
      loginUrl.searchParams.set("next", pathname + search);
      return NextResponse.redirect(loginUrl);
    }
  }

  // 2. Deprecate legacy /admin/* URLs (real admin portal is at /app/admin/payments)
  if (pathname.startsWith("/admin")) {
    return NextResponse.redirect(new URL("/", req.url));
  }

  const res = NextResponse.next();

  // 3. Prevent indexing of private member portals, APIs, checkout status pages, and preview/staging deployments
  const isStaging = process.env.VERCEL_ENV === "preview";
  const isPrivatePath = NOINDEX_PATHS.some((prefix) => pathname.startsWith(prefix));
  if (isStaging || isPrivatePath) {
    res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  }

  return res;
}

export const config = {
  matcher: [
    "/app/:path*",
    "/admin/:path*",
    "/api/:path*",
    "/membership/:path*"
  ]
};
