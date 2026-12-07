import { toNextJsHandler } from "better-auth/next-js";
import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { extractClientIp, getRateLimiter } from "@/server/integrations/ratelimit";

const handler = toNextJsHandler(auth);

const RATE_LIMITED_AUTH_PATHS = [
  "/api/auth/sign-in",
  "/api/auth/sign-up",
  "/api/auth/request-password-reset",
  "/api/auth/forget-password",
];

export const GET = handler.GET;

export async function POST(request: Request): Promise<Response> {
  const pathname = new URL(request.url).pathname;
  const shouldLimit = RATE_LIMITED_AUTH_PATHS.some((prefix) => pathname.startsWith(prefix));

  if (shouldLimit) {
    const ip = extractClientIp(request.headers);
    const result = await getRateLimiter().limit(`auth:${pathname}:${ip}`, 10, 600);
    if (!result.allowed) {
      return NextResponse.json(
        { error: "Too many authentication attempts. Please try again later." },
        { status: 429 },
      );
    }
  }

  return handler.POST(request);
}
