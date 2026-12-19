import type Stripe from "stripe";
import { describe, expect, it, vi } from "vitest";
import {
  handleStripeWebhookEvent,
  type WebhookDeps,
  type WebhookPersistence,
} from "@/server/services/payment.service";

type MockBooking = {
  id: string;
  reference: string;
  status: "pending_payment" | "confirmed" | "expired" | "refunded";
  totalCents: number;
  amountPaidCents: number;
  amountRefundedCents: number;
  stripePaymentIntentId: string | null;
};

function createInMemoryWebhookHarness(initialBooking: MockBooking) {
  const seenEvents = new Set<string>();
  const bookings = new Map<string, MockBooking>([[initialBooking.id, { ...initialBooking }]]);
  const sendConfirmationEmails = vi.fn(async () => undefined);

  const persistence: WebhookPersistence = {
    async recordEventOnce(eventId) {
      if (seenEvents.has(eventId)) return false;
      seenEvents.add(eventId);
      return true;
    },
    async releaseEvent(eventId) {
      seenEvents.delete(eventId);
    },
    async confirmCheckoutSession(params) {
      const b = bookings.get(params.bookingId);
      if (!b) return { kind: "booking_not_found" };
      b.amountPaidCents += params.amountTotalCents;
      b.status = "confirmed";
      b.stripePaymentIntentId = params.paymentIntentId;
      return { kind: "confirmed", email: {
        reference: b.reference,
        customerName: "Alex",
        customerEmail: "alex@example.com",
        customerPhone: "+61400000000",
        serviceType: "rental",
        pickupLocation: "Kathmandu",
        dropoffLocation: "Kathmandu",
        startAt: new Date("2026-10-10T03:15:00Z"),
        endAt: new Date("2026-10-12T03:15:00Z"),
        totalCents: b.totalCents,
        amountPaidCents: b.amountPaidCents,
        secureBookingUrl: "http://localhost:3000/booking/HW-23456789?token=test",
        customerHasAccount: false,
      } };
    },
    async expireCheckoutSession(params) {
      const b = bookings.get(params.bookingId);
      if (b && b.status === "pending_payment") {
        b.status = "expired";
      }
    },
    async recordFailedPayment() {
      // recorded for observability
    },
    async recordRefund(params) {
      for (const b of bookings.values()) {
        if (b.stripePaymentIntentId === params.paymentIntentId) {
          b.amountRefundedCents = Math.min(b.amountPaidCents, params.totalChargeRefundedCents);
          if (b.amountRefundedCents >= b.amountPaidCents) {
            b.status = "refunded";
          }
        }
      }
    },
  };

  const deps: WebhookDeps = { persistence, sendConfirmationEmails };
  return { deps, bookings, sendConfirmationEmails, seenEvents };
}

function checkoutEvent(
  id: string,
  type: string,
  overrides: Record<string, unknown> = {},
): Stripe.Event {
  return {
    id,
    type,
    data: {
      object: {
        id: "cs_test_x",
        mode: "payment",
        amount_total: 13000,
        currency: "aud",
        payment_status: "paid",
        payment_intent: "pi_test_x",
        metadata: { bookingId: "bk-x", reference: "HW-2345678C", paymentType: "full" },
        ...overrides,
      },
    },
  } as unknown as Stripe.Event;
}

const pendingBooking = {
  id: "bk-x",
  reference: "HW-2345678C",
  status: "pending_payment" as const,
  totalCents: 13000,
  amountPaidCents: 0,
  amountRefundedCents: 0,
  stripePaymentIntentId: null,
};

