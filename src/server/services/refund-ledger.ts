import "server-only";
import { and, desc, eq, like, ne, sql } from "drizzle-orm";
import { db, schema } from "@/server/db";
import {
  bookingRefundedTotal,
  chargeRefundDelta,
} from "@/server/services/refund-math";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** The booking a Stripe PaymentIntent paid for, whichever of its payments it was. */
export async function findBookingIdForPaymentIntent(
  tx: Tx,
  paymentIntentId: string,
): Promise<string | null> {
  const [fromPayments] = await tx
    .select({ bookingId: schema.payment.bookingId })
    .from(schema.payment)
    .where(
      and(
        eq(schema.payment.stripeObjectId, paymentIntentId),
        eq(schema.payment.status, "succeeded"),
        ne(schema.payment.type, "refund"),
      ),
    )
    .limit(1);
  if (fromPayments) return fromPayments.bookingId;

  const [fromBooking] = await tx
    .select({ id: schema.booking.id })
    .from(schema.booking)
    .where(eq(schema.booking.stripePaymentIntentId, paymentIntentId))
    .limit(1);
  return fromBooking?.id ?? null;
}

/** Every PaymentIntent that paid for the booking, newest first. */
export async function listBookingPaymentIntentIds(
  tx: Tx,
  booking: { id: string; stripePaymentIntentId: string | null },
): Promise<string[]> {
  const rows = await tx
    .select({ paymentIntentId: schema.payment.stripeObjectId })
    .from(schema.payment)
    .where(
      and(
        eq(schema.payment.bookingId, booking.id),
        eq(schema.payment.status, "succeeded"),
        ne(schema.payment.type, "refund"),
        like(schema.payment.stripeObjectId, "pi\\_%"),
      ),
    )
    .orderBy(desc(schema.payment.createdAt));
  const ids = rows
    .map((r) => r.paymentIntentId)
    .filter((id): id is string => Boolean(id));
  if (
    booking.stripePaymentIntentId &&
    !ids.includes(booking.stripePaymentIntentId)
  ) {
    ids.unshift(booking.stripePaymentIntentId);
  }
  return [...new Set(ids)];
}

/**
 * Records Stripe's latest "amount refunded" for one charge and updates the booking's refunded
 * total and status. Safe to call any number of times, from the admin refund and the
 * `charge.refunded` webhook alike. Locks the booking row.
 */
export async function applyChargeRefundTotal(
  tx: Tx,
  params: {
    bookingId: string;
    chargeId: string;
    chargeAmountRefundedCents: number;
    /** Unique per observation, e.g. the webhook event id or `refund:re_...`. */
    ledgerKey: string;
    eventType: string;
  },
): Promise<{ refundedTotalCents: number; fullyRefunded: boolean } | null> {
  const [booking] = await tx
    .select({
      id: schema.booking.id,
      status: schema.booking.status,
      amountPaidCents: schema.booking.amountPaidCents,
      amountRefundedCents: schema.booking.amountRefundedCents,
    })
    .from(schema.booking)
    .where(eq(schema.booking.id, params.bookingId))
    .limit(1)
    .for("update");
  if (!booking) return null;

  const refundRowsFor = (extra?: ReturnType<typeof eq>) =>
    and(
      eq(schema.payment.bookingId, booking.id),
      eq(schema.payment.type, "refund"),
      eq(schema.payment.status, "succeeded"),
      extra,
    );

  const [{ recorded }] = await tx
    .select({
      recorded: sql<number>`coalesce(sum(${schema.payment.amountCents}), 0)::int`,
    })
    .from(schema.payment)
    .where(refundRowsFor(eq(schema.payment.stripeObjectId, params.chargeId)));

  const delta = chargeRefundDelta(recorded, params.chargeAmountRefundedCents);
  if (delta > 0) {
    await tx
      .insert(schema.payment)
      .values({
        bookingId: booking.id,
        stripeEventId: params.ledgerKey,
        stripeObjectId: params.chargeId,
        type: "refund",
        amountCents: delta,
        status: "succeeded",
        rawEventType: params.eventType,
      })
      .onConflictDoNothing({ target: schema.payment.stripeEventId });
  }

  const [{ ledger }] = await tx
    .select({
      ledger: sql<number>`coalesce(sum(${schema.payment.amountCents}), 0)::int`,
    })
    .from(schema.payment)
    .where(refundRowsFor());

  const refundedTotalCents = bookingRefundedTotal({
    amountPaidCents: booking.amountPaidCents,
    existingRefundedCents: booking.amountRefundedCents,
    ledgerRefundedCents: ledger,
  });
  const fullyRefunded =
    booking.amountPaidCents > 0 &&
    refundedTotalCents >= booking.amountPaidCents;

  await tx
    .update(schema.booking)
    .set({
      amountRefundedCents: refundedTotalCents,
      status: fullyRefunded ? "refunded" : booking.status,
    })
    .where(eq(schema.booking.id, booking.id));

  return { refundedTotalCents, fullyRefunded };
}
