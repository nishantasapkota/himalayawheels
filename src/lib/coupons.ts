import { formatAud } from "@/lib/formatters";

/** What a coupon can be used on. "quotation" is any quote staff priced by hand. */
export const COUPON_TARGETS = ["tour", "transfer", "quotation"] as const;
export type CouponTarget = (typeof COUPON_TARGETS)[number];

export const COUPON_TARGET_LABELS: Record<CouponTarget, string> = {
  tour: "Tours",
  transfer: "Transfers",
  quotation: "Quotations",
};

export const COUPON_CODE_PATTERN = /^[A-Z0-9][A-Z0-9_-]{2,29}$/;

/** Stripe rejects AUD card payments below 50 cents, so a coupon can't go lower. */
export const MIN_ONLINE_PAYMENT_CENTS = 50;

export type CouponRules = {
  code: string;
  discountType: "percent" | "fixed";
  /** Whole percent (10 = 10%) or AUD cents. */
  discountValue: number;
  /** Inclusive Nepal calendar dates, checked on the day of checkout. */
  startsOn: string | null;
  endsOn: string | null;
  minSpendCents: number | null;
  maxUses: number | null;
  appliesTo: readonly CouponTarget[];
  isActive: boolean;
};

/** Codes are stored and compared in upper case with no spaces. */
export function normalizeCouponCode(raw: string): string {
  return raw.replace(/\s+/g, "").toUpperCase();
}

export function formatCouponDiscount(
  coupon: Pick<CouponRules, "discountType" | "discountValue">,
): string {
  return coupon.discountType === "percent"
    ? `${coupon.discountValue}%`
    : formatAud(coupon.discountValue);
}

export function couponDiscountCents(
  coupon: Pick<CouponRules, "discountType" | "discountValue">,
  subtotalCents: number,
): number {
  return coupon.discountType === "percent"
    ? Math.round((subtotalCents * coupon.discountValue) / 100)
    : coupon.discountValue;
}

export const INVALID_COUPON_MESSAGE = "This coupon code isn't valid.";

/** Why the coupon can't be used here, or null when it can. Use limits are checked separately. */
export function checkCoupon(
  coupon: CouponRules,
  params: { target: CouponTarget; subtotalCents: number; todayNepal: string },
): string | null {
  if (!coupon.isActive) return INVALID_COUPON_MESSAGE;
  if (coupon.startsOn && params.todayNepal < coupon.startsOn) {
    return "This coupon code isn't active yet.";
  }
  if (coupon.endsOn && params.todayNepal > coupon.endsOn) {
    return "This coupon code has expired.";
  }
  if (!coupon.appliesTo.includes(params.target)) {
    const allowed = COUPON_TARGETS.filter((t) => coupon.appliesTo.includes(t))
      .map((t) => COUPON_TARGET_LABELS[t].toLowerCase())
      .join(" and ");
    return `This coupon code only works on ${allowed}.`;
  }
  if (coupon.minSpendCents !== null && params.subtotalCents < coupon.minSpendCents) {
    return `This coupon code needs a minimum spend of ${formatAud(coupon.minSpendCents)}.`;
  }
  return null;
}
