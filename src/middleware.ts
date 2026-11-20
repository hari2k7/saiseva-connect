import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  SESSION_COOKIE,
  SESSION_RENEW_AFTER,
  sessionCookieOptions,
  signSession,
  verifySession,
} from "@/lib/session-token";

// Runs on the Edge: checks the cookie's signature only (no database here).
// Pages, actions and API routes then check the account in the database via getSession().
export async function middleware(request: NextRequest) {
  // Crash reports may come from the login page, before anyone is logged in.
  if (request.nextUrl.pathname === "/api/client-errors") return NextResponse.next();

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const claims = await verifySession(token);

  if (!claims) {
    const isApi = request.nextUrl.pathname.startsWith("/api/");
    const res = isApi
      ? NextResponse.json({ error: "Login required" }, { status: 401 })
      : NextResponse.redirect(new URL("/", request.url));
    if (token) res.cookies.delete(SESSION_COOKIE); // old unsigned or expired cookie
    return res;
  }

  const res = NextResponse.next();

  // Sliding expiry: re-issue the cookie once a day so active users stay logged in.
  const now = Math.floor(Date.now() / 1000);
  if (now - claims.iat > SESSION_RENEW_AFTER) {
    res.cookies.set(SESSION_COOKIE, await signSession(claims.uid, claims.tv), sessionCookieOptions);
  }

  return res;
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/activities/:path*",
    "/operator/:path*",
    "/admin/:path*",
    "/api/:path*",
  ],
};
