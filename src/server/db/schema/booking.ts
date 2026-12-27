import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { tour, vehicle } from "./catalog";
import { coupon } from "./coupon";
import { inquiry } from "./inquiry";
import { audOnly, createdAt, currencyColumn, updatedAt } from "./_shared";
import {
  bookingStatusEnum,
  cancelledByEnum,
  drivingAreaEnum,
  paymentModeEnum,
  paymentRequestStatusEnum,
  paymentRequestTypeEnum,
  paymentStatusEnum,
  paymentTypeEnum,
  serviceTypeEnum,
  transferDirectionEnum,
  transmissionPreferenceEnum,
} from "./enums";

/** Itemised price frozen at checkout so later price edits never change past bookings. */
export type PricingSnapshot = {
  version: 1;
  currency: "AUD";
  lines: Array<{ label: string; quantity: number; unitCents: number; totalCents: number }>;
  adjustments: Array<{ ruleId: string | null; label: string; amountCents: number }>;
  totalCents: number;
  depositCents: number;
  computedAt: string;
  /** Binds an inquiry booking to the exact quotation version it was created from. */
  quotedAt?: string;
};

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

export const booking = pgTable(
  "booking",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Human-readable, e.g. HW-7K3M9QX2 (Crockford base32, no ambiguous characters). */
    reference: text("reference").notNull(),
    /** Null for guest checkout. */
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    serviceType: serviceTypeEnum("service_type").notNull(),
    vehicleId: uuid("vehicle_id").references(() => vehicle.id, { onDelete: "restrict" }),
    tourId: uuid("tour_id").references(() => tour.id, { onDelete: "restrict" }),
    /** Set when a custom trip / quote inquiry is converted into a payable booking. */
    inquiryId: uuid("inquiry_id").references(() => inquiry.id, { onDelete: "set null" }),

    pickupLocation: text("pickup_location").notNull(),
    dropoffLocation: text("dropoff_location").notNull(),
    /** Stored in UTC; displayed and evaluated in Asia/Kathmandu. */
    startAt: ts("start_at").notNull(),
    endAt: ts("end_at").notNull(),
    passengers: integer("passengers").notNull(),
    transmissionPreference: transmissionPreferenceEnum("transmission_preference"),

    // Rental specifics
    drivingArea: drivingAreaEnum("driving_area"),

    // Airport-transfer specifics
    transferDirection: transferDirectionEnum("transfer_direction"),
    airportCode: text("airport_code"),
    flightNumber: text("flight_number"),
    trackFlight: boolean("track_flight").notNull().default(false),
    luggageCount: integer("luggage_count"),

    // Contact details (guest checkout has no user row)
    customerName: text("customer_name").notNull(),
    customerEmail: text("customer_email").notNull(),
    customerPhone: text("customer_phone").notNull(),
    notes: text("notes"),

    status: bookingStatusEnum("status").notNull().default("pending_payment"),

    // Money: integer AUD cents only
    paymentMode: paymentModeEnum("payment_mode").notNull(),
    totalCents: integer("total_cents").notNull(),
    depositCents: integer("deposit_cents").notNull().default(0),
    amountPaidCents: integer("amount_paid_cents").notNull().default(0),
    amountRefundedCents: integer("amount_refunded_cents").notNull().default(0),
    currency: currencyColumn(),
    pricingSnapshot: jsonb("pricing_snapshot").$type<PricingSnapshot>().notNull(),

    /** Coupon applied at checkout. `total_cents` is already reduced by `discount_cents`. */
    couponId: uuid("coupon_id").references(() => coupon.id, { onDelete: "restrict" }),
    couponCode: text("coupon_code"),
    discountCents: integer("discount_cents").notNull().default(0),

    /** When an unpaid (pending_payment) checkout expires. */
    expiresAt: ts("expires_at"),
    stripeCheckoutSessionId: text("stripe_checkout_session_id"),
    stripePaymentIntentId: text("stripe_payment_intent_id"),

    /** SHA-256 of the guest access token emailed to the customer; the raw token is never stored. */
    accessTokenHash: text("access_token_hash"),

    confirmedAt: ts("confirmed_at"),
    cancelledAt: ts("cancelled_at"),
    cancelledBy: cancelledByEnum("cancelled_by"),
    cancellationReason: text("cancellation_reason"),

    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("booking_reference_idx").on(t.reference),
    uniqueIndex("booking_checkout_session_idx").on(t.stripeCheckoutSessionId),
    uniqueIndex("booking_access_token_hash_idx").on(t.accessTokenHash),
    index("booking_status_start_idx").on(t.status, t.startAt),
    index("booking_vehicle_time_idx").on(t.vehicleId, t.startAt, t.endAt),
    index("booking_user_idx").on(t.userId),
    // One active booking per quoted inquiry (migration 0007).
    uniqueIndex("booking_inquiry_active_idx")
      .on(t.inquiryId)
      .where(
        sql`${t.inquiryId} IS NOT NULL AND ${t.status} IN ('pending_payment', 'confirmed', 'completed')`,
      ),
    index("booking_customer_email_idx").on(sql`lower(${t.customerEmail})`),
    // Admin lists / dashboard sort and filter on created_at (migration 0008).
    index("booking_created_at_idx").on(t.createdAt),
    // Inquiry → booking lookups for any status, and FK ON DELETE SET NULL (migration 0008).
    index("booking_inquiry_idx").on(t.inquiryId),
    // Webhook refund / payment_intent events resolve the booking by PaymentIntent (migration 0008).
    index("booking_payment_intent_idx").on(t.stripePaymentIntentId),
    // Lets the checkout-expiry job find unpaid bookings to expire without scanning the table.
    index("booking_pending_expiry_idx").on(t.expiresAt).where(sql`${t.status} = 'pending_payment'`),

    // Coupon uses are counted from bookings (migration 0013).
    index("booking_coupon_idx").on(t.couponId).where(sql`${t.couponId} IS NOT NULL`),

    check("booking_discount_non_negative", sql`${t.discountCents} >= 0`),
    check("booking_reference_format", sql`${t.reference} ~ '^HW-[0-9A-HJKMNP-TV-Z]{8}$'`),
    check("booking_time_order", sql`${t.endAt} > ${t.startAt}`),
    check("booking_passengers_positive", sql`${t.passengers} >= 1`),
    check("booking_luggage_non_negative", sql`${t.luggageCount} IS NULL OR ${t.luggageCount} >= 0`),
    check("booking_total_non_negative", sql`${t.totalCents} >= 0`),
    check("booking_deposit_range", sql`${t.depositCents} BETWEEN 0 AND ${t.totalCents}`),
    check("booking_paid_non_negative", sql`${t.amountPaidCents} >= 0`),
    check("booking_refund_range", sql`${t.amountRefundedCents} BETWEEN 0 AND ${t.amountPaidCents}`),
    check("booking_currency_aud", audOnly),
    check("booking_pending_has_expiry", sql`${t.status} <> 'pending_payment' OR ${t.expiresAt} IS NOT NULL`),
    // Each service type must reference what it books.
    check(
      "booking_service_target",
      sql`(
        (${t.serviceType} = 'rental' AND ${t.vehicleId} IS NOT NULL AND ${t.tourId} IS NULL AND ${t.drivingArea} IS NOT NULL)
        OR (${t.serviceType} = 'airport_transfer' AND ${t.vehicleId} IS NOT NULL AND ${t.tourId} IS NULL AND ${t.transferDirection} IS NOT NULL AND ${t.airportCode} IS NOT NULL)
        OR (${t.serviceType} NOT IN ('rental', 'airport_transfer', 'tour', 'custom') AND ${t.vehicleId} IS NOT NULL AND ${t.tourId} IS NULL)
        OR (${t.serviceType} = 'tour' AND ${t.tourId} IS NOT NULL)
        OR (${t.serviceType} = 'custom')
      )`,
    ),
    // No double-booking constraint: overlapping bookings on one vehicle are allowed because
    // the business sources extra vehicles from partner rentals (dropped in migration 0009).
  ],
);

