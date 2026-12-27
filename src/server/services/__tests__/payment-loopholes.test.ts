import { beforeEach, describe, expect, it, vi } from "vitest";
import { classifyCheckoutSession } from "@/server/integrations/stripe/session-state";
import {
  bookingRefundedTotal,
  chargeRefundDelta,
  pickPaymentToRefund,
} from "@/server/services/refund-math";

const gateway = {
  retrieveCheckoutSession: vi.fn(),
  expireCheckoutSession: vi.fn(),
};
vi.mock("@/server/integrations/stripe", () => ({
  getStripeGateway: () => gateway,
}));

const {
  checkCustomerCancellationEligibility,
  closeCheckoutSession,
  hasCheckoutSessionAccess,
} = await import("@/server/services/booking.service");
const { isOverpayment, isQuoteBookingSuperseded, handleStripeWebhookEvent } =
  await import("@/server/services/payment.service");

type SessionLike = Parameters<typeof classifyCheckoutSession>[0];
const session = (s: Partial<SessionLike>) =>
  ({
    status: "open",
    payment_status: "unpaid",
    payment_intent: null,
    ...s,
  }) as SessionLike;

describe("classifyCheckoutSession", () => {
  it("open sessions can still take a payment", () => {
    expect(classifyCheckoutSession(session({ status: "open" }))).toBe("open");
  });

  it("expired sessions are closed", () => {
    expect(classifyCheckoutSession(session({ status: "expired" }))).toBe(
      "closed",
    );
  });

  it("a paid session is money taken", () => {
    expect(
      classifyCheckoutSession(
        session({ status: "complete", payment_status: "paid" }),
      ),
    ).toBe("paid_or_processing");
  });

  it("a completed but unpaid session is still settling unless its payment failed", () => {
    const settling = session({
      status: "complete",
      payment_status: "unpaid",
      payment_intent: { status: "processing" } as SessionLike["payment_intent"],
    });
    const failed = session({
      status: "complete",
      payment_status: "unpaid",
      payment_intent: {
        status: "requires_payment_method",
      } as SessionLike["payment_intent"],
    });
    expect(classifyCheckoutSession(settling)).toBe("paid_or_processing");
    expect(classifyCheckoutSession(failed)).toBe("closed");
    // Without PaymentIntent details, assume money may be in flight.
    expect(classifyCheckoutSession(session({ status: "complete" }))).toBe(
      "paid_or_processing",
    );
  });
});

describe("closeCheckoutSession (quote double-payment guard)", () => {
  beforeEach(() => {
    gateway.retrieveCheckoutSession.mockReset();
    gateway.expireCheckoutSession.mockReset();
  });

  it("reports a paid session without trying to expire it, even past our hold expiry", async () => {
    gateway.retrieveCheckoutSession.mockResolvedValue(
      session({ status: "complete", payment_status: "paid" }),
    );
    await expect(closeCheckoutSession("cs_test_paid")).resolves.toBe(
      "paid_or_processing",
    );
    expect(gateway.expireCheckoutSession).not.toHaveBeenCalled();
  });

  it("expires an open session", async () => {
    gateway.retrieveCheckoutSession.mockResolvedValue(
      session({ status: "open" }),
    );
    gateway.expireCheckoutSession.mockResolvedValue(undefined);
    await expect(closeCheckoutSession("cs_test_open")).resolves.toBe("closed");
    expect(gateway.expireCheckoutSession).toHaveBeenCalledWith("cs_test_open");
  });

  it("notices a payment that lands between the check and the expiry", async () => {
    gateway.retrieveCheckoutSession
      .mockResolvedValueOnce(session({ status: "open" }))
      .mockResolvedValueOnce(
        session({ status: "complete", payment_status: "paid" }),
      );
    gateway.expireCheckoutSession.mockRejectedValue(
      new Error("Only open sessions can be expired"),
    );
    await expect(closeCheckoutSession("cs_test_race")).resolves.toBe(
      "paid_or_processing",
    );
  });

  it("fails closed when Stripe cannot be reached", async () => {
    gateway.retrieveCheckoutSession.mockRejectedValue(new Error("network"));
    await expect(closeCheckoutSession("cs_test_down")).rejects.toThrow(
      "network",
    );
  });
});

