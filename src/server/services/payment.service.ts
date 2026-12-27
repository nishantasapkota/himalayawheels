import "server-only";
import { and, eq, ne, sql } from "drizzle-orm";
import type Stripe from "stripe";
import { formatAud } from "@/lib/formatters";
import { db, schema } from "@/server/db";
import { getRateLimiter } from "@/server/integrations/ratelimit";
import { getStripeGateway } from "@/server/integrations/stripe";
import {
  buildSecureBookingUrl,
  deriveGuestAccessToken,
} from "@/server/services/booking.service";
import {
  sendBookingConfirmationEmails,
  type BookingConfirmationEmailData,
} from "@/server/services/email.service";
import { emailHasAccount } from "@/server/services/account-lookup.service";
import { createAdminNotification } from "@/server/services/notification.service";
import {
  applyChargeRefundTotal,
  findBookingIdForPaymentIntent,
} from "@/server/services/refund-ledger";

export type WebhookHandlingResult = {
  processed: boolean;
  reason?:
    | "duplicate"
    | "ignored_event"
    | "booking_not_found"
    | "not_paid"
    | "invalid_session"
    | "needs_review";
  bookingId?: string;
};

/**
 * Outcome of recording a paid Checkout Session against a booking.
 * - `confirmed`: booking is (now) confirmed; send the confirmation emails.
 * - `already_recorded`: this session/PaymentIntent was already applied (webhook vs reconcile race).
 * - `needs_review`: money was captured but the booking can no longer be honoured
 *    (cancelled/refunded, or its quotation was re-used after the checkout expired). The payment is
 *    recorded and staff are alerted to refund; NO confirmation email is sent.
 * - `invalid`: the session does not belong to this booking / payment request.
 */
/**
 * - `overpaid`: the payment takes the booking past its total (e.g. two payment links paid).
 * - `quote_withdrawn`: a quote checkout was paid after staff closed, reopened or re-quoted the enquiry.
 */
export type NeedsReviewReason = "overpaid" | "quote_withdrawn";

export type ConfirmCheckoutOutcome =
  | { kind: "confirmed"; email: BookingConfirmationEmailData }
  | { kind: "already_recorded" }
  | {
      kind: "needs_review";
      reference: string;
      /** Why a payment on a still-active booking was not accepted. */
      reason?: NeedsReviewReason;
    }
  | { kind: "invalid" }
  | { kind: "booking_not_found" };

export interface WebhookPersistence {
  recordEventOnce(eventId: string, eventType: string): Promise<boolean>;
  /** Removes the idempotency record so Stripe's retry is processed after a failure. */
  releaseEvent?(eventId: string): Promise<void>;
  confirmCheckoutSession(params: {
    eventId: string;
    eventType: string;
    bookingId: string;
    paymentType: "deposit" | "balance" | "full";
    paymentRequestId?: string;
    sessionId: string;
    paymentIntentId: string | null;
    amountTotalCents: number;
  }): Promise<ConfirmCheckoutOutcome>;
  expireCheckoutSession(params: {
    bookingId: string;
    sessionId: string;
    paymentRequestId?: string;
  }): Promise<void>;
  recordFailedPayment(params: {
    eventId: string;
    eventType: string;
    bookingId: string;
    paymentIntentId: string;
    amountCents: number;
  }): Promise<void>;
  recordRefund(params: {
    eventId: string;
    eventType: string;
    paymentIntentId: string;
    chargeId: string;
    amountRefundedDeltaCents: number;
    totalChargeRefundedCents: number;
  }): Promise<void>;
  /** A refund Stripe accepted earlier has failed: the customer did not get the money. */
  alertRefundFailed?(params: {
    paymentIntentId: string | null;
    bookingIdHint: string | null;
    amountCents: number;
    failureReason: string | null;
  }): Promise<void>;
}

