/**
 * Refund bookkeeping. A booking can be paid by several Stripe payments (deposit, balance),
 * and each charge has its own running "amount refunded" in Stripe. Every time we learn a
 * charge's total (from our own refund call or a `charge.refunded` webhook) we record only the
 * part we haven't recorded yet, so the same refund is never counted twice, whichever path
 * sees it first, and refunds made in the Stripe Dashboard are still picked up.
 */

/** New refund amount to record for a charge, given what we've already recorded for it. */
export function chargeRefundDelta(
  alreadyRecordedForChargeCents: number,
  chargeAmountRefundedCents: number,
): number {
  return Math.max(0, chargeAmountRefundedCents - alreadyRecordedForChargeCents);
}

/**
 * The booking's refunded total. `ledgerRefundedCents` is the sum of recorded refund rows;
 * the existing total is kept as a floor for bookings refunded before per-charge rows existed.
 */
export function bookingRefundedTotal(params: {
  amountPaidCents: number;
  existingRefundedCents: number;
  ledgerRefundedCents: number;
}): number {
  return Math.min(
    params.amountPaidCents,
    Math.max(params.existingRefundedCents, params.ledgerRefundedCents),
  );
}

export type RefundablePayment = {
  paymentIntentId: string;
  refundableCents: number;
};

/**
 * Picks the payment to refund from: the newest one that can cover the whole amount on its
 * own (one Stripe refund per request keeps the idempotency key meaningful). Returns null with
 * the largest single amount available when no payment can cover it.
 */
export function pickPaymentToRefund(
  newestFirst: readonly RefundablePayment[],
  amountCents: number,
):
  | { payment: RefundablePayment }
  | { payment: null; largestRefundableCents: number } {
  const payment = newestFirst.find((p) => p.refundableCents >= amountCents);
  if (payment) return { payment };
  return {
    payment: null,
    largestRefundableCents: Math.max(
      0,
      ...newestFirst.map((p) => p.refundableCents),
    ),
  };
}
