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
    req.cookies.has("sr_session") || req.cookies.has("fit_planner_session");

  if (pathname.startsWith("/app")) {
    if (!hasSessionCookie) {
      const loginUrl = new URL("/auth/login", req.url);
      loginUrl.searchParams.set("next", pathname + search);
      return NextResponse.redirect(loginUrl);
    }
  }

  if (pathname.startsWith("/admin")) {
    return NextResponse.redirect(new URL("/", req.url));
  }

  const res = NextResponse.next();
  const isStaging = process.env.APP_ENV === "preview" || process.env.APP_ENV === "staging";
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
