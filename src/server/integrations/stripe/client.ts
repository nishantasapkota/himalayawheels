import "server-only";
import Stripe from "stripe";
import type {
  CreateCheckoutSessionInput,
  CreatedCheckoutSession,
  CreatedRefund,
  CreateRefundInput,
  StripeGateway,
} from "./types";

export class StripeSdkGateway implements StripeGateway {
  private readonly stripe: Stripe;
  private readonly webhookSecret?: string;

  constructor(secretKey: string, webhookSecret?: string) {
    if (!secretKey.startsWith("sk_test_") && !secretKey.startsWith("rk_test_")) {
      throw new Error("Only Stripe test mode keys (sk_test_... or rk_test_...) are permitted.");
    }
    this.stripe = new Stripe(secretKey);
    this.webhookSecret = webhookSecret;
  }

  async createCheckoutSession(input: CreateCheckoutSessionInput): Promise<CreatedCheckoutSession> {
    const expiresAtUnix = Math.floor(input.expiresAt.getTime() / 1000);

    const session = await this.stripe.checkout.sessions.create({
      mode: "payment",
      currency: "aud",
      customer_email: input.customerEmail,
      expires_at: expiresAtUnix,
      success_url: input.successUrl,
      cancel_url: input.cancelUrl,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "aud",
            unit_amount: input.amountCents,
            product_data: {
              name: input.lineItemName,
              description: input.lineItemDescription,
            },
          },
        },
      ],
      metadata: {
        bookingId: input.bookingId,
        reference: input.reference,
        paymentType: input.paymentType,
        ...(input.paymentRequestId ? { paymentRequestId: input.paymentRequestId } : {}),
      },
      payment_intent_data: {
        metadata: {
          bookingId: input.bookingId,
          reference: input.reference,
          paymentType: input.paymentType,
        },
      },
    });

    if (!session.url) {
      throw new Error("Stripe Checkout Session did not return a redirect URL.");
    }

    return {
      sessionId: session.id,
      url: session.url,
    };
  }

  async retrieveCheckoutSession(sessionId: string): Promise<Stripe.Checkout.Session> {
    return this.stripe.checkout.sessions.retrieve(sessionId);
  }

  verifyWebhookEvent(rawBody: string, signature: string): Stripe.Event {
    if (!this.webhookSecret) {
      throw new Error("STRIPE_WEBHOOK_SECRET is not configured.");
    }
    return this.stripe.webhooks.constructEvent(rawBody, signature, this.webhookSecret);
  }

  async createRefund(input: CreateRefundInput): Promise<CreatedRefund> {
    const refund = await this.stripe.refunds.create({
      payment_intent: input.paymentIntentId,
      ...(input.amountCents !== undefined ? { amount: input.amountCents } : {}),
      ...(input.reason ? { reason: input.reason } : {}),
      ...(input.metadata ? { metadata: input.metadata } : {}),
    });

    return {
      refundId: refund.id,
      amountCents: refund.amount,
      status: refund.status ?? "pending",
    };
  }

  async expireCheckoutSession(sessionId: string): Promise<void> {
    await this.stripe.checkout.sessions.expire(sessionId);
  }
}
