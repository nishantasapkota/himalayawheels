import "server-only";
import crypto from "node:crypto";
import { and, eq, lte, sql } from "drizzle-orm";
import { env } from "@/config/env";
import { formatAud } from "@/lib/formatters";
import { db, schema } from "@/server/db";
import { getStripeGateway } from "@/server/integrations/stripe";
import { pickVehicleForCategory } from "@/server/services/availability.service";
import {
  sendCustomQuoteNotifications,
} from "@/server/services/email.service";
import { createAdminNotification } from "@/server/services/notification.service";
import { NoFixedRateError, quoteBookingFromDb } from "@/server/services/pricing.service";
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
export function deriveGuestAccessToken(bookingId: string, reference: string): string {
  return crypto
    .createHmac("sha256", env.BETTER_AUTH_SECRET)
    .update(`guest-booking:${bookingId}:${reference}`)
    .digest("hex");
}

export function hashAccessToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function verifyAccessTokenHash(rawToken: string, storedHash: string | null): boolean {
  if (!storedHash) return false;
  const candidate = Buffer.from(hashAccessToken(rawToken), "hex");
  const expected = Buffer.from(storedHash, "hex");
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

export function buildSecureBookingUrl(reference: string, rawToken: string): string {
  const base = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  return `${base}/booking/${encodeURIComponent(reference)}?token=${encodeURIComponent(rawToken)}`;
}

/** Stripe substitutes `{CHECKOUT_SESSION_ID}` on redirect; it must stay unencoded. */
export function buildCheckoutSuccessUrl(reference: string): string {
  const base = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  return `${base}/booking/success?reference=${encodeURIComponent(reference)}&session_id={CHECKOUT_SESSION_ID}`;
}

export type CreateBookingResult =
  | { ok: true; reference: string; checkoutUrl: string }
  | { ok: false; error: string; requiresEnquiry?: boolean };

export async function createBookingAndCheckout(
  rawInput: CheckoutBookingInput,
  actorUserId: string | null = null,
  actorEmail: string | null = null,
): Promise<CreateBookingResult> {
  const rawServiceType = (rawInput as { serviceType?: string } | null)?.serviceType;
  if (rawServiceType === "rental") {
    return {
      ok: false,
      error:
        "Vehicle rentals are enquiry-only and cannot be paid directly at checkout. Please submit a vehicle rental enquiry and our team will follow up with availability and a quote.",
    };
  }
  if (rawServiceType === "flight_inquiry" || rawServiceType === "airplane_ticket") {
    return {
      ok: false,
      error:
        "Airplane tickets are enquiry-only and cannot be paid directly at checkout. Please submit an airplane ticket enquiry and our team will follow up.",
    };
  }

  const parsed = checkoutBookingInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid booking details." };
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
      error: err instanceof Error ? err.message : "Could not calculate booking price.",
    };
  }

  const now = new Date();

  if (quoted.startAt.getTime() < now.getTime() - 5 * 60 * 1000) {
    return { ok: false, error: "Pick-up date and time must be in the future (Nepal Time)." };
  }

  if (input.passengers > quoted.maxPassengers) {
    return {
      ok: false,
      error: `This option accommodates up to ${quoted.maxPassengers} passengers.`,
    };
  }

  let vehicleId = quoted.resolvedVehicleId;
  if (input.serviceType === "airport_transfer" || input.serviceType === "city_transfer") {
    // No availability check: overlapping transfers are fine because extra vehicles are
    // sourced from partner rental services. This only fixes the class and seat capacity.
    const vehicle = await pickVehicleForCategory({
      category: input.vehicleCategory,
      passengers: input.passengers,
    });
    if (!vehicle) {
      return {
        ok: false,
        error: `That vehicle class cannot seat ${input.passengers} passengers. Please choose a larger vehicle class.`,
      };
    }
    vehicleId = vehicle.id;
  }

  // Bookings made while signed in always belong to the account's verified email, so a
  // booking cannot be planted in (and cancelled from) someone else's account.
  const customerEmail = (actorEmail ?? input.customerEmail).trim().toLowerCase();

  const bookingId = crypto.randomUUID();
  const reference = generateBookingReference();
  const rawToken = deriveGuestAccessToken(bookingId, reference);
  const accessTokenHash = hashAccessToken(rawToken);
  const expiresAt = new Date(now.getTime() + quoted.settings.holdMinutes * 60 * 1000);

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

  await db.insert(schema.booking).values({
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
      input.serviceType === "airport_transfer" ? input.flightNumber || null : null,
    trackFlight: input.serviceType === "airport_transfer" ? input.trackFlight : false,
    luggageCount:
      input.serviceType === "airport_transfer" || input.serviceType === "city_transfer"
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
  });

  const baseUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const paymentType = quoted.paymentMode === "deposit" ? "deposit" : "full";

  try {
    const session = await getStripeGateway().createCheckoutSession({
      bookingId,
      reference,
      paymentType,
      customerEmail,
      lineItemName: quoted.lineItemName,
      lineItemDescription: quoted.lineItemDescription,
      amountCents: quoted.amountDueNowCents,
      expiresAt,
      // The guest access token is NOT put in the Stripe success URL; the success page
      // authorises via the session id, which only the paying browser receives.
      successUrl: buildCheckoutSuccessUrl(reference),
      cancelUrl: `${baseUrl}/booking/cancelled?reference=${encodeURIComponent(reference)}`,
    });

    await db
      .update(schema.booking)
      .set({ stripeCheckoutSessionId: session.sessionId })
      .where(eq(schema.booking.id, bookingId));

    await createAdminNotification({
      type: "booking_created",
      title: `New booking started: ${reference}`,
      body: `${input.customerName} · ${quoted.lineItemName} (${formatAud(quoted.snapshot.totalCents)})`,
      href: `/admin/bookings?q=${encodeURIComponent(reference)}`,
    });

    return { ok: true, reference, checkoutUrl: session.url };
  } catch {
    // Expire the unpaid booking immediately if Stripe Checkout session creation failed.
    await db
      .update(schema.booking)
      .set({ status: "expired", expiresAt: null })
      .where(and(eq(schema.booking.id, bookingId), eq(schema.booking.status, "pending_payment")));

    return {
      ok: false,
      error: "Payment checkout is temporarily unavailable. Please try again shortly.",
    };
  }
}