function isPgUniqueViolation(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const record = err as { code?: unknown; cause?: { code?: unknown } };
  return record.code === "23505" || record.cause?.code === "23505";
}

/**
 * A payment that takes a booking past its total, e.g. the customer paid an old payment link
 * and its replacement. The money is recorded but must be refunded. Only the payment that
 * overpays is flagged, so staff are asked to refund exactly the extra amount.
 */
export function isOverpayment(params: {
  amountPaidCents: number;
  totalCents: number;
  amountCents: number;
}): boolean {
  return params.amountPaidCents + params.amountCents > params.totalCents;
}

/**
 * Returns true when an inquiry-backed booking no longer matches the inquiry's live quotation
 * (e.g. staff closed, re-opened, or re-quoted the inquiry after this checkout started).
 */
export function isQuoteBookingSuperseded(
  booking: {
    totalCents: number;
    /** Taken off the quoted price by a coupon. */
    discountCents?: number;
    pricingSnapshot: { quotedAt?: string };
  },
  inquiry:
    | {
        status: string;
        quotation: { amountCents: number; quotedAt: string } | null;
      }
    | undefined,
): boolean {
  if (!inquiry || inquiry.status !== "quoted") return true;
  if (!inquiry.quotation) return Boolean(booking.pricingSnapshot.quotedAt);
  const quotedCents = booking.totalCents + (booking.discountCents ?? 0);
  if (quotedCents !== inquiry.quotation.amountCents) return true;
  if (
    booking.pricingSnapshot.quotedAt &&
    booking.pricingSnapshot.quotedAt !== inquiry.quotation.quotedAt
  ) {
    return true;
  }
  return false;
}

/** A Checkout Session may only fulfil a booking once Stripe reports it paid, in AUD. */
export function isFulfillableCheckoutSession(
  session: Stripe.Checkout.Session,
): boolean {
  return (
    session.payment_status === "paid" &&
    session.currency?.toLowerCase() === "aud"
  );
}

