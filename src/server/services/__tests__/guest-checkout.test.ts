import { describe, expect, it } from "vitest";
import {
  buildGuestQuoteUrl,
  deriveGuestQuoteToken,
  isOwnHold,
  MAX_ACTIVE_HOLDS_PER_EMAIL,
  selectHoldsToRelease,
  verifyGuestQuoteToken,
} from "@/server/services/booking.service";
import {
  quotationExpiresAt,
  QUOTATION_VALID_DAYS,
} from "@/server/services/customer.service";

const INQUIRY_ID = "0f8f1c3e-6a51-4c1c-9c55-2b8d6d4f9a10";
const OTHER_INQUIRY_ID = "5b0d7a42-1f0e-4f8a-a2a4-7d1b6f3c2e99";

function hold(id: string, createdAt: string, userId: string | null = null) {
  return { id, userId, createdAt: new Date(createdAt) };
}

const ALL_MINE = (...ids: string[]) => ({ userId: null, browserHoldIds: ids });

describe("unpaid booking limit per email", () => {
  it("allows two unpaid bookings per email per browser or account", () => {
    expect(MAX_ACTIVE_HOLDS_PER_EMAIL).toBe(2);
  });

  it("releases nothing while there is room for one more hold", () => {
    expect(selectHoldsToRelease([], ALL_MINE())).toEqual([]);
    expect(
      selectHoldsToRelease([hold("a", "2026-12-01T00:00:00Z")], ALL_MINE("a")),
    ).toEqual([]);
  });

  it("releases the oldest hold when a new one would make three", () => {
    const released = selectHoldsToRelease(
      [
        hold("newer", "2026-12-01T00:10:00Z"),
        hold("oldest", "2026-12-01T00:00:00Z"),
      ],
      ALL_MINE("newer", "oldest"),
    );
    expect(released.map((h) => h.id)).toEqual(["oldest"]);
  });

  it("releases enough of the oldest holds to get back under the limit", () => {
    const released = selectHoldsToRelease(
      [
        hold("c", "2026-12-01T00:20:00Z"),
        hold("a", "2026-12-01T00:00:00Z"),
        hold("b", "2026-12-01T00:10:00Z"),
      ],
      ALL_MINE("a", "b", "c"),
    );
    expect(released.map((h) => h.id)).toEqual(["a", "b"]);
  });

  it("never releases a hold started from another browser or account", () => {
    // A stranger typing the customer's email starts checkouts from their own browser:
    // the customer's holds are not in the stranger's cookie and not on their account.
    const customersHolds = [
      hold("victim-1", "2026-12-01T00:00:00Z", "user-victim"),
      hold("victim-2", "2026-12-01T00:05:00Z"),
    ];
    expect(
      selectHoldsToRelease(customersHolds, {
        userId: "user-attacker",
        browserHoldIds: ["mine"],
      }),
    ).toEqual([]);
    expect(
      selectHoldsToRelease(customersHolds, {
        userId: null,
        browserHoldIds: [],
      }),
    ).toEqual([]);
  });

  it("counts a signed-in customer's holds from any browser as theirs", () => {
    const owner = { userId: "user-1", browserHoldIds: [] };
    expect(isOwnHold(hold("x", "2026-12-01T00:00:00Z", "user-1"), owner)).toBe(
      true,
    );
    expect(isOwnHold(hold("y", "2026-12-01T00:00:00Z", "user-2"), owner)).toBe(
      false,
    );
    const released = selectHoldsToRelease(
      [
        hold("acct-old", "2026-12-01T00:00:00Z", "user-1"),
        hold("acct-new", "2026-12-01T00:10:00Z", "user-1"),
        hold("someone-else", "2026-11-30T00:00:00Z"),
      ],
      owner,
    );
    expect(released.map((h) => h.id)).toEqual(["acct-old"]);
  });
});

describe("guest quotation links", () => {
  it("accepts the token derived for the same inquiry only", () => {
    const token = deriveGuestQuoteToken(INQUIRY_ID);
    expect(verifyGuestQuoteToken(INQUIRY_ID, token)).toBe(true);
    expect(verifyGuestQuoteToken(INQUIRY_ID, token.toUpperCase())).toBe(true);
    expect(verifyGuestQuoteToken(OTHER_INQUIRY_ID, token)).toBe(false);
  });

  it("rejects missing, malformed and tampered tokens", () => {
    const token = deriveGuestQuoteToken(INQUIRY_ID);
    expect(verifyGuestQuoteToken(INQUIRY_ID, undefined)).toBe(false);
    expect(verifyGuestQuoteToken(INQUIRY_ID, "")).toBe(false);
    expect(verifyGuestQuoteToken(INQUIRY_ID, `${token}00`)).toBe(false);
    expect(verifyGuestQuoteToken(INQUIRY_ID, "z".repeat(64))).toBe(false);
    const flipped = `${token.slice(0, -1)}${token.endsWith("0") ? "1" : "0"}`;
    expect(verifyGuestQuoteToken(INQUIRY_ID, flipped)).toBe(false);
  });

  it("is not the same token as a booking link for the same id", async () => {
    const { deriveGuestAccessToken } =
      await import("@/server/services/booking.service");
    expect(deriveGuestQuoteToken(INQUIRY_ID)).not.toBe(
      deriveGuestAccessToken(INQUIRY_ID, ""),
    );
  });

  it("builds a public quote URL that carries the token", () => {
    const url = new URL(buildGuestQuoteUrl(INQUIRY_ID));
    expect(url.pathname).toBe(`/quote/${INQUIRY_ID}`);
    expect(
      verifyGuestQuoteToken(
        INQUIRY_ID,
        url.searchParams.get("token") ?? undefined,
      ),
    ).toBe(true);
  });

  it("expires a quotation after the validity window", () => {
    const quotedAt = "2026-11-01T00:00:00.000Z";
    const expiresAt = quotationExpiresAt(quotedAt);
    expect(expiresAt?.getTime()).toBe(
      Date.parse(quotedAt) + QUOTATION_VALID_DAYS * 86_400_000,
    );
    expect(quotationExpiresAt("not a date")).toBeNull();
  });
});
