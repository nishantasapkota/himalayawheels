import "server-only";
import crypto from "node:crypto";
import { and, desc, eq, gt, inArray, isNotNull, or, sql } from "drizzle-orm";
import { cache } from "react";
import { env } from "@/config/env";
import { formatAud, formatNepalDateTime } from "@/lib/formatters";
import { parseNepalDateTime } from "@/lib/nepal-time";
import { db, schema } from "@/server/db";
import type { InquiryQuotation, PricingSnapshot } from "@/server/db/schema";
import { getEmailProvider } from "@/server/integrations/email";
import { escapeHtml } from "@/server/integrations/email/escape";
import { getStripeGateway } from "@/server/integrations/stripe";
import { checkoutSessionIdempotencyKey } from "@/server/integrations/stripe/idempotency";
import { recordAuditLog } from "@/server/services/audit.service";
import { emailHasAccount } from "@/server/services/account-lookup.service";
import {
  buildCheckoutSuccessUrl,
  buildGuestBookingPath,
  buildGuestQuoteUrl,
  buildSecureBookingUrl,
  checkCustomerCancellationEligibility,
  deriveGuestAccessToken,
  generateBookingReference,
  hashAccessToken,
  isGuestTokenUsable,
  closeCheckoutSession,
  closeOpenPaymentRequests,
  releaseExcessHolds,
  releaseOwnCouponHolds,
  verifyAccessTokenHash,
  verifyGuestQuoteToken,
} from "@/server/services/booking.service";
import {
  previewCoupon,
  reserveCoupon,
  type AppliedCoupon,
} from "@/server/services/coupon.service";
import { sendBookingLinkEmail } from "@/server/services/email.service";
import { getSiteSettings } from "@/server/services/cms.service";
import { createAdminNotification } from "@/server/services/notification.service";
import {
  isQuoteBookingSuperseded,
  reconcilePendingBookingWithStripe,
} from "@/server/services/payment.service";
import { buildQuotationPricingLines } from "@/server/validators/admin";
import { bookingReferenceSchema } from "@/server/validators/booking";

/**
 * Pure check for whether a cancellation timestamp qualifies for the free
 * cancellation window (default 24 hours before pickup in Nepal Time).
 */
export function isWithinFreeCancellationWindow(
  startAt: Date,
  freeCancellationHours: number,
  now: Date = new Date(),
): boolean {
  const cutoffMs = startAt.getTime() - freeCancellationHours * 60 * 60 * 1000;
  return now.getTime() <= cutoffMs;
}

// The customer read helpers below are memoized per request with React `cache()` so the
// account layout and the page it wraps never repeat the same query in one render.
export const getCustomerProfile = cache(async (userId: string) => {
  const [profile] = await db
    .select({
      id: schema.user.id,
      name: schema.user.name,
      email: schema.user.email,
      emailVerified: schema.user.emailVerified,
      role: schema.user.role,
      createdAt: schema.user.createdAt,
    })
    .from(schema.user)
    .where(eq(schema.user.id, userId))
    .limit(1);

  return profile ?? null;
});

export async function updateCustomerProfileName(userId: string, name: string) {
  const cleanName = name.trim();
  const [updated] = await db
    .update(schema.user)
    .set({ name: cleanName })
    .where(eq(schema.user.id, userId))
    .returning({ id: schema.user.id, name: schema.user.name });

  if (!updated) return null;

  await recordAuditLog({
    actorUserId: userId,
    action: "user.profile_update",
    entity: "user",
    entityId: userId,
    metadata: { name: cleanName },
  });

  return updated;
}

export const listCustomerBookings = cache(
  async (userId: string, userEmail: string) => {
    const emailLower = userEmail.trim().toLowerCase();
    return db.query.booking.findMany({
      where: or(
        eq(schema.booking.userId, userId),
        eq(sql`lower(${schema.booking.customerEmail})`, emailLower),
      ),
      orderBy: [desc(schema.booking.createdAt)],
      // Worked out by the database so pages don't read the clock while rendering.
      extras: {
        isUpcoming: sql<boolean>`${schema.booking.startAt} >= now()`.as(
          "is_upcoming",
        ),
      },
      with: {
        vehicle: {
          columns: { name: true, slug: true, category: true, images: true },
        },
        tour: {
          columns: {
            title: true,
            slug: true,
            durationDays: true,
            images: true,
          },
        },
      },
    });
  },
);

