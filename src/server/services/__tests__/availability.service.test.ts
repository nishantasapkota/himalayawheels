import { describe, expect, it } from "vitest";
import { rangesOverlap } from "@/server/services/availability.service";

describe("availability.service", () => {
  const t = (iso: string) => new Date(iso);

  it("treats intervals as half-open [start, end) so back-to-back bookings do not overlap", () => {
    const aStart = t("2026-10-10T04:00:00Z");
    const aEnd = t("2026-10-12T04:00:00Z");

    // Back-to-back right after
    expect(rangesOverlap(aStart, aEnd, t("2026-10-12T04:00:00Z"), t("2026-10-14T04:00:00Z"))).toBe(
      false,
    );
    // Back-to-back right before
    expect(rangesOverlap(aStart, aEnd, t("2026-10-08T04:00:00Z"), t("2026-10-10T04:00:00Z"))).toBe(
      false,
    );
    // Overlapping by 1 minute
    expect(rangesOverlap(aStart, aEnd, t("2026-10-12T03:59:00Z"), t("2026-10-14T04:00:00Z"))).toBe(
      true,
    );
    // Contained inside
    expect(rangesOverlap(aStart, aEnd, t("2026-10-11T00:00:00Z"), t("2026-10-11T12:00:00Z"))).toBe(
      true,
    );
  });
});
