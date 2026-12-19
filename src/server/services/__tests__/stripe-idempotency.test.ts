import Stripe from "stripe";
import { describe, expect, it, vi } from "vitest";
import { StripeSdkGateway } from "@/server/integrations/stripe/client";
import {
  checkoutSessionIdempotencyKey,
  refundIdempotencyKey,
  StripeIdempotencyConflictError,
} from "@/server/integrations/stripe/idempotency";

const BOOKING = "11111111-1111-4111-8111-111111111111";
const REQUEST_A = "22222222-2222-4222-8222-222222222222";
const REQUEST_B = "33333333-3333-4333-8333-333333333333";

describe("idempotency keys", () => {
  it("checkout keys are stable per booking and differ per staff payment request", () => {
    expect(checkoutSessionIdempotencyKey({ bookingId: BOOKING })).toBe(
      checkoutSessionIdempotencyKey({ bookingId: BOOKING }),
    );
    expect(
      checkoutSessionIdempotencyKey({
        bookingId: BOOKING,
        paymentRequestId: REQUEST_A,
      }),
    ).not.toBe(checkoutSessionIdempotencyKey({ bookingId: BOOKING }));
    expect(
      checkoutSessionIdempotencyKey({
        bookingId: BOOKING,
        paymentRequestId: REQUEST_A,
      }),
    ).not.toBe(
      checkoutSessionIdempotencyKey({
        bookingId: BOOKING,
        paymentRequestId: REQUEST_B,
      }),
    );
  });

  it("refund keys repeat for the same refund form and differ for a new one", () => {
    const first = refundIdempotencyKey({
      bookingId: BOOKING,
      requestId: REQUEST_A,
    });
    expect(
      refundIdempotencyKey({ bookingId: BOOKING, requestId: REQUEST_A }),
    ).toBe(first);
    expect(
      refundIdempotencyKey({ bookingId: BOOKING, requestId: REQUEST_B }),
    ).not.toBe(first);
    // Stripe accepts keys up to 255 characters.
    expect(first.length).toBeLessThanOrEqual(255);
  });
});

function gatewayWith(fake: { refunds?: unknown; checkout?: unknown }) {
  const gateway = new StripeSdkGateway("sk_test_unit");
  (gateway as unknown as { stripe: unknown }).stripe = fake;
  return gateway;
}

const checkoutInput = {
  bookingId: BOOKING,
  reference: "HW-TEST0001",
  paymentType: "full" as const,
  customerEmail: "guest@example.com",
  lineItemName: "Airport transfer",
  lineItemDescription: "Test",
  amountCents: 4_500,
  expiresAt: new Date("2030-01-01T00:00:00Z"),
  successUrl: "http://localhost:3000/booking/success",
  cancelUrl: "http://localhost:3000/booking/cancelled",
  idempotencyKey: checkoutSessionIdempotencyKey({ bookingId: BOOKING }),
};

describe("StripeSdkGateway idempotency", () => {
  it("sends the checkout idempotency key as a request option", async () => {
    const create = vi.fn().mockResolvedValue({
      id: "cs_test_1",
      url: "https://checkout.stripe.com/x",
    });
    const gateway = gatewayWith({ checkout: { sessions: { create } } });

    await gateway.createCheckoutSession(checkoutInput);

    expect(create).toHaveBeenCalledTimes(1);
    expect(create.mock.calls[0][1]).toEqual({
      idempotencyKey: `hw-checkout:${BOOKING}:booking`,
    });
    // The key is a request option, never part of what is sent to Stripe as data.
    expect(create.mock.calls[0][0]).not.toHaveProperty("idempotencyKey");
  });

  it("sends the refund key, expands the charge and reports a replay", async () => {
    const refund = {
      id: "re_test_1",
      amount: 5_000,
      status: "succeeded",
      charge: { id: "ch_test_1", amount_refunded: 5_000 },
    };
    Object.defineProperty(refund, "lastResponse", {
      value: { headers: { "idempotent-replayed": "true" } },
    });
    const create = vi.fn().mockResolvedValue(refund);
    const gateway = gatewayWith({ refunds: { create } });

    const result = await gateway.createRefund({
      paymentIntentId: "pi_test_1",
      amountCents: 5_000,
      idempotencyKey: refundIdempotencyKey({
        bookingId: BOOKING,
        requestId: REQUEST_A,
      }),
    });

    expect(create.mock.calls[0][0]).toMatchObject({
      payment_intent: "pi_test_1",
      expand: ["charge"],
    });
    expect(create.mock.calls[0][1]).toEqual({
      idempotencyKey: `hw-refund:${BOOKING}:${REQUEST_A}`,
    });
    expect(result).toEqual({
      refundId: "re_test_1",
      amountCents: 5_000,
      status: "succeeded",
      replayed: true,
      chargeId: "ch_test_1",
      chargeAmountRefundedCents: 5_000,
    });
  });

  it("treats a first-time refund as not replayed", async () => {
    const create = vi.fn().mockResolvedValue({
      id: "re_test_2",
      amount: 100,
      status: "pending",
      charge: "ch_x",
    });
    const gateway = gatewayWith({ refunds: { create } });

    const result = await gateway.createRefund({
      paymentIntentId: "pi_test_1",
      idempotencyKey: "k",
    });

    expect(result.replayed).toBe(false);
    expect(result.chargeAmountRefundedCents).toBeNull();
  });

  it("turns Stripe's idempotency refusals into StripeIdempotencyConflictError", async () => {
    const mismatch = new Stripe.errors.StripeIdempotencyError({
      type: "idempotency_error",
      message:
        "Keys for idempotent requests can only be used with the same parameters.",
    });
    const inProgress = new Stripe.errors.StripeAPIError({
      type: "api_error",
      message:
        "There is currently another in-progress request using this Idempotent Key.",
      statusCode: 409,
    });

    for (const err of [mismatch, inProgress]) {
      const gateway = gatewayWith({
        refunds: { create: vi.fn().mockRejectedValue(err) },
      });
      await expect(
        gateway.createRefund({
          paymentIntentId: "pi_test_1",
          idempotencyKey: "k",
        }),
      ).rejects.toBeInstanceOf(StripeIdempotencyConflictError);
    }
  });

  it("passes other Stripe errors through unchanged", async () => {
    const declined = new Stripe.errors.StripeInvalidRequestError({
      type: "invalid_request_error",
      message: "Charge has already been refunded.",
      statusCode: 400,
    });
    const gateway = gatewayWith({
      refunds: { create: vi.fn().mockRejectedValue(declined) },
    });

    await expect(
      gateway.createRefund({
        paymentIntentId: "pi_test_1",
        idempotencyKey: "k",
      }),
    ).rejects.toBe(declined);
  });
});
