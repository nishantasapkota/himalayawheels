import "server-only";
import type { RateLimiter, RateLimitResult } from "./types";

/**
 * In-memory sliding-window rate limiter for local development and tests.
 * Uses a bounded Map with periodic cleanup so memory cannot grow unbounded.
 */
export class MemoryRateLimiter implements RateLimiter {
  private readonly buckets = new Map<string, number[]>();

  async limit(key: string, maxRequests: number, windowSeconds: number): Promise<RateLimitResult> {
    const now = Date.now();
    const windowMs = windowSeconds * 1000;
    const cutoff = now - windowMs;

    const existing = this.buckets.get(key) ?? [];
    const recent = existing.filter((ts) => ts > cutoff);

    if (recent.length >= maxRequests) {
      this.buckets.set(key, recent);
      const oldest = recent[0] ?? now;
      return {
        allowed: false,
        remaining: 0,
        resetAt: new Date(oldest + windowMs),
      };
    }

    recent.push(now);
    this.buckets.set(key, recent);

    if (this.buckets.size > 5000) {
      for (const [k, timestamps] of this.buckets) {
        if (timestamps.length === 0 || timestamps[timestamps.length - 1] <= cutoff) {
          this.buckets.delete(k);
        }
      }
    }

    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - recent.length),
      resetAt: new Date(now + windowMs),
    };
  }
}
