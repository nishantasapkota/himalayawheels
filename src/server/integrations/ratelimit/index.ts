import "server-only";
import crypto from "node:crypto";
import { headers } from "next/headers";
import { env } from "@/config/env";
import { MemoryRateLimiter } from "./memory";
import type { RateLimiter, RateLimitResult } from "./types";
import { UpstashRestRateLimiter } from "./upstash";

let cachedLimiter: RateLimiter | null = null;

export function getRateLimiter(): RateLimiter {
  if (cachedLimiter) return cachedLimiter;

  if (env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN) {
    cachedLimiter = new UpstashRestRateLimiter(
      env.UPSTASH_REDIS_REST_URL,
      env.UPSTASH_REDIS_REST_TOKEN,
    );
  } else {
    cachedLimiter = new MemoryRateLimiter();
  }

  return cachedLimiter;
}

/**
 * Resolves the client IP without trusting client-supplied X-Forwarded-For entries.
 *
 * Each trusted proxy appends the address it received the connection from, so the
 * real client is the entry `trustedProxyCount` positions from the RIGHT. Anything to
 * its left can be forged by the client (e.g. `X-Forwarded-For: 1.2.3.4`), so the
 * leftmost value is never used unless it is also the trusted position.
 */
export function extractClientIp(
  requestHeaders: Headers,
  trustedProxyCount: number = env.TRUSTED_PROXY_COUNT,
): string {
  if (trustedProxyCount > 0) {
    const forwarded = requestHeaders.get("x-forwarded-for");
    if (forwarded) {
      const hops = forwarded
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean);
      const index = hops.length - trustedProxyCount;
      const candidate = hops[Math.max(0, index)];
      if (candidate) return candidate;
    }
    const realIp = requestHeaders.get("x-real-ip")?.trim();
    if (realIp) return realIp;
  }
  return "unknown";
}

export async function enforceActionRateLimit(
  bucket: string,
  maxRequests: number,
  windowSeconds: number,
): Promise<RateLimitResult> {
  const hdrs = await headers();
  const ip = extractClientIp(hdrs);
  return getRateLimiter().limit(`${bucket}:${ip}`, maxRequests, windowSeconds);
}

/**
 * Shared limits for every unauthenticated form that sends email (contact, flight,
 * custom trip, vehicle rental, transfer). Applied IN ADDITION to the per-form bucket so
 * one IP cannot multiply its email budget by spreading requests across forms, and so a
 * single victim address cannot be flooded with acknowledgement emails from many IPs.
 */
export async function enforcePublicInquiryEmailLimits(
  recipientEmail: unknown,
): Promise<RateLimitResult> {
  const perIp = await enforceActionRateLimit("public_inquiry_any", 6, 600);
  if (!perIp.allowed) return perIp;

  const normalized =
    typeof recipientEmail === "string" ? recipientEmail.trim().toLowerCase() : "";
  if (!normalized) return perIp;

  const recipientHash = crypto.createHash("sha256").update(normalized).digest("hex");
  return getRateLimiter().limit(`inquiry_recipient:${recipientHash}`, 3, 3600);
}

export type { RateLimiter, RateLimitResult } from "./types";