const defaultPersistence: WebhookPersistence = {
  async recordEventOnce(eventId, eventType) {
    const inserted = await db
      .insert(schema.stripeWebhookEvent)
      .values({ id: eventId, type: eventType })
      .onConflictDoNothing({ target: schema.stripeWebhookEvent.id })
      .returning({ id: schema.stripeWebhookEvent.id });
    return inserted.length > 0;
  },

  async confirmCheckoutSession(params) {
    let outcome: ConfirmCheckoutOutcome;
    try {
      outcome = await db.transaction(
        async (tx): Promise<ConfirmCheckoutOutcome> => {
          // Row lock serialises the webhook (evt_...) and success-page reconcile (reconcile:cs_...)
          // paths so the same payment can never be applied twice.
          const [existing] = await tx
            .select()
            .from(schema.booking)
            .where(eq(schema.booking.id, params.bookingId))
            .limit(1)
            .for("update");

          if (!existing) return { kind: "booking_not_found" };

          // The session must be one WE created for this booking (or its payment request).
          let paymentRequest:
            typeof schema.paymentRequest.$inferSelect | undefined;
          if (params.paymentRequestId) {
            [paymentRequest] = await tx
              .select()
              .from(schema.paymentRequest)
              .where(
                and(
                  eq(schema.paymentRequest.id, params.paymentRequestId),
                  eq(schema.paymentRequest.bookingId, existing.id),
                ),
              )
              .limit(1)
              .for("update");
            if (
              !paymentRequest ||
              paymentRequest.stripeCheckoutSessionId !== params.sessionId
            ) {
              return { kind: "invalid" };
            }
          } else if (existing.stripeCheckoutSessionId !== params.sessionId) {
            return { kind: "invalid" };
          }

          const objectId = params.paymentIntentId ?? params.sessionId;
          const [alreadyRecorded] = await tx
            .select({ id: schema.payment.id })
            .from(schema.payment)
            .where(
              and(
                eq(schema.payment.bookingId, existing.id),
                eq(schema.payment.stripeObjectId, objectId),
                eq(schema.payment.status, "succeeded"),
                ne(schema.payment.type, "refund"),
              ),
            )
            .limit(1);
          if (alreadyRecorded) return { kind: "already_recorded" };

          // Money has been captured by Stripe: always record it, whatever we decide below.
          await tx.insert(schema.payment).values({
            bookingId: existing.id,
            stripeEventId: params.eventId,
            stripeObjectId: objectId,
            type: params.paymentType,
            amountCents: params.amountTotalCents,
            status: "succeeded",
            rawEventType: params.eventType,
          });

          const newPaid = existing.amountPaidCents + params.amountTotalCents;
          const paymentIntentId =
            params.paymentIntentId ?? existing.stripePaymentIntentId;

          if (paymentRequest) {
            await tx
              .update(schema.paymentRequest)
              .set({ status: "paid", paidAt: new Date() })
              .where(eq(schema.paymentRequest.id, paymentRequest.id));
          }

          // Checks that can stop this payment from confirming anything. They run before any
          // status change, so a flagged payment never leaves the booking confirmed.
          const overpaid = isOverpayment({
            amountPaidCents: existing.amountPaidCents,
            totalCents: existing.totalCents,
            amountCents: params.amountTotalCents,
          });
          let quoteWithdrawn = false;
          if (
            existing.inquiryId &&
            !paymentRequest &&
            (existing.status === "pending_payment" ||
              existing.status === "expired")
          ) {
            // Staff closed, reopened or re-quoted the enquiry after this checkout opened.
            const [inquiry] = await tx
              .select({
                status: schema.inquiry.status,
                quotation: schema.inquiry.quotation,
              })
              .from(schema.inquiry)
              .where(eq(schema.inquiry.id, existing.inquiryId))
              .limit(1)
              .for("update");
            quoteWithdrawn = isQuoteBookingSuperseded(existing, inquiry);
          }
          const flagged: NeedsReviewReason | undefined = overpaid
            ? "overpaid"
            : quoteWithdrawn
              ? "quote_withdrawn"
              : undefined;

          // Decide whether the booking can still be honoured.
          let honoured = false;
          if (flagged) {
            honoured = false;
          } else if (
            existing.status === "pending_payment" ||
            existing.status === "confirmed" ||
            existing.status === "completed"
          ) {
            honoured = true;
          } else if (existing.status === "expired" && !paymentRequest) {
            // The customer paid inside Stripe's session window but the unpaid booking was expired before the
            // webhook arrived. Re-confirm it: vehicles are never fully booked (partner rentals
            // cover overflow), so the only conflict left is another booking for the same quote.
            try {
              await tx.transaction(async (sp) => {
                await sp
                  .update(schema.booking)
                  .set({ status: "confirmed", expiresAt: null })
                  .where(eq(schema.booking.id, existing.id));
              });
              honoured = true;
            } catch (err) {
              // 23505: another booking now owns the quoted inquiry.
              if (!isPgUniqueViolation(err)) throw err;
            }
          }

          if (!honoured) {
            await tx
              .update(schema.booking)
              .set({
                amountPaidCents: newPaid,
                stripePaymentIntentId: paymentIntentId,
              })
              .where(eq(schema.booking.id, existing.id));
            return {
              kind: "needs_review",
              reference: existing.reference,
              ...(flagged ? { reason: flagged } : {}),
            };
          }

          const confirmedAt = existing.confirmedAt ?? new Date();

          await tx
            .update(schema.booking)
            .set({
              status:
                existing.status === "completed" ? "completed" : "confirmed",
              confirmedAt,
              expiresAt: null,
              amountPaidCents: newPaid,
              stripePaymentIntentId: paymentIntentId,
            })
            .where(eq(schema.booking.id, existing.id));

          if (existing.inquiryId) {
            await tx
              .update(schema.inquiry)
              .set({ status: "converted" })
              .where(eq(schema.inquiry.id, existing.inquiryId));
          }

          let vehicleName: string | null = null;
          if (existing.vehicleId) {
            const [veh] = await tx
              .select({ name: schema.vehicle.name })
              .from(schema.vehicle)
              .where(eq(schema.vehicle.id, existing.vehicleId))
              .limit(1);
            vehicleName = veh?.name ?? null;
          }

          let tourTitle: string | null = null;
          if (existing.tourId) {
            const [tourRow] = await tx
              .select({ title: schema.tour.title })
              .from(schema.tour)
              .where(eq(schema.tour.id, existing.tourId))
              .limit(1);
            tourTitle = tourRow?.title ?? null;
          }

          const rawToken = deriveGuestAccessToken(
            existing.id,
            existing.reference,
          );
          return {
            kind: "confirmed",
            email: {
              reference: existing.reference,
              customerName: existing.customerName,
              customerEmail: existing.customerEmail,
              customerPhone: existing.customerPhone,
              serviceType: existing.serviceType,
              pickupLocation: existing.pickupLocation,
              dropoffLocation: existing.dropoffLocation,
              startAt: existing.startAt,
              endAt: existing.endAt,
              totalCents: existing.totalCents,
              amountPaidCents: newPaid,
              secureBookingUrl: buildSecureBookingUrl(
                existing.reference,
                rawToken,
              ),
              customerHasAccount: true,
              passengers: existing.passengers,
              paymentMode: existing.paymentMode,
              confirmedAt,
              vehicleName,
              tourTitle,
              notes: existing.notes,
              pricingSnapshot: existing.pricingSnapshot,
            },
          };
        },
      );
    } catch (err) {
      // Backstop for the (booking_id, stripe_object_id) unique index: a concurrent path won.
      if (isPgUniqueViolation(err)) return { kind: "already_recorded" };
      throw err;
    }

    if (outcome.kind === "confirmed") {
      outcome.email.customerHasAccount = await emailHasAccount(
        outcome.email.customerEmail,
      );
      await createAdminNotification({
        type: "booking_confirmed",
        title: `Payment confirmed: ${outcome.email.reference}`,
        body: `${outcome.email.customerName} paid ${formatAud(params.amountTotalCents)} (${outcome.email.serviceType.replaceAll("_", " ")})`,
        href: `/admin/bookings?q=${encodeURIComponent(outcome.email.reference)}`,
      });
    } else if (outcome.kind === "needs_review") {
      await createAdminNotification({
        type: "payment_needs_review",
        title: `Refund required: ${outcome.reference}`,
        body:
          outcome.reason === "overpaid"
            ? `${formatAud(params.amountTotalCents)} was paid after this booking was already fully paid (for example, two payment links were both paid). Refund this extra payment in Stripe.`
            : outcome.reason === "quote_withdrawn"
              ? `${formatAud(params.amountTotalCents)} was paid on a quotation checkout after the enquiry was closed or re-quoted. Review it: refund in Stripe, or confirm the booking if you still want it.`
              : `${formatAud(params.amountTotalCents)} was paid for a booking that is no longer active (cancelled, refunded or its slot was re-booked). Review and refund in Stripe.`,
        href: `/admin/bookings?q=${encodeURIComponent(outcome.reference)}`,
      });
    }
    return outcome;
  },

  async expireCheckoutSession(params) {
    await db.transaction(async (tx) => {
      if (params.paymentRequestId) {
        await tx
          .update(schema.paymentRequest)
          .set({ status: "expired" })
          .where(
            and(
              eq(schema.paymentRequest.id, params.paymentRequestId),
              eq(schema.paymentRequest.status, "open"),
              eq(
                schema.paymentRequest.stripeCheckoutSessionId,
                params.sessionId,
              ),
            ),
          );
        return;
      }

      await tx
        .update(schema.booking)
        .set({ status: "expired" })
        .where(
          and(
            eq(schema.booking.id, params.bookingId),
            eq(schema.booking.status, "pending_payment"),
            eq(schema.booking.stripeCheckoutSessionId, params.sessionId),
          ),
        );
    });
  },

  async releaseEvent(eventId) {
    await db
      .delete(schema.stripeWebhookEvent)
      .where(eq(schema.stripeWebhookEvent.id, eventId));
  },

  async recordFailedPayment(params) {
    await db
      .insert(schema.payment)
      .values({
        bookingId: params.bookingId,
        stripeEventId: params.eventId,
        stripeObjectId: params.paymentIntentId,
        type: "full",
        amountCents: params.amountCents,
        status: "failed",
        rawEventType: params.eventType,
      })
      .onConflictDoNothing({ target: schema.payment.stripeEventId });
  },

  alertRefundFailed: (params) => alertRefundFailedDefault(params),

  async recordRefund(params) {
    await db.transaction(async (tx) => {
      // Any of the booking's payments (deposit or balance) may be refunded, including from
      // the Stripe Dashboard, so find the booking through every payment we recorded.
      const bookingId = await findBookingIdForPaymentIntent(
        tx,
        params.paymentIntentId,
      );
      if (!bookingId) return;
      await applyChargeRefundTotal(tx, {
        bookingId,
        chargeId: params.chargeId,
        chargeAmountRefundedCents: params.totalChargeRefundedCents,
        ledgerKey: params.eventId,
        eventType: params.eventType,
      });
    });
  },
};