describe("refund ledger arithmetic", () => {
  it("records only the part of a charge's refunds not yet recorded", () => {
    expect(chargeRefundDelta(0, 5_000)).toBe(5_000);
    expect(chargeRefundDelta(5_000, 5_000)).toBe(0); // webhook after admin refund, or a replay
    expect(chargeRefundDelta(5_000, 7_000)).toBe(2_000); // a further refund from the Dashboard
    expect(chargeRefundDelta(7_000, 5_000)).toBe(0); // an older, out-of-order observation
  });

  it("sums refunds across a booking's charges, capped at what was paid", () => {
    expect(
      bookingRefundedTotal({
        amountPaidCents: 10_000,
        existingRefundedCents: 3_000,
        ledgerRefundedCents: 4_500,
      }),
    ).toBe(4_500);
    expect(
      bookingRefundedTotal({
        amountPaidCents: 10_000,
        existingRefundedCents: 0,
        ledgerRefundedCents: 12_000,
      }),
    ).toBe(10_000);
    // Bookings refunded before per-charge rows existed keep their total.
    expect(
      bookingRefundedTotal({
        amountPaidCents: 10_000,
        existingRefundedCents: 2_000,
        ledgerRefundedCents: 0,
      }),
    ).toBe(2_000);
  });

  it("refunds from the newest payment that can cover the amount", () => {
    const deposit = { paymentIntentId: "pi_deposit", refundableCents: 3_000 };
    const balance = { paymentIntentId: "pi_balance", refundableCents: 7_000 };
    expect(pickPaymentToRefund([balance, deposit], 5_000)).toEqual({
      payment: balance,
    });
    // The balance is used up: a deposit refund now comes from the deposit payment.
    expect(
      pickPaymentToRefund([{ ...balance, refundableCents: 0 }, deposit], 3_000),
    ).toEqual({ payment: deposit });
    expect(pickPaymentToRefund([balance, deposit], 9_000)).toEqual({
      payment: null,
      largestRefundableCents: 7_000,
    });
  });
});

describe("isOverpayment (two payment links both paid)", () => {
  const base = { amountPaidCents: 3000, totalCents: 10000, amountCents: 7000 };

  it("accepts the payment that settles the balance, whichever link it came from", () => {
    expect(isOverpayment(base)).toBe(false);
  });

  it("flags only the payment that takes the booking past its total", () => {
    expect(isOverpayment({ ...base, amountPaidCents: 10000 })).toBe(true);
  });

  it("accepts a first deposit or full payment", () => {
    expect(
      isOverpayment({
        amountPaidCents: 0,
        totalCents: 10000,
        amountCents: 10000,
      }),
    ).toBe(false);
  });
});

describe("refund.failed webhook", () => {
  it("alerts staff that the customer did not receive the refund", async () => {
    const alertRefundFailed = vi.fn().mockResolvedValue(undefined);
    const persistence = {
      recordEventOnce: vi.fn().mockResolvedValue(true),
      confirmCheckoutSession: vi.fn(),
      expireCheckoutSession: vi.fn(),
      recordFailedPayment: vi.fn(),
      recordRefund: vi.fn(),
      alertRefundFailed,
    };
    const event = {
      id: "evt_refund_failed_1",
      type: "refund.failed",
      data: {
        object: {
          id: "re_1",
          amount: 2500,
          payment_intent: "pi_1",
          failure_reason: "expired_or_canceled_card",
          metadata: { bookingId: "booking-1" },
        },
      },
    } as unknown as Parameters<typeof handleStripeWebhookEvent>[0];

    const result = await handleStripeWebhookEvent(event, {
      persistence,
      sendConfirmationEmails: vi.fn(),
    });

    expect(result).toEqual({ processed: true, bookingId: "booking-1" });
    expect(alertRefundFailed).toHaveBeenCalledWith({
      paymentIntentId: "pi_1",
      bookingIdHint: "booking-1",
      amountCents: 2500,
      failureReason: "expired_or_canceled_card",
    });
    expect(persistence.recordRefund).not.toHaveBeenCalled();
  });
});

