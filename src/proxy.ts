import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";

/**
 * Next.js 16 proxy (replaces middleware.ts).
 *
 * SECURITY: This is ONLY an optimistic first-layer UX redirect based on
 * session cookie presence. It never validates the session signature, expiry,
 * or user role. Every protected page, Server Action, and Route Handler MUST
 * call `requireUser()` / `requireRole()` on the server.
 */
export function proxy(request: NextRequest): NextResponse {
  const sessionCookie = getSessionCookie(request, {
    cookiePrefix: "himalaya-wheels",
  });

  if (!sessionCookie) {
    const signInUrl = new URL("/sign-in", request.url);
    signInUrl.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(signInUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/account/:path*"],
};