export const listCustomerInquiries = cache(async (userEmail: string) => {
  const emailLower = userEmail.trim().toLowerCase();
  return db
    .select()
    .from(schema.inquiry)
    .where(eq(sql`lower(${schema.inquiry.email})`, emailLower))
    .orderBy(desc(schema.inquiry.createdAt));
});

/**
 * Booking and inquiry counts for the account sidebar badges, in one round trip.
 * Uses the same ownership rules as `listCustomerBookings` / `listCustomerInquiries`
 * without loading any rows.
 */
export const countCustomerBookingsAndInquiries = cache(
  async (
    userId: string,
    userEmail: string,
  ): Promise<{ bookings: number; inquiries: number }> => {
    const emailLower = userEmail.trim().toLowerCase();
    const [row] = await db
      .select({
        bookings: sql<number>`(
          select count(*)::int from ${schema.booking}
          where ${schema.booking.userId} = ${userId}
             or lower(${schema.booking.customerEmail}) = ${emailLower}
        )`,
        inquiries: sql<number>`(
          select count(*)::int from ${schema.inquiry}
          where lower(${schema.inquiry.email}) = ${emailLower}
        )`,
      })
      .from(sql`(select 1) as _one`);

    return {
      bookings: Number(row?.bookings ?? 0),
      inquiries: Number(row?.inquiries ?? 0),
    };
  },
);

export async function cancelBookingByCustomer(params: {
  reference: string;
  actorUserId?: string;
  actorEmail?: string;
  guestToken?: string;
  reason?: string;
}): Promise<
  { ok: true; freeCancellationEligible: boolean } | { ok: false; error: string }
