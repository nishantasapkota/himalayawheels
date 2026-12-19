import type Stripe from "stripe";

/**
 * What a Checkout Session means for the hold it belongs to:
 * - `open`: the customer can still pay; expire it before abandoning the hold.
 * - `closed`: no payment can arrive any more (expired, or its payment failed).
 * - `paid_or_processing`: money was taken or is still settling. The webhook will settle
 *   the booking; never open another checkout for the same thing in the meantime.
 */
export type CheckoutSessionState = "open" | "closed" | "paid_or_processing";

const FAILED_PAYMENT_INTENT_STATUSES = new Set([
  "requires_payment_method",
  "canceled",
]);

export function classifyCheckoutSession(
  session: Pick<
    Stripe.Checkout.Session,
    "status" | "payment_status" | "payment_intent"
  >,
): CheckoutSessionState {
  if (session.status === "open") return "open";
  if (session.status === "expired") return "closed";
  // `complete`: paid, or a delayed method (e.g. bank debit) still settling, or one that failed.
  if (
    session.payment_status === "paid" ||
    session.payment_status === "no_payment_required"
  ) {
    return "paid_or_processing";
  }
  const intent = session.payment_intent;
  if (
    intent &&
    typeof intent === "object" &&
    FAILED_PAYMENT_INTENT_STATUSES.has(intent.status)
  ) {
    return "closed";
  }
  // Unknown or still processing: treat as money in flight (fail safe).
  return "paid_or_processing";
}
