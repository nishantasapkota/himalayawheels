import { describe, expect, it } from "vitest";
import { MemoryRateLimiter } from "@/server/integrations/ratelimit/memory";
import {
  deriveGuestAccessToken,
  hashAccessToken,
  verifyAccessTokenHash,
} from "@/server/services/booking.service";
import { isWithinFreeCancellationWindow } from "@/server/services/customer.service";

describe("security & rate limiting", () => {
  it("enforces sliding-window rate limits per key", async () => {
    const limiter = new MemoryRateLimiter();
    const r1 = await limiter.limit("contact:1.2.3.4", 2, 60);
    const r2 = await limiter.limit("contact:1.2.3.4", 2, 60);
    const r3 = await limiter.limit("contact:1.2.3.4", 2, 60);
    const otherIp = await limiter.limit("contact:5.6.7.8", 2, 60);

    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(true);
    expect(r3.allowed).toBe(false);
    expect(r3.remaining).toBe(0);
    expect(otherIp.allowed).toBe(true);
  });

  it("verifies HMAC-derived guest booking tokens against SHA-256 hashes in constant time", () => {
    const token = deriveGuestAccessToken("bk-123", "HW-23456789");
    const hash = hashAccessToken(token);

    expect(verifyAccessTokenHash(token, hash)).toBe(true);
    expect(verifyAccessTokenHash(`${token}x`, hash)).toBe(false);
    expect(verifyAccessTokenHash(deriveGuestAccessToken("bk-999", "HW-23456789"), hash)).toBe(
      false,
    );
    expect(verifyAccessTokenHash(token, null)).toBe(false);
  });

  it("evaluates the 24-hour free cancellation cutoff accurately", () => {
    const pickup = new Date("2026-10-15T04:00:00Z");
    const exactly24hBefore = new Date("2026-10-14T04:00:00Z");
    const inside24h = new Date("2026-10-14T04:00:01Z");

    expect(isWithinFreeCancellationWindow(pickup, 24, exactly24hBefore)).toBe(true);
    expect(isWithinFreeCancellationWindow(pickup, 24, inside24h)).toBe(false);
  });
});
