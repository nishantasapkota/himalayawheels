import { toNextJsHandler } from "better-auth/next-js";
import { NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { withAuthEmailTracking } from "@/server/auth/email-delivery";
import { extractClientIp, getRateLimiter } from "@/server/integrations/ratelimit";

const handler = toNextJsHandler(auth);

const RATE_LIMITED_AUTH_PATHS = [
  "/api/auth/sign-in",
  "/api/auth/sign-up",
  "/api/auth/request-password-reset",
  "/api/auth/forget-password",
  "/api/auth/reset-password",
  "/api/auth/send-verification-email",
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

  const { result: response, emailError } = await withAuthEmailTracking(() => handler.POST(request));

  // Better Auth catches and logs errors inside background/after-transaction email hooks,
  // returning 200 OK even when email delivery failed. Surface real delivery errors so
  // the client never claims an email was sent when the provider rejected it.
  if (
    emailError &&
    (response.ok || pathname.startsWith("/api/auth/send-verification-email"))
  ) {
    console.error("[auth] Email delivery failed during auth request:", {
      pathname,
      error: emailError.message,
    });
    return NextResponse.json(
      {
        code: "EMAIL_DELIVERY_FAILED",
        message:
          "Email delivery failed. Please try resending in a moment or contact support.",
      },
      { status: 502 },
    );
  }

  return response;
}