> {
  const refParsed = bookingReferenceSchema.safeParse(params.reference);
  if (!refParsed.success) {
    return { ok: false, error: "Invalid booking reference." };
  }

  const [existing] = await db
    .select()
    .from(schema.booking)
    .where(eq(schema.booking.reference, refParsed.data))
    .limit(1);

  if (!existing) {
    return { ok: false, error: "Booking not found." };
  }

  const now = new Date();
  const ownerByUser = Boolean(
    params.actorUserId && existing.userId === params.actorUserId,
  );
  const ownerByEmail = Boolean(
    params.actorEmail &&
    existing.customerEmail.toLowerCase() ===
      params.actorEmail.trim().toLowerCase(),
  );
  const ownerByToken = Boolean(
    params.guestToken &&
    isGuestTokenUsable(existing, now) &&
    verifyAccessTokenHash(params.guestToken, existing.accessTokenHash),
  );

  if (!ownerByUser && !ownerByEmail && !ownerByToken) {
    return {
      ok: false,
      error: "You are not authorized to cancel this booking.",
    };
  }

  const eligibility = checkCustomerCancellationEligibility(existing, now);
  if (!eligibility.ok) {
    return eligibility;
  }

  // An unpaid booking's checkout must stop taking payments before it is cancelled, or the
  // customer could still pay for a cancelled booking from another tab.
  if (
    existing.status === "pending_payment" &&
    existing.stripeCheckoutSessionId
  ) {
    let state;
    try {
      state = await closeCheckoutSession(existing.stripeCheckoutSessionId);
    } catch {
      return {
        ok: false,
        error:
          "We couldn't cancel this booking right now. Please try again in a minute.",
      };
    }
    if (state === "paid_or_processing") {
      return {
        ok: false,
        error:
          "Your payment for this booking is already being processed, so it can't be cancelled online yet. Refresh in a few minutes, or contact us.",
      };
    }
  }
  // A balance link we sent for this booking must not take a payment after it is cancelled.
  let balanceLinks;
  try {
    balanceLinks = await closeOpenPaymentRequests(existing.id);
  } catch {
    return {
      ok: false,
      error:
        "We couldn't cancel this booking right now. Please try again in a minute.",
    };
  }
  if (balanceLinks === "paid_or_processing") {
    return {
      ok: false,
      error:
        "Your balance payment for this booking is already being processed, so it can't be cancelled online yet. Refresh in a few minutes, or contact us.",
    };
  }

  const cancelledAt = new Date();
  const settings = await getSiteSettings();
  const freeEligible = isWithinFreeCancellationWindow(
    existing.startAt,
    settings.freeCancellationHours,
    cancelledAt,
  );

  await db
    .update(schema.booking)
    .set({
      status: "cancelled",
      cancelledAt,
      cancelledBy: "customer",
      cancellationReason: params.reason?.trim() || "Cancelled by customer",
      expiresAt: null,
    })
    .where(eq(schema.booking.id, existing.id));

  await recordAuditLog({
    actorUserId: params.actorUserId ?? null,
    action: "booking.customer_cancel",
    entity: "booking",
    entityId: existing.id,
    metadata: {
      reference: existing.reference,
      freeCancellationEligible: freeEligible,
      amountPaidCents: existing.amountPaidCents,
    },
  });

  const provider = getEmailProvider();
  const adminMessage = [
    `Customer cancelled booking ${existing.reference}.`,
    `Pickup: ${formatNepalDateTime(existing.startAt)}`,
    `Amount paid: ${formatAud(existing.amountPaidCents)}`,
    `Free cancellation window (${settings.freeCancellationHours}h): ${freeEligible ? "ELIGIBLE FOR FULL REFUND" : "OUTSIDE FREE WINDOW"}`,
    `Reason: ${params.reason?.trim() || "Not provided"}`,
    `Action required: review and process Stripe refund in /admin/bookings if applicable.`,
  ].join("\n");

  await Promise.all([
    provider.send({
      to: env.ADMIN_NOTIFICATION_EMAIL,
      subject: `[Admin] Cancellation ${existing.reference} (${freeEligible ? "Free Window" : "Late"})`,
      text: adminMessage,
      html: `<pre>${escapeHtml(adminMessage)}</pre>`,
    }),
    provider.send({
      to: existing.customerEmail,
      subject: `Booking Cancelled: ${existing.reference} — Himalaya Wheels`,
      text: `Hi ${existing.customerName},\n\nYour booking ${existing.reference} has been cancelled.${
        existing.amountPaidCents > 0
          ? freeEligible
            ? `\n\nYour cancellation was submitted within our ${settings.freeCancellationHours}-hour free cancellation window. Our team will process your AUD refund shortly.`
            : "\n\nOur team will review your cancellation against our refund policy and follow up by email."
          : ""
      }\n`,
      html: `<p>Hi ${escapeHtml(existing.customerName)},</p><p>Your booking <strong>${escapeHtml(existing.reference)}</strong> has been cancelled.</p>`,
    }),
    createAdminNotification({
      type: "booking_cancelled",
      title: `Booking Cancelled: ${existing.reference}`,
      body: `${existing.customerName} cancelled (${formatAud(existing.amountPaidCents)} paid)`,
      href: `/admin/bookings?q=${encodeURIComponent(existing.reference)}`,
    }),
  ]);

  return { ok: true, freeCancellationEligible: freeEligible };
}

/** A quotation can be paid online for this many days after staff send it. */
export const QUOTATION_VALID_DAYS = 30;

export function quotationExpiresAt(quotedAtIso: string): Date | null {
  const quotedAtMs = Date.parse(quotedAtIso);
  if (!Number.isFinite(quotedAtMs)) return null;
  return new Date(quotedAtMs + QUOTATION_VALID_DAYS * 86_400_000);
}