describe("isQuoteBookingSuperseded (re-quoted or withdrawn inquiry)", () => {
  const quoteV1 = {
    amountCents: 20_000,
    quotedAt: "2026-12-01T00:00:00.000Z",
  };

  it("accepts a coupon booking when total plus discount matches the live quotation", () => {
    const booking = {
      totalCents: 18_000,
      discountCents: 2_000,
      pricingSnapshot: { quotedAt: quoteV1.quotedAt },
    };
    const inquiry = { status: "quoted", quotation: { ...quoteV1, amountCents: 20_000 } };
    expect(isQuoteBookingSuperseded(booking, inquiry)).toBe(false);
    // The same discount against a different quoted price is still caught.
    expect(
      isQuoteBookingSuperseded(booking, {
        ...inquiry,
        quotation: { ...quoteV1, amountCents: 25_000 },
      }),
    ).toBe(true);
  });

  it("accepts a booking whose amount and quotedAt match the live quotation", () => {
    expect(
      isQuoteBookingSuperseded(
        { totalCents: 20_000, pricingSnapshot: { quotedAt: quoteV1.quotedAt } },
        { status: "quoted", quotation: quoteV1 },
      ),
    ).toBe(false);
  });

  it("rejects when staff re-quoted a different price while status stays quoted", () => {
    expect(
      isQuoteBookingSuperseded(
        { totalCents: 20_000, pricingSnapshot: { quotedAt: quoteV1.quotedAt } },
        {
          status: "quoted",
          quotation: {
            amountCents: 80_000,
            quotedAt: "2026-12-01T00:05:00.000Z",
          },
        },
      ),
    ).toBe(true);
  });

  it("rejects when staff re-quoted dates/terms at the same price (quotedAt changed)", () => {
    expect(
      isQuoteBookingSuperseded(
        { totalCents: 20_000, pricingSnapshot: { quotedAt: quoteV1.quotedAt } },
        {
          status: "quoted",
          quotation: {
            amountCents: 20_000,
            quotedAt: "2026-12-01T00:05:00.000Z",
          },
        },
      ),
    ).toBe(true);
  });

  it("rejects when a legacy booking without quotedAt has a different total than the current quote", () => {
    expect(
      isQuoteBookingSuperseded(
        { totalCents: 20_000, pricingSnapshot: {} },
        { status: "quoted", quotation: { ...quoteV1, amountCents: 50_000 } },
      ),
    ).toBe(true);
  });

  it("rejects when the inquiry was closed, converted, or missing", () => {
    expect(
      isQuoteBookingSuperseded(
        { totalCents: 20_000, pricingSnapshot: { quotedAt: quoteV1.quotedAt } },
        { status: "closed", quotation: quoteV1 },
      ),
    ).toBe(true);
    expect(
      isQuoteBookingSuperseded(
        { totalCents: 20_000, pricingSnapshot: { quotedAt: quoteV1.quotedAt } },
        { status: "converted", quotation: quoteV1 },
      ),
    ).toBe(true);
    expect(
      isQuoteBookingSuperseded(
        { totalCents: 20_000, pricingSnapshot: { quotedAt: quoteV1.quotedAt } },
        undefined,
      ),
    ).toBe(true);
  });

  it("rejects a quotation-backed booking if the live quotation was cleared, while allowing legacy quote links without quotation JSON", () => {
    expect(
      isQuoteBookingSuperseded(
        { totalCents: 20_000, pricingSnapshot: { quotedAt: quoteV1.quotedAt } },
        { status: "quoted", quotation: null },
      ),
    ).toBe(true);
    expect(
      isQuoteBookingSuperseded(
        { totalCents: 20_000, pricingSnapshot: {} },
        { status: "quoted", quotation: null },
      ),
    ).toBe(false);
  });
});

