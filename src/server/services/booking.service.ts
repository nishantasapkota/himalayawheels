import "server-only";
import crypto from "node:crypto";
import { and, eq, gt, lte, sql } from "drizzle-orm";
import { env } from "@/config/env";
import { normalizeCouponCode } from "@/lib/coupons";
import { formatAud } from "@/lib/formatters";
import { db, schema } from "@/server/db";
import { getStripeGateway } from "@/server/integrations/stripe";
import {
  type CheckoutSessionState,
  classifyCheckoutSession,
} from "@/server/integrations/stripe/session-state";
import { checkoutSessionIdempotencyKey } from "@/server/integrations/stripe/idempotency";
import {
  findTransferCapacityIssue,
  pickVehicleForCategory,
} from "@/server/services/availability.service";
import { reserveCoupon } from "@/server/services/coupon.service";
import { sendCustomQuoteNotifications } from "@/server/services/email.service";
import { createAdminNotification } from "@/server/services/notification.service";
import {
  NoFixedRateError,
  quoteBookingFromDb,
} from "@/server/services/pricing.service";
import {
  bookingReferenceSchema,
  checkoutBookingInputSchema,
  customTripQuoteInputSchema,
  type CheckoutBookingInput,
  type CustomTripQuoteInput,
} from "@/server/validators/booking";

const CROCKFORD_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

export function generateBookingReference(): string {
  const bytes = crypto.randomBytes(8);
  let code = "";
  for (const byte of bytes) {
    code += CROCKFORD_ALPHABET[byte % CROCKFORD_ALPHABET.length];
  }
  return `HW-${code}`;
}

/**
 * Derives an unguessable 256-bit guest access token for a booking without ever
 * persisting the raw token in Postgres or Stripe metadata. Only its SHA-256
 * hash is stored in `booking.access_token_hash`.
 */
export function deriveGuestAccessToken(
  bookingId: string,
  reference: string,
): string {
  return crypto
    .createHmac("sha256", env.BETTER_AUTH_SECRET)
    .update(`guest-booking:${bookingId}:${reference}`)
    .digest("hex");
}

