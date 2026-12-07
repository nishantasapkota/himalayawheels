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
};

export type CreatedRefund = {
  refundId: string;
  amountCents: number;
  status: string;
};

export interface StripeGateway {
  createCheckoutSession(input: CreateCheckoutSessionInput): Promise<CreatedCheckoutSession>;
  retrieveCheckoutSession(sessionId: string): Promise<Stripe.Checkout.Session>;
  verifyWebhookEvent(rawBody: string, signature: string): Stripe.Event;
  createRefund(input: CreateRefundInput): Promise<CreatedRefund>;
  expireCheckoutSession(sessionId: string): Promise<void>;
}
