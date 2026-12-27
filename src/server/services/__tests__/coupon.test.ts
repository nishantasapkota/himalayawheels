import { describe, expect, it } from "vitest";
import {
  checkCoupon,
  couponDiscountCents,
  normalizeCouponCode,
  type CouponRules,
} from "@/lib/coupons";
import { applyCouponToSnapshot } from "@/server/services/coupon.service";
import { adminCouponInputSchema } from "@/server/validators/admin";

const coupon = (over: Partial<CouponRules> = {}): CouponRules => ({
  code: "DASHAIN10",
  discountType: "percent",
  discountValue: 10,
  startsOn: null,
  endsOn: null,
  minSpendCents: null,
  maxUses: null,
  appliesTo: ["tour", "transfer", "quotation"],
  isActive: true,
  ...over,
});

const snapshot = (totalCents: number) => ({
  version: 1 as const,
  currency: "AUD" as const,
  lines: [{ label: "Trip", quantity: 1, unitCents: totalCents, totalCents }],
  adjustments: [{ ruleId: null, label: "Round-trip discount (-10%)", amountCents: -500 }],
  totalCents,
  depositCents: 0,
  computedAt: "2026-12-27T00:00:00.000Z",
});

const at = { target: "tour" as const, subtotalCents: 20_000, todayNepal: "2026-12-27" };

describe("coupon rules", () => {
  it("ignores case and spaces in codes", () => {
    expect(normalizeCouponCode("  dashain 10 ")).toBe("DASHAIN10");
  });

  it("accepts a coupon with no limits", () => {
    expect(checkCoupon(coupon(), at)).toBeNull();
  });

  it("rejects switched-off coupons without saying they exist", () => {
    expect(checkCoupon(coupon({ isActive: false }), at)).toMatch(/isn't valid/);
  });

  it("includes both the first and last day", () => {
    const c = coupon({ startsOn: "2026-12-27", endsOn: "2026-12-28" });
    expect(checkCoupon(c, { ...at, todayNepal: "2026-12-26" })).toMatch(/isn't active yet/);
    expect(checkCoupon(c, { ...at, todayNepal: "2026-12-27" })).toBeNull();
    expect(checkCoupon(c, { ...at, todayNepal: "2026-12-28" })).toBeNull();
    expect(checkCoupon(c, { ...at, todayNepal: "2026-12-29" })).toMatch(/expired/);
  });

  it("only works on the chosen services", () => {
    const c = coupon({ appliesTo: ["quotation", "transfer"] });
    expect(checkCoupon(c, at)).toBe("This coupon code only works on transfers and quotations.");
    expect(checkCoupon(c, { ...at, target: "quotation" })).toBeNull();
  });

  it("applies the minimum spend to the price before the discount", () => {
    const c = coupon({ minSpendCents: 20_000 });
    expect(checkCoupon(c, at)).toBeNull();
    expect(checkCoupon(c, { ...at, subtotalCents: 19_999 })).toMatch(/minimum spend/);
  });

  it("rounds percentage discounts to whole cents", () => {
    expect(couponDiscountCents(coupon({ discountValue: 15 }), 9_999)).toBe(1_500);
    expect(couponDiscountCents(coupon({ discountType: "fixed", discountValue: 2_500 }), 9_999)).toBe(2_500);
  });
});

describe("applyCouponToSnapshot", () => {
  it("adds the discount after existing adjustments", () => {
    const res = applyCouponToSnapshot(snapshot(20_000), coupon(), {
      paymentMode: "full",
      depositPercent: 30,
    });
    if (!res.ok) throw new Error(res.error);
    expect(res.discountCents).toBe(2_000);
    expect(res.amountDueNowCents).toBe(18_000);
    expect(res.snapshot.totalCents).toBe(18_000);
    expect(res.snapshot.adjustments).toHaveLength(2);
    expect(res.snapshot.adjustments[1]).toEqual({
      ruleId: null,
      label: "Coupon DASHAIN10 (-10%)",
      amountCents: -2_000,
    });
  });

  it("works out the deposit from the discounted total", () => {
    const res = applyCouponToSnapshot(snapshot(20_000), coupon(), {
      paymentMode: "deposit",
      depositPercent: 30,
    });
    if (!res.ok) throw new Error(res.error);
    expect(res.snapshot.depositCents).toBe(5_400);
    expect(res.amountDueNowCents).toBe(5_400);
  });

  it("never lets the payment drop below Stripe's 50 cent minimum", () => {
    const fixed = (discountValue: number) => coupon({ discountType: "fixed", discountValue });
    const full = { paymentMode: "full" as const, depositPercent: 30 };
    expect(applyCouponToSnapshot(snapshot(5_000), fixed(4_950), full).ok).toBe(true);
    expect(applyCouponToSnapshot(snapshot(5_000), fixed(4_951), full).ok).toBe(false);
    expect(applyCouponToSnapshot(snapshot(5_000), fixed(9_000), full).ok).toBe(false);
    // The deposit is what is charged now, so it must clear the minimum too.
    expect(
      applyCouponToSnapshot(snapshot(5_000), fixed(4_900), {
        paymentMode: "deposit",
        depositPercent: 30,
      }).ok,
    ).toBe(false);
  });
});

describe("adminCouponInputSchema", () => {
  const input = {
    code: " dashain10 ",
    description: "",
    discountType: "percent",
    discountValue: "10",
    startsOn: "",
    endsOn: "",
    minSpend: "",
    maxUses: "",
    appliesTo: ["tour"],
  };

  it("normalises the code and treats blank limits as no limit", () => {
    expect(adminCouponInputSchema.parse(input)).toMatchObject({
      code: "DASHAIN10",
      discountValue: 10,
      startsOn: null,
      endsOn: null,
      minSpendCents: null,
      maxUses: null,
    });
  });

  it("converts dollars to cents", () => {
    expect(
      adminCouponInputSchema.parse({
        ...input,
        discountType: "fixed",
        discountValue: "19.99",
        minSpend: "150",
      }),
    ).toMatchObject({ discountValue: 1_999, minSpendCents: 15_000 });
  });

  it.each([
    ["100 percent", { discountValue: "100" }],
    ["fractional percent", { discountValue: "7.5" }],
    ["a blank discount", { discountValue: "" }],
    ["dates the wrong way round", { startsOn: "2026-12-31", endsOn: "2026-12-01" }],
    ["no services", { appliesTo: [] }],
    ["symbols in the code", { code: "10% OFF!" }],
    ["zero uses", { maxUses: "0" }],
  ])("rejects %s", (_label, over) => {
    expect(adminCouponInputSchema.safeParse({ ...input, ...over }).success).toBe(false);
  });
});