async function alertRefundFailedDefault(params: {
  paymentIntentId: string | null;
  bookingIdHint: string | null;
  amountCents: number;
  failureReason: string | null;
}): Promise<void> {
  // Our own refunds carry the booking id; Dashboard refunds are found through the payment.
  const bookingId =
    params.bookingIdHint ??
    (params.paymentIntentId
      ? await db.transaction((tx) =>
          findBookingIdForPaymentIntent(tx, params.paymentIntentId!),
        )
      : null);
  const [booking] = bookingId
    ? await db
        .select({ reference: schema.booking.reference })
        .from(schema.booking)
        .where(eq(schema.booking.id, bookingId))
        .limit(1)
    : [];
  const label =
    booking?.reference ?? params.paymentIntentId ?? "unknown payment";
  await createAdminNotification({
    type: "payment_needs_review",
    title: `Refund failed: ${label}`,
    body: `A refund of ${formatAud(params.amountCents)} failed${params.failureReason ? ` (${params.failureReason.replaceAll("_", " ")})` : ""}, so the customer did not receive it. The booking may still show it as refunded. Issue the refund again in Stripe.`,
    href: booking
      ? `/admin/bookings?q=${encodeURIComponent(booking.reference)}`
      : "/admin/bookings",
  });
}

export type WebhookDeps = {
  persistence: WebhookPersistence;
  sendConfirmationEmails: (data: BookingConfirmationEmailData) => Promise<void>;
};