describe("payment.service webhook idempotency", () => {
  it("confirms booking once and ignores duplicate checkout.session.completed deliveries", async () => {
    const { deps, bookings, sendConfirmationEmails } = createInMemoryWebhookHarness({
      id: "bk-1",
      reference: "HW-23456789",
      status: "pending_payment",
      totalCents: 13000,
      amountPaidCents: 0,
      amountRefundedCents: 0,
      stripePaymentIntentId: null,
    });

    const event = {
      id: "evt_confirm_1",
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_test_1",
          mode: "payment",
          amount_total: 13000,
          currency: "aud",
          payment_status: "paid",
          payment_intent: "pi_test_1",
          metadata: { bookingId: "bk-1", reference: "HW-23456789", paymentType: "full" },
        },
      },
    } as unknown as Stripe.Event;

    const first = await handleStripeWebhookEvent(event, deps);
    const second = await handleStripeWebhookEvent(event, deps);

    expect(first).toEqual({ processed: true, bookingId: "bk-1" });
    expect(second).toEqual({ processed: false, reason: "duplicate" });
    expect(bookings.get("bk-1")?.status).toBe("confirmed");
    expect(bookings.get("bk-1")?.amountPaidCents).toBe(13000);
    expect(sendConfirmationEmails).toHaveBeenCalledTimes(1);
  });

  it("expires pending bookings on checkout.session.expired without touching confirmed bookings", async () => {
    const { deps, bookings } = createInMemoryWebhookHarness({
      id: "bk-2",
      reference: "HW-2345678A",
      status: "pending_payment",
      totalCents: 6500,
      amountPaidCents: 0,
      amountRefundedCents: 0,
      stripePaymentIntentId: null,
    });

    const expireEvent = {
      id: "evt_expire_1",
      type: "checkout.session.expired",
      data: { object: { id: "cs_test_2", metadata: { bookingId: "bk-2" } } },
    } as unknown as Stripe.Event;

    const res = await handleStripeWebhookEvent(expireEvent, deps);
    expect(res).toEqual({ processed: true, bookingId: "bk-2" });
    expect(bookings.get("bk-2")?.status).toBe("expired");
  });

  it("records full refund on charge.refunded and marks booking refunded", async () => {
    const { deps, bookings } = createInMemoryWebhookHarness({
      id: "bk-3",
      reference: "HW-2345678B",
      status: "confirmed",
      totalCents: 13000,
      amountPaidCents: 13000,
      amountRefundedCents: 0,
      stripePaymentIntentId: "pi_test_3",
    });

    const refundEvent = {
      id: "evt_refund_1",
      type: "charge.refunded",
      data: {
        object: {
          id: "ch_test_3",
          payment_intent: "pi_test_3",
          amount_refunded: 13000,
        },
      },
    } as unknown as Stripe.Event;

    const res = await handleStripeWebhookEvent(refundEvent, deps);
    expect(res).toEqual({ processed: true });
    expect(bookings.get("bk-3")?.amountRefundedCents).toBe(13000);
    expect(bookings.get("bk-3")?.status).toBe("refunded");
  });

  it("does not fulfil a completed session that is still unpaid (delayed payment methods)", async () => {
    const { deps, bookings, sendConfirmationEmails } = createInMemoryWebhookHarness(pendingBooking);
    const res = await handleStripeWebhookEvent(
      checkoutEvent("evt_unpaid", "checkout.session.completed", { payment_status: "unpaid" }),
      deps,
    );
    expect(res).toEqual({ processed: false, reason: "not_paid", bookingId: "bk-x" });
    expect(bookings.get("bk-x")?.status).toBe("pending_payment");
    expect(sendConfirmationEmails).not.toHaveBeenCalled();
  });

  it("fulfils on checkout.session.async_payment_succeeded", async () => {
    const { deps, bookings, sendConfirmationEmails } = createInMemoryWebhookHarness(pendingBooking);
    const res = await handleStripeWebhookEvent(
      checkoutEvent("evt_async_ok", "checkout.session.async_payment_succeeded"),
      deps,
    );
    expect(res).toEqual({ processed: true, bookingId: "bk-x" });
    expect(bookings.get("bk-x")?.status).toBe("confirmed");
    expect(sendConfirmationEmails).toHaveBeenCalledTimes(1);
  });

  it("rejects paid sessions in a currency other than AUD", async () => {
    const { deps, bookings } = createInMemoryWebhookHarness(pendingBooking);
    const res = await handleStripeWebhookEvent(
      checkoutEvent("evt_usd", "checkout.session.completed", { currency: "usd" }),
      deps,
    );
    expect(res.processed).toBe(false);
    expect(bookings.get("bk-x")?.status).toBe("pending_payment");
  });

  it("does not send confirmation emails when the booking needs review", async () => {
    const { deps, sendConfirmationEmails } = createInMemoryWebhookHarness(pendingBooking);
    deps.persistence.confirmCheckoutSession = async () => ({
      kind: "needs_review",
      reference: "HW-2345678C",
    });
    const res = await handleStripeWebhookEvent(
      checkoutEvent("evt_review", "checkout.session.completed"),
      deps,
    );
    expect(res).toEqual({ processed: true, reason: "needs_review", bookingId: "bk-x" });
    expect(sendConfirmationEmails).not.toHaveBeenCalled();
  });

  it("releases the idempotency record when processing fails so Stripe can retry", async () => {
    const { deps, seenEvents } = createInMemoryWebhookHarness(pendingBooking);
    deps.persistence.confirmCheckoutSession = async () => {
      throw new Error("db down");
    };
    await expect(
      handleStripeWebhookEvent(checkoutEvent("evt_fail", "checkout.session.completed"), deps),
    ).rejects.toThrow("db down");
    expect(seenEvents.has("evt_fail")).toBe(false);
  });
});
