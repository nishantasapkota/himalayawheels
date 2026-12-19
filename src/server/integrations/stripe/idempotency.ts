/**
 * Idempotency keys for requests we send to Stripe. Stripe keeps a key for at least 24 hours
 * and answers a repeat of the same request with the original result instead of acting again.
 *
 * The Stripe SDK already adds its own key when it retries a network failure; these keys also
 * cover our code running the same operation twice (double submits, retries after an error
 * that happened after Stripe had already succeeded, two tabs).
 */

/** One Checkout Session per booking, or per staff payment request on that booking. */
export function checkoutSessionIdempotencyKey(params: {
  bookingId: string;
  paymentRequestId?: string;
}): string {
  return `hw-checkout:${params.bookingId}:${params.paymentRequestId ?? "booking"}`;
}

/**
 * One refund per refund request. `requestId` is created when staff open the refund form, so a
 * double click or a retry of the same form sends the same key, while a new refund gets a new one.
 */
export function refundIdempotencyKey(params: {
  bookingId: string;
  requestId: string;
}): string {
  return `hw-refund:${params.bookingId}:${params.requestId}`;
}

/**
 * Stripe refused because the idempotency key was already used: either the same request is
 * still in progress, or the key was sent earlier with different details (e.g. another amount).
 */
export class StripeIdempotencyConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StripeIdempotencyConflictError";
  }
}