const defaultDeps: WebhookDeps = {
  persistence: defaultPersistence,
  sendConfirmationEmails: sendBookingConfirmationEmails,
};

function parseSessionPaymentType(
  session: Stripe.Checkout.Session,
): "deposit" | "balance" | "full" {
  const rawType = session.metadata?.paymentType;
  return rawType === "deposit"
    ? "deposit"
    : rawType === "balance"
      ? "balance"
      : "full";
}

function sessionPaymentIntentId(
  session: Stripe.Checkout.Session,
): string | null {
  return typeof session.payment_intent === "string"
    ? session.payment_intent
    : (session.payment_intent?.id ?? null);
}

async function fulfillCheckoutSession(
  session: Stripe.Checkout.Session,
  eventId: string,
  eventType: string,
  deps: WebhookDeps,
): Promise<WebhookHandlingResult> {
  const bookingId = session.metadata?.bookingId;
  if (!bookingId) return { processed: false, reason: "booking_not_found" };

  // Delayed-notification methods complete the session while still `unpaid`; they are
  // fulfilled later by `checkout.session.async_payment_succeeded`.
  if (!isFulfillableCheckoutSession(session)) {
    return { processed: false, reason: "not_paid", bookingId };
  }
  if (session.mode !== undefined && session.mode !== "payment") {
    return { processed: false, reason: "invalid_session", bookingId };
  }

  const outcome = await deps.persistence.confirmCheckoutSession({
    eventId,
    eventType,
    bookingId,
    paymentType: parseSessionPaymentType(session),
    paymentRequestId: session.metadata?.paymentRequestId,
    sessionId: session.id,
    paymentIntentId: sessionPaymentIntentId(session),
    amountTotalCents: session.amount_total ?? 0,
  });

  switch (outcome.kind) {
    case "confirmed":
      await deps.sendConfirmationEmails(outcome.email);
      return { processed: true, bookingId };
    case "already_recorded":
      return { processed: false, reason: "duplicate", bookingId };
    case "needs_review":
      return { processed: true, reason: "needs_review", bookingId };
    case "invalid":
      return { processed: false, reason: "invalid_session", bookingId };
    case "booking_not_found":
      return { processed: false, reason: "booking_not_found" };
  }
}