describe("hasCheckoutSessionAccess (success redirect session_id window)", () => {
  const hourMs = 60 * 60 * 1000;
  const bookingCreatedAt = new Date("2026-12-01T00:00:00.000Z");

  it("rejects missing, non-cs_, and unrecognized checkout session ids", () => {
    const booking = {
      stripeCheckoutSessionId: "cs_initial_1",
      createdAt: bookingCreatedAt,
      paymentRequests: [],
    };
    const withinWindow = new Date(bookingCreatedAt.getTime() + hourMs);

    expect(hasCheckoutSessionAccess(undefined, booking, withinWindow)).toBe(
      false,
    );
    expect(hasCheckoutSessionAccess("pi_not_cs", booking, withinWindow)).toBe(
      false,
    );
    expect(hasCheckoutSessionAccess("cs_other", booking, withinWindow)).toBe(
      false,
    );
  });

  it("allows initial checkout session within 24h of booking creation and expires after 24h", () => {
    const booking = {
      stripeCheckoutSessionId: "cs_initial_1",
      createdAt: bookingCreatedAt,
      paymentRequests: [],
    };

    expect(
      hasCheckoutSessionAccess(
        "cs_initial_1",
        booking,
        new Date(bookingCreatedAt.getTime() + 24 * hourMs),
      ),
    ).toBe(true);
    expect(
      hasCheckoutSessionAccess(
        "cs_initial_1",
        booking,
        new Date(bookingCreatedAt.getTime() + 24 * hourMs + 1),
      ),
    ).toBe(false);
  });

  it("keys balance payment request session_id access off paymentRequest.createdAt even when the booking is weeks old", () => {
    const twoWeeksLater = new Date(
      bookingCreatedAt.getTime() + 14 * 24 * hourMs,
    );
    const balanceLinkCreatedAt = new Date(twoWeeksLater.getTime() - hourMs);
    const booking = {
      stripeCheckoutSessionId: "cs_initial_old",
      createdAt: bookingCreatedAt,
      paymentRequests: [
        {
          stripeCheckoutSessionId: "cs_balance_fresh",
          createdAt: balanceLinkCreatedAt,
        },
      ],
    };

    expect(
      hasCheckoutSessionAccess("cs_initial_old", booking, twoWeeksLater),
    ).toBe(false);
    expect(
      hasCheckoutSessionAccess("cs_balance_fresh", booking, twoWeeksLater),
    ).toBe(true);
    expect(
      hasCheckoutSessionAccess(
        "cs_balance_fresh",
        booking,
        new Date(balanceLinkCreatedAt.getTime() + 24 * hourMs + 1),
      ),
    ).toBe(false);
  });
});

describe("checkCustomerCancellationEligibility (uniform pickup cutoff)", () => {
  const startAt = new Date("2026-12-20T09:00:00.000Z");

  it("allows pending_payment and confirmed bookings strictly before pick-up", () => {
    const before = new Date(startAt.getTime() - 1);
    expect(
      checkCustomerCancellationEligibility(
        { status: "confirmed", startAt },
        before,
      ),
    ).toEqual({ ok: true });
    expect(
      checkCustomerCancellationEligibility(
        { status: "pending_payment", startAt },
        before,
      ),
    ).toEqual({ ok: true });
  });

  it("rejects bookings at or after pick-up for both confirmed and pending_payment", () => {
    for (const now of [startAt, new Date(startAt.getTime() + 60_000)]) {
      expect(
        checkCustomerCancellationEligibility(
          { status: "confirmed", startAt },
          now,
        ),
      ).toEqual({
        ok: false,
        error: expect.stringContaining("Pick-up time has already passed"),
      });
      expect(
        checkCustomerCancellationEligibility(
          { status: "pending_payment", startAt },
          now,
        ),
      ).toEqual({
        ok: false,
        error: expect.stringContaining("Pick-up time has already passed"),
      });
    }
  });

  it("rejects non-cancellable statuses even before pick-up", () => {
    const before = new Date(startAt.getTime() - 60_000);
    for (const status of ["cancelled", "completed", "expired"]) {
      expect(
        checkCustomerCancellationEligibility({ status, startAt }, before),
      ).toEqual({
        ok: false,
        error: "This booking can no longer be cancelled.",
      });
    }
  });
});
