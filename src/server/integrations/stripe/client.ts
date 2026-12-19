import "server-only";
import Stripe from "stripe";
import type {
  CreateCheckoutSessionInput,
  CreatedCheckoutSession,
  CreatedRefund,
  CreateRefundInput,
  PaymentIntentRefundable,
  StripeGateway,
} from "./types";
import { StripeIdempotencyConflictError } from "./idempotency";

function isReplayed(response: {
  lastResponse?: { headers?: Record<string, string> };
}): boolean {
  return response.lastResponse?.headers?.["idempotent-replayed"] === "true";
}

/** Turns Stripe's idempotency refusals into one error type the services can explain. */
function rethrowIdempotencyConflict(err: unknown): never {
  if (
    err instanceof Stripe.errors.StripeIdempotencyError ||
    (err instanceof Stripe.errors.StripeError && err.statusCode === 409)
  ) {
    throw new StripeIdempotencyConflictError(err.message);
  }
  throw err;
}

export class StripeSdkGateway implements StripeGateway {
  private readonly stripe: Stripe;
  private readonly webhookSecret?: string;

  constructor(secretKey: string, webhookSecret?: string) {
    if (
      !secretKey.startsWith("sk_test_") &&
      !secretKey.startsWith("rk_test_")
    ) {
      throw new Error(
        "Only Stripe test mode keys (sk_test_... or rk_test_...) are permitted.",
      );
    }
    this.stripe = new Stripe(secretKey);
    this.webhookSecret = webhookSecret;
  }

  async createCheckoutSession(
    input: CreateCheckoutSessionInput,
  ): Promise<CreatedCheckoutSession> {
    const expiresAtUnix = Math.floor(input.expiresAt.getTime() / 1000);

    const session = await this.stripe.checkout.sessions
      .create(
        {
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
            ...(input.paymentRequestId
              ? { paymentRequestId: input.paymentRequestId }
              : {}),
          },
          payment_intent_data: {
            metadata: {
              bookingId: input.bookingId,
              reference: input.reference,
              paymentType: input.paymentType,
            },
          },
        },
        { idempotencyKey: input.idempotencyKey },
      )
      .catch(rethrowIdempotencyConflict);

    if (!session.url) {
      throw new Error("Stripe Checkout Session did not return a redirect URL.");
    }

    return {
      sessionId: session.id,
      url: session.url,
    };
  }

  async retrieveCheckoutSession(
    sessionId: string,
  ): Promise<Stripe.Checkout.Session> {
    // The PaymentIntent tells a settling payment apart from a failed one (see session-state.ts).
    return this.stripe.checkout.sessions.retrieve(sessionId, {
      expand: ["payment_intent"],
    });
  }

  verifyWebhookEvent(rawBody: string, signature: string): Stripe.Event {
    if (!this.webhookSecret) {
      throw new Error("STRIPE_WEBHOOK_SECRET is not configured.");
    }
    return this.stripe.webhooks.constructEvent(
      rawBody,
      signature,
      this.webhookSecret,
    );
  }

  async createRefund(input: CreateRefundInput): Promise<CreatedRefund> {
    const refund = await this.stripe.refunds
      .create(
        {
          payment_intent: input.paymentIntentId,
          ...(input.amountCents !== undefined
            ? { amount: input.amountCents }
            : {}),
          ...(input.reason ? { reason: input.reason } : {}),
          ...(input.metadata ? { metadata: input.metadata } : {}),
          // The charge carries Stripe's running refunded total, used to keep our ledger in step.
          expand: ["charge"],
        },
        { idempotencyKey: input.idempotencyKey },
      )
      .catch(rethrowIdempotencyConflict);

    const charge =
      typeof refund.charge === "object" && refund.charge ? refund.charge : null;
    return {
      refundId: refund.id,
      amountCents: refund.amount,
      status: refund.status ?? "pending",
      replayed: isReplayed(
        refund as { lastResponse?: { headers?: Record<string, string> } },
      ),
      chargeId:
        charge?.id ??
        (typeof refund.charge === "string" ? refund.charge : null),
      chargeAmountRefundedCents: charge ? charge.amount_refunded : null,
    };
  }

  async getPaymentIntentRefundable(
    paymentIntentId: string,
  ): Promise<PaymentIntentRefundable> {
    const intent = await this.stripe.paymentIntents.retrieve(paymentIntentId, {
      expand: ["latest_charge"],
    });
    const charge =
      typeof intent.latest_charge === "object" && intent.latest_charge
        ? intent.latest_charge
        : null;
    const refundableCents =
      charge && charge.paid && !charge.refunded
        ? Math.max(0, charge.amount_captured - charge.amount_refunded)
        : 0;
    return {
      paymentIntentId,
      chargeId: charge?.id ?? null,
      refundableCents,
      amountRefundedCents: charge?.amount_refunded ?? 0,
    };
  }

  async expireCheckoutSession(sessionId: string): Promise<void> {
    await this.stripe.checkout.sessions.expire(sessionId);
  }
}
