import type Stripe from "stripe";

export type CreateCheckoutSessionInput = {
  bookingId: string;
  reference: string;
  paymentType: "full" | "deposit" | "balance" | "quote";
  paymentRequestId?: string;
  customerEmail: string;
  lineItemName: string;
  lineItemDescription: string;
  amountCents: number;
  expiresAt: Date;
  successUrl: string;
  cancelUrl: string;
  /** See `checkoutSessionIdempotencyKey`. */
  idempotencyKey: string;
};

export type CreatedCheckoutSession = {
  sessionId: string;
  url: string;
};

export type CreateRefundInput = {
  paymentIntentId: string;
  amountCents?: number;
  reason?: "duplicate" | "fraudulent" | "requested_by_customer";
  metadata?: Record<string, string>;
  /** See `refundIdempotencyKey`. */
  idempotencyKey: string;
};

export type CreatedRefund = {
  refundId: string;
  amountCents: number;
  status: string;
  /** True when Stripe answered with the result of an earlier request with the same key. */
  replayed: boolean;
  /** The charge refunded, and Stripe's total refunded on it after this refund, when known. */
  chargeId: string | null;
  chargeAmountRefundedCents: number | null;
};

export type PaymentIntentRefundable = {
  paymentIntentId: string;
  chargeId: string | null;
  /** Captured on the charge minus what Stripe has already refunded on it. */
  refundableCents: number;
  /** Stripe's running total refunded on the charge. */
  amountRefundedCents: number;
};

export interface StripeGateway {
  createCheckoutSession(
    input: CreateCheckoutSessionInput,
  ): Promise<CreatedCheckoutSession>;
  retrieveCheckoutSession(sessionId: string): Promise<Stripe.Checkout.Session>;
  verifyWebhookEvent(rawBody: string, signature: string): Stripe.Event;
  createRefund(input: CreateRefundInput): Promise<CreatedRefund>;
  expireCheckoutSession(sessionId: string): Promise<void>;
  getPaymentIntentRefundable(
    paymentIntentId: string,
  ): Promise<PaymentIntentRefundable>;
}
