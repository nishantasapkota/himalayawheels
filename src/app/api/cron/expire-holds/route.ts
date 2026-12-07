import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { env } from "@/config/env";
import { expireStaleHolds } from "@/server/services/booking.service";

function isAuthorizedCronRequest(request: Request): boolean {
  const secret = env.CRON_SECRET;
  if (!secret) return false;

  const header = request.headers.get("authorization");
  if (!header || !header.startsWith("Bearer ")) return false;

  const provided = Buffer.from(header.slice("Bearer ".length));
  const expected = Buffer.from(secret);
  if (provided.length !== expected.length) return false;

  return crypto.timingSafeEqual(provided, expected);
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!isAuthorizedCronRequest(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const result = await expireStaleHolds();
    return NextResponse.json({ ok: true, expiredCount: result.expiredCount });
  } catch {
    return NextResponse.json({ error: "Failed to expire unpaid checkouts." }, { status: 500 });
  }
}