export function hashAccessToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function verifyAccessTokenHash(
  rawToken: string,
  storedHash: string | null,
): boolean {
  if (!storedHash) return false;
  const candidate = Buffer.from(hashAccessToken(rawToken), "hex");
  const expected = Buffer.from(storedHash, "hex");
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

export function buildSecureBookingUrl(
  reference: string,
  rawToken: string,
): string {
  const base = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  return `${base}/booking/${encodeURIComponent(reference)}?token=${encodeURIComponent(rawToken)}`;
}

/** Relative guest link for a booking, for use inside the app. */
export function buildGuestBookingPath(
  bookingId: string,
  reference: string,
): string {
  const rawToken = deriveGuestAccessToken(bookingId, reference);
  return `/booking/${encodeURIComponent(reference)}?token=${encodeURIComponent(rawToken)}`;
}

/**
 * Guest quotation links work like guest booking links: the token is an HMAC of the
 * inquiry id, so it is never stored and always opens the latest quotation for that
 * inquiry. Rotating `BETTER_AUTH_SECRET` invalidates every link already sent.
 */
export function deriveGuestQuoteToken(inquiryId: string): string {
  return crypto
    .createHmac("sha256", env.BETTER_AUTH_SECRET)
    .update(`guest-quote:${inquiryId}`)
    .digest("hex");
}

export function verifyGuestQuoteToken(
  inquiryId: string,
  rawToken: string | undefined,
): boolean {
  if (!rawToken || !/^[0-9a-f]{64}$/i.test(rawToken)) return false;
  const candidate = Buffer.from(rawToken.toLowerCase(), "hex");
  const expected = Buffer.from(deriveGuestQuoteToken(inquiryId), "hex");
  return (
    candidate.length === expected.length &&
    crypto.timingSafeEqual(candidate, expected)
  );
}

export function buildGuestQuoteUrl(inquiryId: string): string {
  const base = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  return `${base}/quote/${encodeURIComponent(inquiryId)}?token=${deriveGuestQuoteToken(inquiryId)}`;
}

/**
 * Unpaid checkouts (holds) one browser or account may keep open per email. Starting
 * another releases the oldest of THEIR OWN holds. Holds started from another browser or
 * account are never touched, so nobody can cancel a customer's checkout by typing that
 * customer's email. Holds don't reserve vehicles, and checkout starts are rate limited per IP.
 */
export const MAX_ACTIVE_HOLDS_PER_EMAIL = 2;

/** Who is starting a checkout: the signed-in account and/or the holds this browser started. */
export type HoldOwner = {
  userId: string | null;
  /** Booking ids from this browser's hold cookie (see `checkout-hold-cookie.ts`). */
  browserHoldIds: readonly string[];
};

export function isOwnHold(
  hold: { id: string; userId: string | null },
  owner: HoldOwner,
): boolean {
  return Boolean(
    (owner.userId && hold.userId === owner.userId) ||
    owner.browserHoldIds.includes(hold.id),
  );
}

/** Picks the oldest of the owner's holds to release so a new hold keeps them within the limit. */
export function selectHoldsToRelease<
  T extends { id: string; userId: string | null; createdAt: Date },
>(
  activeHolds: T[],
  owner: HoldOwner,
  max: number = MAX_ACTIVE_HOLDS_PER_EMAIL,
): T[] {
  const own = activeHolds.filter((hold) => isOwnHold(hold, owner));
  const excess = own.length - (max - 1);
  if (excess <= 0) return [];
  return own
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    .slice(0, excess);
}

/**
 * Makes sure a hold's Checkout Session can no longer take a payment, and reports whether
 * money was already taken. Throws if Stripe can't be reached, so callers fail closed.
 */
export async function closeCheckoutSession(
  sessionId: string,
): Promise<CheckoutSessionState> {
  const gateway = getStripeGateway();
  const state = classifyCheckoutSession(
    await gateway.retrieveCheckoutSession(sessionId),
  );
  if (state !== "open") return state;
  try {
    await gateway.expireCheckoutSession(sessionId);
    return "closed";
  } catch (err) {
    // It may have been paid (or expired) between the two calls.
    const again = classifyCheckoutSession(
      await gateway.retrieveCheckoutSession(sessionId),
    );
    if (again !== "open") return again;
    throw err;
  }
}

/**
 * Makes room for one more hold by expiring the owner's oldest unpaid bookings for this email
 * and their Checkout Sessions. A hold whose payment is already in progress is left alone for
 * the webhook to settle.
 */
export async function releaseExcessHolds(
  email: string,
  owner: HoldOwner,
  now: Date = new Date(),
): Promise<void> {
  if (!owner.userId && owner.browserHoldIds.length === 0) return;

  const activeHolds = await db
    .select({
      id: schema.booking.id,
      userId: schema.booking.userId,
      createdAt: schema.booking.createdAt,
      stripeCheckoutSessionId: schema.booking.stripeCheckoutSessionId,
    })
    .from(schema.booking)
    .where(
      and(
        eq(schema.booking.status, "pending_payment"),
        eq(
          sql`lower(${schema.booking.customerEmail})`,
          email.trim().toLowerCase(),
        ),
        gt(schema.booking.expiresAt, now),
      ),
    );

  for (const hold of selectHoldsToRelease(activeHolds, owner)) {
    if (hold.stripeCheckoutSessionId) {
      try {
        if (
          (await closeCheckoutSession(hold.stripeCheckoutSessionId)) ===
          "paid_or_processing"
        ) {
          continue;
        }
      } catch {
        continue;
      }
    }
    await db
      .update(schema.booking)
      .set({ status: "expired", expiresAt: null })
      .where(
        and(
          eq(schema.booking.id, hold.id),
          eq(schema.booking.status, "pending_payment"),
        ),
      );
  }
}

/**
 * Frees a coupon the customer reserved in an earlier checkout they didn't finish, so they can
 * go back and try again with the same code. Only their own holds are closed, in Stripe first;
 * one that is already paid or can't be checked keeps its reservation.
 */
export async function releaseOwnCouponHolds(
  email: string,
  couponCode: string,
  owner: HoldOwner,
): Promise<void> {
  if (!owner.userId && owner.browserHoldIds.length === 0) return;

  const holds = await db
    .select({
      id: schema.booking.id,
      userId: schema.booking.userId,
      stripeCheckoutSessionId: schema.booking.stripeCheckoutSessionId,
    })
    .from(schema.booking)
    .innerJoin(schema.coupon, eq(schema.booking.couponId, schema.coupon.id))
    .where(
      and(
        eq(schema.coupon.code, normalizeCouponCode(couponCode)),
        eq(schema.booking.status, "pending_payment"),
        eq(
          sql`lower(${schema.booking.customerEmail})`,
          email.trim().toLowerCase(),
        ),
      ),
    );

  for (const hold of holds) {
    if (!isOwnHold(hold, owner)) continue;
    if (hold.stripeCheckoutSessionId) {
      try {
        if (
          (await closeCheckoutSession(hold.stripeCheckoutSessionId)) ===
          "paid_or_processing"
        ) {
          continue;
        }
      } catch {
        continue;
      }
    }
    await db
      .update(schema.booking)
      .set({ status: "expired", expiresAt: null })
      .where(
        and(
          eq(schema.booking.id, hold.id),
          eq(schema.booking.status, "pending_payment"),
        ),
      );
  }
}

/**
 * Closes every open balance link (payment request) for a booking in Stripe, then marks it
 * cancelled. Stops at the first link that has already been paid or is still settling and
 * returns `"paid_or_processing"` without cancelling it, so the webhook can record that
 * payment. Throws if Stripe can't be reached, so callers fail closed.
 */
export async function closeOpenPaymentRequests(
  bookingId: string,
): Promise<"closed" | "paid_or_processing"> {
  const openRequests = await db
    .select({
      id: schema.paymentRequest.id,
      stripeCheckoutSessionId: schema.paymentRequest.stripeCheckoutSessionId,
    })
    .from(schema.paymentRequest)
    .where(
      and(
        eq(schema.paymentRequest.bookingId, bookingId),
        eq(schema.paymentRequest.status, "open"),
      ),
    );

  for (const request of openRequests) {
    if (
      request.stripeCheckoutSessionId &&
      (await closeCheckoutSession(request.stripeCheckoutSessionId)) ===
        "paid_or_processing"
    ) {
      return "paid_or_processing";
    }
    await db
      .update(schema.paymentRequest)
      .set({ status: "cancelled" })
      .where(
        and(
          eq(schema.paymentRequest.id, request.id),
          eq(schema.paymentRequest.status, "open"),
        ),
      );
  }
  return "closed";
}

/**
 * Closes every unpaid checkout opened for an enquiry's quotation, in Stripe first, then marks
 * those bookings expired. Used when staff close, reopen or re-quote the enquiry, so the old
 * price can't be paid any more. Returns `"paid_or_processing"` (leaving that booking for the
 * webhook) if a customer has already paid. Throws if Stripe can't be reached.
 */
export async function closeOpenInquiryCheckouts(
  inquiryId: string,
): Promise<"closed" | "paid_or_processing"> {
  const holds = await db
    .select({
      id: schema.booking.id,
      stripeCheckoutSessionId: schema.booking.stripeCheckoutSessionId,
    })
    .from(schema.booking)
    .where(
      and(
        eq(schema.booking.inquiryId, inquiryId),
        eq(schema.booking.status, "pending_payment"),
      ),
    );

  for (const hold of holds) {
    if (
      hold.stripeCheckoutSessionId &&
      (await closeCheckoutSession(hold.stripeCheckoutSessionId)) ===
        "paid_or_processing"
    ) {
      return "paid_or_processing";
    }
    await db
      .update(schema.booking)
      .set({ status: "expired", expiresAt: null })
      .where(
        and(
          eq(schema.booking.id, hold.id),
          eq(schema.booking.status, "pending_payment"),
        ),
      );
  }
  return "closed";
}

/** Stripe substitutes `{CHECKOUT_SESSION_ID}` on redirect; it must stay unencoded. */
export function buildCheckoutSuccessUrl(reference: string): string {
  const base = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  return `${base}/booking/success?reference=${encodeURIComponent(reference)}&session_id={CHECKOUT_SESSION_ID}`;
}

export type CreateBookingResult =
  /** `bookingId` is for the server action's hold cookie; the action does not return it. */
  | { ok: true; reference: string; checkoutUrl: string; bookingId: string }
  | {
      ok: false;
      error: string;
      requiresEnquiry?: boolean;
      /** The coupon was refused; nothing was booked or charged. */
      couponRejected?: boolean;
    };

export async function createBookingAndCheckout(
  rawInput: CheckoutBookingInput,
  actorUserId: string | null = null,
  actorEmail: string | null = null,
  browserHoldIds: readonly string[] = [],
): Promise<CreateBookingResult> {
  const rawServiceType = (rawInput as { serviceType?: string } | null)
    ?.serviceType;
  if (rawServiceType === "rental") {
    return {
      ok: false,
      error:
        "Vehicle rentals are enquiry-only and cannot be paid directly at checkout. Please submit a vehicle rental enquiry and our team will follow up with availability and a quote.",
    };
  }
  if (
    rawServiceType === "flight_inquiry" ||
    rawServiceType === "airplane_ticket"
  ) {
    return {
      ok: false,
      error:
        "Airplane tickets are enquiry-only and cannot be paid directly at checkout. Please submit an airplane ticket enquiry and our team will follow up.",
    };
  }

  const parsed = checkoutBookingInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid booking details.",
    };
  }
  const input = parsed.data;

  // Reject honeypot bot submissions silently with generic error.
  if (input.website && input.website.length > 0) {
    return { ok: false, error: "Unable to process booking request." };
  }

  let quoted;
  try {
    quoted = await quoteBookingFromDb(
      input.serviceType === "airport_transfer"
        ? {
            serviceType: "airport_transfer",
            transferDirection: input.transferDirection,
            airportSlug: input.airportSlug,
            destinationSlug: input.destinationSlug,
            vehicleCategory: input.vehicleCategory,
            startDate: input.startDate,
            startTime: input.startTime,
            hotelStay: input.hotelStay,
          }
        : input.serviceType === "city_transfer"
          ? {
              serviceType: "city_transfer",
              routeSlug: input.routeSlug,
              vehicleCategory: input.vehicleCategory,
              startDate: input.startDate,
              startTime: input.startTime,
            }
          : {
              serviceType: "tour",
              tourSlug: input.tourSlug,
              startDate: input.startDate,
              startTime: input.startTime,
              selectedAddons: input.selectedAddons,
            },
    );
  } catch (err) {
    if (err instanceof NoFixedRateError) {
      return {
        ok: false,
        error: err.message,
        requiresEnquiry: true,
      };
    }
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Could not calculate booking price.",
    };
  }

  const now = new Date();

  if (quoted.startAt.getTime() < now.getTime() - 5 * 60 * 1000) {
    return {
      ok: false,
      error: "Pick-up date and time must be in the future (Nepal Time).",
    };
  }

  if (quoted.maxPassengers !== null && input.passengers > quoted.maxPassengers) {
    return {
      ok: false,
      error: `This option accommodates up to ${quoted.maxPassengers} passengers.`,
    };
  }

  let vehicleId = quoted.resolvedVehicleId;
  if (
    input.serviceType === "airport_transfer" ||
    input.serviceType === "city_transfer"
  ) {
    // No availability check: overlapping transfers are fine because extra vehicles are
    // sourced from partner rental services. This only fixes the class and its capacity.
    const party = {
      category: input.vehicleCategory,
      passengers: input.passengers,
      bags: input.luggageCount,
    };
    const vehicle = await pickVehicleForCategory(party);
    if (!vehicle) {
      const issue = await findTransferCapacityIssue(party);
      return {
        ok: false,
        error: issue?.message ?? "That vehicle class isn't available. Please try again.",
        requiresEnquiry: issue?.kind === "oversized",
      };
    }
    vehicleId = vehicle.id;
  }

  // Bookings made while signed in always belong to the account's verified email. Guests
  // may use any email: the booking then shows in that email's account (if any), which is
  // the intended outcome, and the guest link is only ever sent to that address.
  const customerEmail = (actorEmail ?? input.customerEmail)
    .trim()
    .toLowerCase();

  const holdOwner: HoldOwner = { userId: actorUserId, browserHoldIds };
  await releaseExcessHolds(customerEmail, holdOwner, now);
  const couponCode = input.couponCode || null;
  if (couponCode) {
    await releaseOwnCouponHolds(customerEmail, couponCode, holdOwner);
  }

  const bookingId = crypto.randomUUID();
  const reference = generateBookingReference();
  const rawToken = deriveGuestAccessToken(bookingId, reference);
  const accessTokenHash = hashAccessToken(rawToken);
  const expiresAt = new Date(
    now.getTime() + quoted.settings.holdMinutes * 60 * 1000,
  );

  const pickupLocation =
    input.serviceType === "airport_transfer"
      ? input.transferDirection === "departure"
        ? input.hotelAddress
        : `${quoted.resolvedAirportCode} Airport`
      : input.pickupLocation;

  const dropoffLocation =
    input.serviceType === "airport_transfer"
      ? input.transferDirection === "departure"
        ? `${quoted.resolvedAirportCode} Airport`
        : input.hotelAddress
      : input.serviceType === "city_transfer"
        ? input.dropoffLocation
        : input.pickupLocation;

  const bookingValues: typeof schema.booking.$inferInsert = {
    id: bookingId,
    reference,
    userId: actorUserId,
    serviceType: input.serviceType,
    vehicleId,
    tourId: quoted.resolvedTourId,
    pickupLocation,
    dropoffLocation,
    startAt: quoted.startAt,
    endAt: quoted.endAt,
    passengers: input.passengers,
    transmissionPreference: null,
    drivingArea: null,
    transferDirection:
      input.serviceType === "airport_transfer" ? input.transferDirection : null,
    airportCode: quoted.resolvedAirportCode,
    flightNumber:
      input.serviceType === "airport_transfer"
        ? input.flightNumber || null
        : null,
    trackFlight:
      input.serviceType === "airport_transfer" ? input.trackFlight : false,
    luggageCount:
      input.serviceType === "airport_transfer" ||
      input.serviceType === "city_transfer"
        ? input.luggageCount
        : null,
    customerName: input.customerName,
    customerEmail,
    customerPhone: input.customerPhone,
    notes: input.notes || null,
    status: "pending_payment",
    paymentMode: quoted.paymentMode,
    totalCents: quoted.snapshot.totalCents,
    depositCents: quoted.snapshot.depositCents,
    pricingSnapshot: quoted.snapshot,
    expiresAt,
    accessTokenHash,
  };

  let snapshot = quoted.snapshot;
  let amountDueNowCents = quoted.amountDueNowCents;
  if (couponCode) {
    // One transaction, so the coupon row stays locked until this booking counts as a use.
    const reserved = await db.transaction(async (tx) => {
      const coupon = await reserveCoupon(tx, {
        code: couponCode,
        email: customerEmail,
        target: input.serviceType === "tour" ? "tour" : "transfer",
        snapshot: quoted.snapshot,
        paymentMode: quoted.paymentMode,
        depositPercent: quoted.settings.depositPercent,
      });
      if (!coupon.ok) return coupon;
      await tx.insert(schema.booking).values({
        ...bookingValues,
        ...coupon.booking,
        totalCents: coupon.snapshot.totalCents,
        depositCents: coupon.snapshot.depositCents,
        pricingSnapshot: coupon.snapshot,
      });
      return coupon;
    });
    if (!reserved.ok) {
      return { ok: false, error: reserved.error, couponRejected: true };
    }
    snapshot = reserved.snapshot;
    amountDueNowCents = reserved.amountDueNowCents;
  } else {
    await db.insert(schema.booking).values(bookingValues);
  }

  const baseUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const paymentType = quoted.paymentMode === "deposit" ? "deposit" : "full";

  let createdSessionId: string | null = null;
  try {
    const session = await getStripeGateway().createCheckoutSession({
      bookingId,
      reference,
      paymentType,
      customerEmail,
      lineItemName: quoted.lineItemName,
      lineItemDescription: quoted.lineItemDescription,
      amountCents: amountDueNowCents,
      expiresAt,
      // The guest access token is NOT put in the Stripe success URL; the success page
      // authorises via the session id, which only the paying browser receives.
      successUrl: buildCheckoutSuccessUrl(reference),
      cancelUrl: `${baseUrl}/booking/cancelled?reference=${encodeURIComponent(reference)}`,
      idempotencyKey: checkoutSessionIdempotencyKey({ bookingId }),
    });
    createdSessionId = session.sessionId;

    const updated = await db
      .update(schema.booking)
      .set({ stripeCheckoutSessionId: session.sessionId })
      .where(
        and(
          eq(schema.booking.id, bookingId),
          eq(schema.booking.status, "pending_payment"),
        ),
      )
      .returning({ id: schema.booking.id });

    if (updated.length === 0) {
      await getStripeGateway()
        .expireCheckoutSession(session.sessionId)
        .catch(() => undefined);
      return {
        ok: false,
        error:
          "This booking hold was closed before checkout could open. Please try again.",
      };
    }

    await createAdminNotification({
      type: "booking_created",
      title: `New booking started: ${reference}`,
      body: `${input.customerName} · ${quoted.lineItemName} (${formatAud(snapshot.totalCents)})`,
      href: `/admin/bookings?q=${encodeURIComponent(reference)}`,
    });

    return { ok: true, reference, checkoutUrl: session.url, bookingId };
  } catch {
    if (createdSessionId) {
      await getStripeGateway()
        .expireCheckoutSession(createdSessionId)
        .catch(() => undefined);
    }
    // Expire the unpaid booking immediately if Stripe Checkout session creation failed.
    await db
      .update(schema.booking)
      .set({ status: "expired", expiresAt: null })
      .where(
        and(
          eq(schema.booking.id, bookingId),
          eq(schema.booking.status, "pending_payment"),
        ),
      );

    return {
      ok: false,
      error:
        "Payment checkout is temporarily unavailable. Please try again shortly.",
    };
  }
}