/**
 * Processes a signature-verified Stripe event idempotently.
 * Only this path (and the throttled reconcile below, via the same persistence) may
 * transition a booking to `confirmed`.
 */
export async function handleStripeWebhookEvent(
  event: Stripe.Event,
  deps: WebhookDeps = defaultDeps,
): Promise<WebhookHandlingResult> {
  const isNew = await deps.persistence.recordEventOnce(event.id, event.type);
  if (!isNew) {
    return { processed: false, reason: "duplicate" };
  }

  try {
    return await dispatchStripeEvent(event, deps);
  } catch (err) {
    // Let Stripe's retry reprocess the event instead of it being dropped as a duplicate.
    await deps.persistence.releaseEvent?.(event.id).catch(() => undefined);
    throw err;
  }
}

async function dispatchStripeEvent(
  event: Stripe.Event,
  deps: WebhookDeps,
): Promise<WebhookHandlingResult> {
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const session = event.data.object as Stripe.Checkout.Session;
      return fulfillCheckoutSession(session, event.id, event.type, deps);
    }

    case "checkout.session.async_payment_failed": {
      const session = event.data.object as Stripe.Checkout.Session;
      const bookingId = session.metadata?.bookingId;
      if (!bookingId) return { processed: false, reason: "booking_not_found" };
      const paymentIntentId = sessionPaymentIntentId(session);
      if (paymentIntentId) {
        await deps.persistence.recordFailedPayment({
          eventId: event.id,
          eventType: event.type,
          bookingId,
          paymentIntentId,
          amountCents: session.amount_total ?? 0,
        });
      }
      // Mark the unpaid booking as expired.
      await deps.persistence.expireCheckoutSession({
        bookingId,
        sessionId: session.id,
        paymentRequestId: session.metadata?.paymentRequestId,
      });
      return { processed: true, bookingId };
    }

    case "checkout.session.expired": {
      const session = event.data.object as Stripe.Checkout.Session;
      const bookingId = session.metadata?.bookingId;
      if (!bookingId) return { processed: false, reason: "booking_not_found" };

      await deps.persistence.expireCheckoutSession({
        bookingId,
        sessionId: session.id,
        paymentRequestId: session.metadata?.paymentRequestId,
      });
      return { processed: true, bookingId };
    }

    case "payment_intent.payment_failed": {
      const intent = event.data.object as Stripe.PaymentIntent;
      const bookingId = intent.metadata?.bookingId;
      if (!bookingId) return { processed: false, reason: "booking_not_found" };

      await deps.persistence.recordFailedPayment({
        eventId: event.id,
        eventType: event.type,
        bookingId,
        paymentIntentId: intent.id,
        amountCents: intent.amount,
      });
      return { processed: true, bookingId };
    }

    case "charge.refunded": {
      const charge = event.data.object as Stripe.Charge;
      const paymentIntentId =
        typeof charge.payment_intent === "string"
          ? charge.payment_intent
          : charge.payment_intent?.id;
      if (!paymentIntentId)
        return { processed: false, reason: "booking_not_found" };

      await deps.persistence.recordRefund({
        eventId: event.id,
        eventType: event.type,
        paymentIntentId,
        chargeId: charge.id,
        amountRefundedDeltaCents: charge.amount_refunded,
        totalChargeRefundedCents: charge.amount_refunded,
      });
      return { processed: true };
    }

    case "refund.failed": {
      const refund = event.data.object as Stripe.Refund;
      const paymentIntentId =
        typeof refund.payment_intent === "string"
          ? refund.payment_intent
          : (refund.payment_intent?.id ?? null);
      const bookingIdHint = refund.metadata?.bookingId ?? null;
      await deps.persistence.alertRefundFailed?.({
        paymentIntentId,
        bookingIdHint,
        amountCents: refund.amount,
        failureReason: refund.failure_reason ?? null,
      });
      return {
        processed: true,
        ...(bookingIdHint ? { bookingId: bookingIdHint } : {}),
      };
    }

    default:
      return { processed: false, reason: "ignored_event" };
  }
}