/**
 * Money movements confirmed by Stripe webhooks. `stripe_event_id` is unique so a
 * replayed event can never record the same payment or refund twice.
 */
export const payment = pgTable(
  "payment",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    bookingId: uuid("booking_id")
      .notNull()
      .references(() => booking.id, { onDelete: "restrict" }),
    stripeEventId: text("stripe_event_id").notNull(),
    /** Checkout Session, PaymentIntent or Refund id the event refers to. */
    stripeObjectId: text("stripe_object_id"),
    type: paymentTypeEnum("type").notNull(),
    amountCents: integer("amount_cents").notNull(),
    currency: currencyColumn(),
    status: paymentStatusEnum("status").notNull(),
    rawEventType: text("raw_event_type").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("payment_stripe_event_idx").on(t.stripeEventId),
    index("payment_booking_idx").on(t.bookingId),
    // A Checkout Session / PaymentIntent is applied once per booking (migration 0007).
    uniqueIndex("payment_booking_object_succeeded_idx")
      .on(t.bookingId, t.stripeObjectId)
      .where(
        sql`${t.status} = 'succeeded' AND ${t.type} <> 'refund' AND ${t.stripeObjectId} IS NOT NULL`,
      ),
    check("payment_amount_non_negative", sql`${t.amountCents} >= 0`),
    check("payment_currency_aud", audOnly),
  ],
);

/**
 * Idempotency ledger for EVERY verified webhook event, including ones that do
 * not create a payment row (e.g. checkout.session.expired). The handler inserts
 * here first, in the same transaction as its side effects, and skips duplicates.
 */
export const stripeWebhookEvent = pgTable("stripe_webhook_event", {
  id: text("id").primaryKey(),
  type: text("type").notNull(),
  receivedAt: createdAt(),
});

/**
 * Single-use Checkout Sessions created by staff: deposit-mode balance payments
 * and agreed custom-trip quotes. Regenerating a link cancels the previous one.
 */
export const paymentRequest = pgTable(
  "payment_request",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    bookingId: uuid("booking_id")
      .notNull()
      .references(() => booking.id, { onDelete: "restrict" }),
    type: paymentRequestTypeEnum("type").notNull(),
    amountCents: integer("amount_cents").notNull(),
    currency: currencyColumn(),
    status: paymentRequestStatusEnum("status").notNull().default("open"),
    stripeCheckoutSessionId: text("stripe_checkout_session_id"),
    expiresAt: ts("expires_at").notNull(),
    paidAt: ts("paid_at"),
    createdByUserId: text("created_by_user_id").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("payment_request_session_idx").on(t.stripeCheckoutSessionId),
    index("payment_request_booking_idx").on(t.bookingId),
    // At most one open request per booking.
    uniqueIndex("payment_request_one_open_idx").on(t.bookingId).where(sql`${t.status} = 'open'`),
    check("payment_request_amount_positive", sql`${t.amountCents} > 0`),
    check("payment_request_currency_aud", audOnly),
  ],
);