export async function createCustomQuoteInquiry(
  rawInput: CustomTripQuoteInput,
): Promise<{ ok: true; inquiryId: string } | { ok: false; error: string }> {
  const parsed = customTripQuoteInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid inquiry details.",
    };
  }
  const input = parsed.data;
  if (input.website && input.website.length > 0) {
    return { ok: false, error: "Unable to submit request." };
  }

  const destinations = input.destinations?.length
    ? input.destinations
    : undefined;
  const destinationsLabel = destinations ? destinations.join(" → ") : "";
  const resolvedPlaces = [destinationsLabel, input.placesToVisit?.trim()]
    .filter(Boolean)
    .join(" · ");

  const message = [
    input.tourSlug ? `Requested tour: ${input.tourSlug}` : null,
    `Start: ${input.startLocation}${input.dropoffLocation ? ` → End: ${input.dropoffLocation}` : ""}`,
    destinations
      ? `Destinations (${destinations.length}): ${destinationsLabel}`
      : null,
    `Start date: ${input.startDate} (${input.days} day(s), ${input.passengers} passenger(s))`,
    input.placesToVisit?.trim()
      ? `Itinerary ideas: ${input.placesToVisit.trim()}`
      : null,
    input.notes ? `Notes: ${input.notes}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  const [created] = await db
    .insert(schema.inquiry)
    .values({
      type: "custom_trip",
      name: input.customerName,
      email: input.customerEmail.toLowerCase(),
      phone: input.customerPhone,
      message,
      metadata: {
        kind: "custom_trip",
        startLocation: input.startLocation,
        ...(input.dropoffLocation
          ? { dropoffLocation: input.dropoffLocation }
          : {}),
        ...(destinations ? { destinations } : {}),
        startDate: input.startDate,
        placesToVisit: resolvedPlaces,
        days: input.days,
        passengers: input.passengers,
        ...(input.tourSlug ? { tourSlug: input.tourSlug } : {}),
        ...(input.notes ? { notes: input.notes } : {}),
      },
    })
    .returning({ id: schema.inquiry.id });

  await Promise.all([
    sendCustomQuoteNotifications({
      customerName: input.customerName,
      customerEmail: input.customerEmail.toLowerCase(),
      customerPhone: input.customerPhone,
      startLocation: input.startLocation,
      dropoffLocation: input.dropoffLocation,
      startDate: input.startDate,
      placesToVisit: resolvedPlaces,
      days: input.days,
      passengers: input.passengers,
    }),
    createAdminNotification({
      type: "inquiry_created",
      title: `New Custom Trip Enquiry — ${input.customerName}`,
      body: `${input.startLocation}${destinationsLabel ? ` → ${destinationsLabel}` : ""} (${input.days}d, ${input.passengers} pax)`,
      href: "/admin/inquiries?type=custom_trip",
    }),
  ]);

  return { ok: true, inquiryId: created.id };
}

/** Guest links (emailed `?token=`) stop granting access this long after the trip ends. */
export const GUEST_TOKEN_VALID_AFTER_END_MS = 90 * 24 * 60 * 60 * 1000;
/** The Stripe success redirect (`?session_id=`) only grants access for a short while. */
const CHECKOUT_SESSION_ACCESS_MS = 24 * 60 * 60 * 1000;

/** Guest token access is time-boxed instead of permanent. */
export function isGuestTokenUsable(
  booking: { endAt: Date },
  now: Date = new Date(),
): boolean {
  return (
    now.getTime() <= booking.endAt.getTime() + GUEST_TOKEN_VALID_AFTER_END_MS
  );
}

/**
 * Customers (signed-in owners and guest-link holders) may only cancel online while a
 * booking is pending payment or confirmed AND before its scheduled pick-up time.
 */
export function checkCustomerCancellationEligibility(
  booking: { status: string; startAt: Date },
  now: Date = new Date(),
): { ok: true } | { ok: false; error: string } {
  if (booking.status !== "confirmed" && booking.status !== "pending_payment") {
    return { ok: false, error: "This booking can no longer be cancelled." };
  }
  if (booking.startAt.getTime() <= now.getTime()) {
    return {
      ok: false,
      error:
        "Pick-up time has already passed, so this booking can no longer be cancelled online. Please contact dispatch if you need help.",
    };
  }
  return { ok: true };
}

/**
 * Checks whether a Stripe `{CHECKOUT_SESSION_ID}` from `/booking/success` grants temporary
 * read access, keying the 24-hour window off the booking (for initial checkout) or the
 * matching payment request (for balance links sent days after the original booking).
 */
export function hasCheckoutSessionAccess(
  checkoutSessionId: string | undefined,
  booking: {
    stripeCheckoutSessionId: string | null;
    createdAt: Date;
    paymentRequests: readonly {
      stripeCheckoutSessionId: string | null;
      createdAt: Date;
    }[];
  },
  now: Date = new Date(),
): boolean {
  if (!checkoutSessionId || !checkoutSessionId.startsWith("cs_")) {
    return false;
  }
  const nowMs = now.getTime();
  if (
    booking.stripeCheckoutSessionId === checkoutSessionId &&
    nowMs - booking.createdAt.getTime() <= CHECKOUT_SESSION_ACCESS_MS
  ) {
    return true;
  }
  return booking.paymentRequests.some(
    (pr) =>
      pr.stripeCheckoutSessionId === checkoutSessionId &&
      nowMs - pr.createdAt.getTime() <= CHECKOUT_SESSION_ACCESS_MS,
  );
}

export type BookingViewerAccess =
  "owner" | "email" | "token" | "checkout_session";

export async function getBookingForViewer(params: {
  reference: string;
  token?: string;
  /** Stripe `{CHECKOUT_SESSION_ID}` from the success redirect; grants short-lived read access. */
  checkoutSessionId?: string;
  userId?: string;
  userEmail?: string;
}) {
  const refParsed = bookingReferenceSchema.safeParse(params.reference);
  if (!refParsed.success) return null;

  const row = await db.query.booking.findFirst({
    where: eq(schema.booking.reference, refParsed.data),
    with: {
      vehicle: true,
      tour: true,
      payments: true,
      paymentRequests: {
        columns: { stripeCheckoutSessionId: true, createdAt: true },
      },
    },
  });

  if (!row) return null;

  const now = new Date();
  const ownerMatch = Boolean(
    params.userId && row.userId && row.userId === params.userId,
  );
  const emailMatch = Boolean(
    params.userEmail &&
    row.customerEmail.toLowerCase() === params.userEmail.trim().toLowerCase(),
  );
  const tokenMatch = Boolean(
    params.token &&
    isGuestTokenUsable(row, now) &&
    verifyAccessTokenHash(params.token, row.accessTokenHash),
  );
  const sessionMatch = hasCheckoutSessionAccess(
    params.checkoutSessionId,
    row,
    now,
  );

  if (!ownerMatch && !emailMatch && !tokenMatch && !sessionMatch) {
    return null;
  }

  const grantedBy: BookingViewerAccess = ownerMatch
    ? "owner"
    : emailMatch
      ? "email"
      : tokenMatch
        ? "token"
        : "checkout_session";

  // Session ids are an internal authorisation detail; don't hand them to the page.
  const { paymentRequests, ...booking } = row;
  void paymentRequests;
  return {
    ...booking,
    grantedBy,
    canCancel: checkCustomerCancellationEligibility(booking, now).ok,
  };
}

/**
 * Marks pending_payment bookings whose checkout window has passed as `expired`.
 * Invoked by the secret-protected cron endpoint `/api/cron/expire-holds`.
 */
export async function expireStaleHolds(
  now: Date = new Date(),
): Promise<{ expiredCount: number }> {
  const expired = await db
    .update(schema.booking)
    .set({ status: "expired" })
    .where(
      and(
        eq(schema.booking.status, "pending_payment"),
        lte(schema.booking.expiresAt, now),
      ),
    )
    .returning({ id: schema.booking.id });

  // Also expire any open admin payment requests past their expiry.
  await db
    .update(schema.paymentRequest)
    .set({ status: "expired" })
    .where(
      and(
        eq(schema.paymentRequest.status, "open"),
        lte(schema.paymentRequest.expiresAt, now),
      ),
    );

  return { expiredCount: expired.length };
}

export const bookingSqlHelpers = { sql };