function isPgUniqueViolation(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const record = err as { code?: unknown; cause?: { code?: unknown } };
  return record.code === "23505" || record.cause?.code === "23505";
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getCustomerInquiryDetail(params: {
  inquiryId: string;
  userEmail: string;
  allowAnyEmail?: boolean;
}) {
  if (!UUID_REGEX.test(params.inquiryId)) {
    return { status: "not_found" as const };
  }

  const [inq] = await db
    .select()
    .from(schema.inquiry)
    .where(eq(schema.inquiry.id, params.inquiryId))
    .limit(1);

  if (!inq) {
    return { status: "not_found" as const };
  }

  const emailLower = params.userEmail.trim().toLowerCase();
  const isOwner = inq.email.trim().toLowerCase() === emailLower;
  if (!isOwner && !params.allowAnyEmail) {
    return { status: "wrong_account" as const };
  }

  let [linkedBooking] = await db
    .select({
      id: schema.booking.id,
      reference: schema.booking.reference,
      status: schema.booking.status,
      totalCents: schema.booking.totalCents,
      amountPaidCents: schema.booking.amountPaidCents,
    })
    .from(schema.booking)
    .where(
      and(
        eq(schema.booking.inquiryId, inq.id),
        inArray(schema.booking.status, ["confirmed", "completed"]),
      ),
    )
    .orderBy(desc(schema.booking.createdAt))
    .limit(1);

  let currentInquiry = inq;

  // If no confirmed booking yet, check if a recent pending_payment checkout for this inquiry
  // was already paid on Stripe (e.g. webhook in flight or local dev without Stripe CLI).
  if (!linkedBooking) {
    const [pendingBooking] = await db
      .select({ id: schema.booking.id })
      .from(schema.booking)
      .where(
        and(
          eq(schema.booking.inquiryId, inq.id),
          eq(schema.booking.status, "pending_payment"),
        ),
      )
      .orderBy(desc(schema.booking.createdAt))
      .limit(1);

    if (pendingBooking) {
      const confirmedNow = await reconcilePendingBookingWithStripe(
        pendingBooking.id,
      );
      if (confirmedNow) {
        const [[reloadedInq], [reloadedBooking]] = await Promise.all([
          db
            .select()
            .from(schema.inquiry)
            .where(eq(schema.inquiry.id, inq.id))
            .limit(1),
          db
            .select({
              id: schema.booking.id,
              reference: schema.booking.reference,
              status: schema.booking.status,
              totalCents: schema.booking.totalCents,
              amountPaidCents: schema.booking.amountPaidCents,
            })
            .from(schema.booking)
            .where(eq(schema.booking.id, pendingBooking.id))
            .limit(1),
        ]);
        if (reloadedInq) currentInquiry = reloadedInq;
        if (reloadedBooking) linkedBooking = reloadedBooking;
      }
    }
  }

  return {
    status: "ok" as const,
    inquiry: currentInquiry,
    confirmedBooking: linkedBooking ?? null,
  };
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function isLiveQuotationCurrent(
  tx: Tx,
  inquiryId: string,
  quoteSnapshot: { totalCents: number; pricingSnapshot: { quotedAt?: string } },
): Promise<boolean> {
  const [fresh] = await tx
    .select({
      status: schema.inquiry.status,
      quotation: schema.inquiry.quotation,
    })
    .from(schema.inquiry)
    .where(eq(schema.inquiry.id, inquiryId))
    .limit(1)
    .for("update");

  return !isQuoteBookingSuperseded(quoteSnapshot, fresh);
}

function buildQuotationSnapshot(quote: InquiryQuotation): PricingSnapshot {
  return {
    version: 1,
    currency: "AUD",
    lines: buildQuotationPricingLines(quote),
    adjustments: [],
    totalCents: quote.amountCents,
    depositCents: 0,
    computedAt: new Date().toISOString(),
    quotedAt: quote.quotedAt,
  };
}

/** Quotations are always paid in full, so there is no deposit to work out. */
const QUOTATION_PAYMENT_TERMS = { paymentMode: "full", depositPercent: 0 } as const;

/**
 * Checks a coupon against a quotation for display. The caller proves access with either the
 * emailed guest link token or the signed-in email.
 */
export async function previewQuotationCoupon(params: {
  inquiryId: string;
  couponCode: string;
  guestToken?: string;
  userId: string | null;
  userEmail: string | null;
  browserHoldIds: readonly string[];
}): Promise<
  | { ok: true; coupon: AppliedCoupon; totalCents: number }
  | { ok: false; error: string }
> {
  const unavailable = {
    ok: false as const,
    error: "This quotation is not available. Please refresh the page.",
  };
  if (!UUID_REGEX.test(params.inquiryId)) return unavailable;
  const [inq] = await db
    .select({
      email: schema.inquiry.email,
      status: schema.inquiry.status,
      quotation: schema.inquiry.quotation,
    })
    .from(schema.inquiry)
    .where(eq(schema.inquiry.id, params.inquiryId))
    .limit(1);
  const email = inq?.email.trim().toLowerCase();
  const hasAccess = params.guestToken
    ? verifyGuestQuoteToken(params.inquiryId, params.guestToken)
    : Boolean(email && params.userEmail?.trim().toLowerCase() === email);
  if (!inq || !email || !hasAccess || inq.status !== "quoted" || !inq.quotation) {
    return unavailable;
  }

  // Checkout closes every earlier unpaid checkout for this quotation, whoever started it.
  const earlier = await db
    .select({ id: schema.booking.id })
    .from(schema.booking)
    .where(
      and(
        eq(schema.booking.inquiryId, params.inquiryId),
        eq(schema.booking.status, "pending_payment"),
      ),
    );

  const result = await previewCoupon({
    code: params.couponCode,
    target: "quotation",
    snapshot: buildQuotationSnapshot(inq.quotation),
    ...QUOTATION_PAYMENT_TERMS,
    email,
    userId: params.userId,
    browserHoldIds: [...params.browserHoldIds, ...earlier.map((b) => b.id)],
  });
  return result.ok
    ? { ok: true, coupon: result.coupon, totalCents: result.snapshot.totalCents }
    : result;
}

export async function createCheckoutFromInquiryQuotation(params: {
  inquiryId: string;
  /** Null when a guest pays through the emailed quotation link. */
  userId: string | null;
  /** The signed-in account's email, or the inquiry email for a verified guest link. */
  userEmail: string;
  /** Required when the inquiry has no phone number on file. */
  customerPhone?: string;
  /** Where Stripe sends the customer if they leave checkout. */
  cancelUrl?: string;
  /** Holds this browser started (hold cookie); only these, or the account's, may be released. */
  browserHoldIds?: readonly string[];
  couponCode?: string;
}): Promise<
  /** `bookingId` is for the server action's hold cookie; actions do not return it. */
  | { ok: true; checkoutUrl: string; reference: string; bookingId: string }
  | { ok: false; error: string; couponRejected?: boolean }
> {
  if (!UUID_REGEX.test(params.inquiryId)) {
    return { ok: false, error: "Invalid inquiry ID." };
  }

  const [inq] = await db
    .select()
    .from(schema.inquiry)
    .where(eq(schema.inquiry.id, params.inquiryId))
    .limit(1);

  if (!inq) {
    return { ok: false, error: "Inquiry not found." };
  }

  const emailLower = params.userEmail.trim().toLowerCase();
  if (inq.email.trim().toLowerCase() !== emailLower) {
    return {
      ok: false,
      error:
        "Please sign in with the email address used for this enquiry to proceed to checkout.",
    };
  }

  const quote = inq.quotation;
  if (!quote) {
    return {
      ok: false,
      error: "No quotation is available for this inquiry yet.",
    };
  }

  // Only a live quotation can be paid. Once paid the inquiry becomes `converted`, so a later
  // cancellation/refund cannot be "replayed" into a new checkout without staff re-quoting.
  if (inq.status !== "quoted") {
    return {
      ok: false,
      error:
        inq.status === "converted"
          ? "This quotation has already been used for a booking. Please contact us if you need a new quote."
          : "This quotation is no longer available. Please contact us for an updated quote.",
    };
  }

  const expiresAtQuote = quotationExpiresAt(quote.quotedAt);
  if (!expiresAtQuote || Date.now() > expiresAtQuote.getTime()) {
    return {
      ok: false,
      error: `This quotation expired after ${QUOTATION_VALID_DAYS} days. Please contact us for an updated quote.`,
    };
  }

  const startAt = parseNepalDateTime(quote.startDate, "09:00");
  const endAt = parseNepalDateTime(quote.endDate, "17:00");
  if (Number.isNaN(startAt.getTime()) || startAt.getTime() <= Date.now()) {
    return {
      ok: false,
      error:
        "The quoted trip start date has passed. Please contact us for an updated quote.",
    };
  }
  if (Number.isNaN(endAt.getTime()) || endAt.getTime() <= startAt.getTime()) {
    return {
      ok: false,
      error: "This quotation has invalid dates. Please contact us.",
    };
  }
  if (!Number.isInteger(quote.amountCents) || quote.amountCents <= 0) {
    return {
      ok: false,
      error: "This quotation has an invalid amount. Please contact us.",
    };
  }

  const customerPhone = inq.phone?.trim() || params.customerPhone?.trim();
  if (!customerPhone || customerPhone.length < 6 || customerPhone.length > 30) {
    return {
      ok: false,
      error:
        "Please enter a phone or WhatsApp number so our driver can reach you.",
    };
  }

  // Every earlier checkout for this quotation that might still take (or has taken) money:
  // unpaid holds, plus recently expired or cancelled ones whose Stripe session could have
  // been paid before the webhook arrived. Stripe sessions live at most 24 hours.
  const earlierCheckoutCutoff = new Date(Date.now() - 48 * 60 * 60 * 1000);
  const relatedBookings = await db
    .select({
      id: schema.booking.id,
      reference: schema.booking.reference,
      status: schema.booking.status,
      stripeCheckoutSessionId: schema.booking.stripeCheckoutSessionId,
    })
    .from(schema.booking)
    .where(
      and(
        eq(schema.booking.inquiryId, inq.id),
        or(
          inArray(schema.booking.status, [
            "pending_payment",
            "confirmed",
            "completed",
          ]),
          and(
            inArray(schema.booking.status, ["expired", "cancelled"]),
            isNotNull(schema.booking.stripeCheckoutSessionId),
            gt(schema.booking.createdAt, earlierCheckoutCutoff),
          ),
        ),
      ),
    );

  const existingConfirmed = relatedBookings.find(
    (b) => b.status === "confirmed" || b.status === "completed",
  );
  if (existingConfirmed) {
    return {
      ok: false,
      error: `This quotation has already been paid (Booking ${existingConfirmed.reference}).`,
    };
  }

  // Ask Stripe about each earlier checkout instead of trusting our own expiry times: a
  // session can be paid in its last seconds, or still be settling, before the webhook lands.
  for (const earlier of relatedBookings) {
    if (!earlier.stripeCheckoutSessionId) continue;
    let state;
    try {
      state = await closeCheckoutSession(earlier.stripeCheckoutSessionId);
    } catch {
      return {
        ok: false,
        error:
          "We couldn't check an earlier payment for this quotation. Please try again in a minute.",
      };
    }
    if (state === "paid_or_processing") {
      return {
        ok: false,
        error:
          "We've already received a payment for this quotation and are confirming it. Please check your email, or refresh this page in a few minutes.",
      };
    }
  }
  for (const pending of relatedBookings) {
    if (pending.status !== "pending_payment") continue;
    await db
      .update(schema.booking)
      .set({ status: "expired", expiresAt: null })
      .where(
        and(
          eq(schema.booking.id, pending.id),
          eq(schema.booking.status, "pending_payment"),
        ),
      );
  }

  const holdOwner = {
    userId: params.userId,
    browserHoldIds: params.browserHoldIds ?? [],
  };
  await releaseExcessHolds(emailLower, holdOwner);
  const couponCode = params.couponCode?.trim() || null;
  if (couponCode) {
    await releaseOwnCouponHolds(emailLower, couponCode, holdOwner);
  }

  const settings = await getSiteSettings();
  const bookingId = crypto.randomUUID();
  const reference = generateBookingReference();
  const rawToken = deriveGuestAccessToken(bookingId, reference);
  const accessTokenHash = hashAccessToken(rawToken);
  const expiresAt = new Date(Date.now() + settings.holdMinutes * 60 * 1000);

  const quoteSnapshot = {
    totalCents: quote.amountCents,
    pricingSnapshot: { quotedAt: quote.quotedAt },
  };

  let pricingSnapshot = buildQuotationSnapshot(quote);
  let inserted: { ok: true } | { ok: false; error: string; couponRejected?: boolean };
  try {
    inserted = await db.transaction(async (tx) => {
      if (!(await isLiveQuotationCurrent(tx, inq.id, quoteSnapshot))) {
        return {
          ok: false as const,
          error:
            "This quotation was just updated. Please refresh the page to review the latest quote.",
        };
      }

      let couponFields: Partial<typeof schema.booking.$inferInsert> = {};
      if (couponCode) {
        const coupon = await reserveCoupon(tx, {
          code: couponCode,
          email: emailLower,
          target: "quotation",
          snapshot: pricingSnapshot,
          ...QUOTATION_PAYMENT_TERMS,
        });
        if (!coupon.ok) return { ...coupon, couponRejected: true };
        couponFields = coupon.booking;
        pricingSnapshot = coupon.snapshot;
      }

      await tx.insert(schema.booking).values({
        id: bookingId,
        reference,
        userId: params.userId,
        serviceType: "custom",
        inquiryId: inq.id,
        pickupLocation: quote.pickupLocation,
        dropoffLocation: quote.dropoffLocation,
        startAt,
        endAt,
        passengers: quote.passengers,
        customerName: inq.name,
        customerEmail: emailLower,
        customerPhone,
        notes: quote.notes
          ? `${inq.message}\n\nQuotation notes: ${quote.notes}`
          : inq.message,
        status: "pending_payment",
        paymentMode: "full",
        ...couponFields,
        totalCents: pricingSnapshot.totalCents,
        depositCents: 0,
        pricingSnapshot,
        expiresAt,
        accessTokenHash,
      });
      return { ok: true as const };
    });
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      return {
        ok: false,
        error:
          "A checkout for this quotation was just started. Please refresh the page.",
      };
    }
    throw err;
  }

  if (!inserted.ok) return inserted;

  const baseUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  let createdSessionId: string | null = null;
  try {
    const session = await getStripeGateway().createCheckoutSession({
      bookingId,
      reference,
      paymentType: "quote",
      customerEmail: emailLower,
      lineItemName: quote.summaryLabel,
      lineItemDescription: `Quotation ${reference}`,
      amountCents: pricingSnapshot.totalCents,
      expiresAt,
      successUrl: buildCheckoutSuccessUrl(reference),
      cancelUrl:
        params.cancelUrl ??
        `${baseUrl}/account/inquiries/${encodeURIComponent(inq.id)}`,
      idempotencyKey: checkoutSessionIdempotencyKey({ bookingId }),
    });
    createdSessionId = session.sessionId;

    const attached = await db.transaction(async (tx) => {
      if (!(await isLiveQuotationCurrent(tx, inq.id, quoteSnapshot))) {
        await tx
          .update(schema.booking)
          .set({ status: "expired", expiresAt: null })
          .where(
            and(
              eq(schema.booking.id, bookingId),
              eq(schema.booking.status, "pending_payment"),
            ),
          );
        return false;
      }

      const updated = await tx
        .update(schema.booking)
        .set({ stripeCheckoutSessionId: session.sessionId })
        .where(
          and(
            eq(schema.booking.id, bookingId),
            eq(schema.booking.status, "pending_payment"),
          ),
        )
        .returning({ id: schema.booking.id });

      return updated.length > 0;
    });

    if (!attached) {
      await getStripeGateway()
        .expireCheckoutSession(session.sessionId)
        .catch(() => undefined);
      return {
        ok: false,
        error:
          "This quotation was updated while starting checkout. Please refresh the page and try again.",
      };
    }

    return { ok: true, checkoutUrl: session.url, reference, bookingId };
  } catch {
    if (createdSessionId) {
      await getStripeGateway()
        .expireCheckoutSession(createdSessionId)
        .catch(() => undefined);
    }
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

export type GuestQuotationView =
  | { status: "invalid" }
  | {
      status: "ok";
      inquiry: typeof schema.inquiry.$inferSelect;
      quoteExpiresAt: Date | null;
      isExpired: boolean;
      /** Guest link to the paid booking, once the quotation has been paid. */
      paidBooking: { reference: string; guestPath: string } | null;
    };

/** Loads a quotation for someone holding the emailed guest quotation link. */
export async function getGuestQuotationView(
  inquiryId: string,
  token: string | undefined,
): Promise<GuestQuotationView> {
  if (!UUID_REGEX.test(inquiryId) || !verifyGuestQuoteToken(inquiryId, token)) {
    return { status: "invalid" };
  }

  const detail = await getCustomerInquiryDetail({
    inquiryId,
    userEmail: "",
    allowAnyEmail: true,
  });
  if (detail.status !== "ok") return { status: "invalid" };

  const quoteExpiresAt = detail.inquiry.quotation
    ? quotationExpiresAt(detail.inquiry.quotation.quotedAt)
    : null;

  return {
    status: "ok",
    inquiry: detail.inquiry,
    quoteExpiresAt,
    isExpired: Boolean(quoteExpiresAt && Date.now() > quoteExpiresAt.getTime()),
    paidBooking: detail.confirmedBooking
      ? {
          reference: detail.confirmedBooking.reference,
          guestPath: buildGuestBookingPath(
            detail.confirmedBooking.id,
            detail.confirmedBooking.reference,
          ),
        }
      : null,
  };
}

/** Starts Stripe Checkout for a quotation from the guest link (no account needed). */
export async function createCheckoutFromGuestQuotation(params: {
  inquiryId: string;
  token: string;
  customerPhone?: string;
  /** The signed-in visitor, if any. The booking joins their account only if emails match. */
  userId?: string | null;
  userEmail?: string | null;
  browserHoldIds?: readonly string[];
  couponCode?: string;
}): Promise<
  | { ok: true; checkoutUrl: string; reference: string; bookingId: string }
  | { ok: false; error: string; couponRejected?: boolean }
> {
  if (
    !UUID_REGEX.test(params.inquiryId) ||
    !verifyGuestQuoteToken(params.inquiryId, params.token)
  ) {
    return {
      ok: false,
      error:
        "This quotation link is not valid. Please use the link from your email.",
    };
  }

  const [inq] = await db
    .select({ email: schema.inquiry.email })
    .from(schema.inquiry)
    .where(eq(schema.inquiry.id, params.inquiryId))
    .limit(1);
  if (!inq) return { ok: false, error: "Inquiry not found." };

  const viewerOwnsInquiry = Boolean(
    params.userId &&
    params.userEmail &&
    params.userEmail.trim().toLowerCase() === inq.email.trim().toLowerCase(),
  );

  return createCheckoutFromInquiryQuotation({
    inquiryId: params.inquiryId,
    userId: viewerOwnsInquiry ? (params.userId ?? null) : null,
    userEmail: inq.email,
    customerPhone: params.customerPhone,
    cancelUrl: buildGuestQuoteUrl(params.inquiryId),
    browserHoldIds: params.browserHoldIds,
    couponCode: params.couponCode,
  });
}

/**
 * Re-sends the guest booking link when the reference and email match a booking. Says
 * nothing about whether they matched, so callers must show the same message either way.
 */
export async function resendGuestBookingLinkIfMatch(params: {
  reference: string;
  email: string;
}): Promise<void> {
  const refParsed = bookingReferenceSchema.safeParse(
    params.reference.trim().toUpperCase(),
  );
  if (!refParsed.success) return;
  const emailLower = params.email.trim().toLowerCase();

  const [found] = await db
    .select()
    .from(schema.booking)
    .where(
      and(
        eq(schema.booking.reference, refParsed.data),
        eq(sql`lower(${schema.booking.customerEmail})`, emailLower),
      ),
    )
    .limit(1);

  if (!found || found.status === "expired" || !isGuestTokenUsable(found))
    return;

  await sendBookingLinkEmail({
    to: found.customerEmail,
    customerName: found.customerName,
    reference: found.reference,
    secureBookingUrl: buildSecureBookingUrl(
      found.reference,
      deriveGuestAccessToken(found.id, found.reference),
    ),
    customerHasAccount: await emailHasAccount(found.customerEmail),
  });
}