export async function createCustomQuoteInquiry(
  rawInput: CustomTripQuoteInput,
): Promise<{ ok: true; inquiryId: string } | { ok: false; error: string }> {
  const parsed = customTripQuoteInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid inquiry details." };
  }
  const input = parsed.data;
  if (input.website && input.website.length > 0) {
    return { ok: false, error: "Unable to submit request." };
  }

  const destinations = input.destinations?.length ? input.destinations : undefined;
  const destinationsLabel = destinations ? destinations.join(" → ") : "";
  const resolvedPlaces = [destinationsLabel, input.placesToVisit?.trim()]
    .filter(Boolean)
    .join(" · ");

  const message = [
    input.tourSlug ? `Requested tour: ${input.tourSlug}` : null,
    `Start: ${input.startLocation}${input.dropoffLocation ? ` → End: ${input.dropoffLocation}` : ""}`,
    destinations ? `Destinations (${destinations.length}): ${destinationsLabel}` : null,
    `Start date: ${input.startDate} (${input.days} day(s), ${input.passengers} passenger(s))`,
    input.placesToVisit?.trim() ? `Itinerary ideas: ${input.placesToVisit.trim()}` : null,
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
        ...(input.dropoffLocation ? { dropoffLocation: input.dropoffLocation } : {}),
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
  return now.getTime() <= booking.endAt.getTime() + GUEST_TOKEN_VALID_AFTER_END_MS;
}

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
      paymentRequests: { columns: { stripeCheckoutSessionId: true } },
    },
  });

  if (!row) return null;

  const now = new Date();
  const ownerMatch = Boolean(params.userId && row.userId && row.userId === params.userId);
  const emailMatch = Boolean(
    params.userEmail &&
      row.customerEmail.toLowerCase() === params.userEmail.trim().toLowerCase(),
  );
  const tokenMatch = Boolean(
    params.token &&
      isGuestTokenUsable(row, now) &&
      verifyAccessTokenHash(params.token, row.accessTokenHash),
  );
  const sessionId = params.checkoutSessionId;
  const sessionMatch = Boolean(
    sessionId &&
      sessionId.startsWith("cs_") &&
      now.getTime() - row.createdAt.getTime() <= CHECKOUT_SESSION_ACCESS_MS &&
      (row.stripeCheckoutSessionId === sessionId ||
        row.paymentRequests.some((pr) => pr.stripeCheckoutSessionId === sessionId)),
  );

  if (!ownerMatch && !emailMatch && !tokenMatch && !sessionMatch) {
    return null;
  }

  // Session ids are an internal authorisation detail; don't hand them to the page.
  const { paymentRequests, ...booking } = row;
  void paymentRequests;
  return booking;
}

/**
 * Marks pending_payment bookings whose checkout window has passed as `expired`.
 * Invoked by the secret-protected cron endpoint `/api/cron/expire-holds`.
 */
export async function expireStaleHolds(now: Date = new Date()): Promise<{ expiredCount: number }> {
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