/** Only bookings this recent are reconciled from page loads; older ones rely on webhooks. */
const RECONCILE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

/**
 * Fallback server-side Stripe Checkout reconciliation for the success / receipt pages,
 * when the webhook is still in flight. Throttled per booking so page loads cannot drive
 * unbounded Stripe API calls, and serialised with the webhook by the row lock in
 * `confirmCheckoutSession`.
 */
export async function reconcilePendingBookingWithStripe(
  bookingId: string,
): Promise<boolean> {
  const [row] = await db
    .select({
      id: schema.booking.id,
      status: schema.booking.status,
      stripeCheckoutSessionId: schema.booking.stripeCheckoutSessionId,
      createdAt: schema.booking.createdAt,
    })
    .from(schema.booking)
    .where(eq(schema.booking.id, bookingId))
    .limit(1);

  if (
    !row ||
    row.status !== "pending_payment" ||
    !row.stripeCheckoutSessionId
  ) {
    return false;
  }
  if (Date.now() - row.createdAt.getTime() > RECONCILE_MAX_AGE_MS) {
    return false;
  }

  // At most 3 Stripe lookups per booking per minute, regardless of who reloads the page.
  const throttle = await getRateLimiter().limit(
    `stripe_reconcile:${row.id}`,
    3,
    60,
  );
  if (!throttle.allowed) return false;

  try {
    const session = await getStripeGateway().retrieveCheckoutSession(
      row.stripeCheckoutSessionId,
    );
    if (!isFulfillableCheckoutSession(session)) return false;
    if (session.metadata?.bookingId !== row.id) return false;
    // Payment-request (balance) sessions are only fulfilled by webhooks.
    if (session.metadata?.paymentRequestId) return false;

    const outcome = await defaultPersistence.confirmCheckoutSession({
      eventId: `reconcile:${session.id}`,
      eventType: "checkout.session.completed",
      bookingId: row.id,
      paymentType: parseSessionPaymentType(session),
      sessionId: session.id,
      paymentIntentId: sessionPaymentIntentId(session),
      amountTotalCents: session.amount_total ?? 0,
    });

    if (outcome.kind === "confirmed") {
      await sendBookingConfirmationEmails(outcome.email);
      return true;
    }
    return false;
  } catch (err) {
    console.warn("[stripe-reconcile] Unable to verify Checkout Session:", err);
    return false;
  }
}

export const paymentSqlRef = sql;
