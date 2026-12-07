import "server-only";
import type { RateLimiter, RateLimitResult } from "./types";

/**
 * Zero-dependency Upstash Redis REST fixed-window rate limiter.
 * Uses Upstash's HTTP pipeline API (INCR + EXPIRE) so no extra SDK is needed.
 */
export class UpstashRestRateLimiter implements RateLimiter {
  private readonly baseUrl: string;
  private readonly token: string;

  constructor(baseUrl: string, token: string) {
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.token = token;
  }

  async limit(key: string, maxRequests: number, windowSeconds: number): Promise<RateLimitResult> {
    const windowBucket = Math.floor(Date.now() / (windowSeconds * 1000));
    const redisKey = `hw:rl:${key}:${windowBucket}`;
    const resetAt = new Date((windowBucket + 1) * windowSeconds * 1000);

    const response = await fetch(`${this.baseUrl}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["INCR", redisKey],
        ["EXPIRE", redisKey, windowSeconds],
      ]),
      cache: "no-store",
    });

    if (!response.ok) {
      // Fail open on transient Redis errors rather than locking out real customers,
      // while logging the incident for operators.
      console.error("Upstash rate-limit request failed", { status: response.status });
      return { allowed: true, remaining: maxRequests, resetAt };
    }

    const payload = (await response.json()) as Array<{ result?: number }>;
    const count = Number(payload[0]?.result ?? 1);
    const allowed = count <= maxRequests;

    return {
      allowed,
      remaining: Math.max(0, maxRequests - count),
      resetAt,
    };
  }
}
