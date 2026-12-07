import "server-only";
import crypto from "node:crypto";
import { and, desc, eq, inArray, or, sql } from "drizzle-orm";
import { cache } from "react";
import { env } from "@/config/env";
import { formatAud, formatNepalDateTime } from "@/lib/formatters";
import { parseNepalDateTime } from "@/lib/nepal-time";
import { db, schema } from "@/server/db";
import { getEmailProvider } from "@/server/integrations/email";
import { escapeHtml } from "@/server/integrations/email/escape";
import { getStripeGateway } from "@/server/integrations/stripe";
import { recordAuditLog } from "@/server/services/audit.service";
import {
  buildCheckoutSuccessUrl,
  deriveGuestAccessToken,
  generateBookingReference,
  hashAccessToken,
  isGuestTokenUsable,
  verifyAccessTokenHash,
} from "@/server/services/booking.service";
import { getSiteSettings } from "@/server/services/cms.service";
import { createAdminNotification } from "@/server/services/notification.service";
import { reconcilePendingBookingWithStripe } from "@/server/services/payment.service";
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

export const listCustomerBookings = cache(async (userId: string, userEmail: string) => {
  const emailLower = userEmail.trim().toLowerCase();
  return db.query.booking.findMany({
    where: or(
      eq(schema.booking.userId, userId),
      eq(sql`lower(${schema.booking.customerEmail})`, emailLower),
    ),
    orderBy: [desc(schema.booking.createdAt)],
    with: {
      vehicle: { columns: { name: true, slug: true, category: true, images: true } },
      tour: { columns: { title: true, slug: true, durationDays: true, images: true } },
    },
  });
});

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
  async (userId: string, userEmail: string): Promise<{ bookings: number; inquiries: number }> => {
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

    return { bookings: Number(row?.bookings ?? 0), inquiries: Number(row?.inquiries ?? 0) };
  },
);

export async function cancelBookingByCustomer(params: {
  reference: string;
  actorUserId?: string;
  actorEmail?: string;
  guestToken?: string;
  reason?: string;
}): Promise<
  | { ok: true; freeCancellationEligible: boolean }
  | { ok: false; error: string }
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

  const ownerByUser = Boolean(params.actorUserId && existing.userId === params.actorUserId);
  const ownerByEmail = Boolean(
    params.actorEmail &&
      existing.customerEmail.toLowerCase() === params.actorEmail.trim().toLowerCase(),
  );
  // Guest links can only cancel before pick-up and while the token is still within its validity.
  const ownerByToken = Boolean(
    params.guestToken &&
      isGuestTokenUsable(existing) &&
      existing.startAt.getTime() > Date.now() &&
      verifyAccessTokenHash(params.guestToken, existing.accessTokenHash),
  );

  if (!ownerByUser && !ownerByEmail && !ownerByToken) {
    return { ok: false, error: "You are not authorized to cancel this booking." };
  }

  if (existing.status !== "confirmed" && existing.status !== "pending_payment") {
    return { ok: false, error: "This booking can no longer be cancelled." };
  }

  const now = new Date();
  const settings = await getSiteSettings();
  const freeEligible = isWithinFreeCancellationWindow(
    existing.startAt,
    settings.freeCancellationHours,
    now,
  );

  await db
    .update(schema.booking)
    .set({
      status: "cancelled",
      cancelledAt: now,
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
    return { status: "wrong_account" as const, expectedEmailHint: inq.email };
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
      const confirmedNow = await reconcilePendingBookingWithStripe(pendingBooking.id);
      if (confirmedNow) {
        const [[reloadedInq], [reloadedBooking]] = await Promise.all([
          db.select().from(schema.inquiry).where(eq(schema.inquiry.id, inq.id)).limit(1),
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

export async function createCheckoutFromInquiryQuotation(params: {
  inquiryId: string;
  userId: string;
  userEmail: string;
}): Promise<
  | { ok: true; checkoutUrl: string; reference: string }
  | { ok: false; error: string }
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
      error: "Please sign in with the email address used for this enquiry to proceed to checkout.",
    };
  }

  const quote = inq.quotation;
  if (!quote) {
    return { ok: false, error: "No quotation is available for this inquiry yet." };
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

  const quotedAtMs = Date.parse(quote.quotedAt);
  if (!Number.isFinite(quotedAtMs) || Date.now() - quotedAtMs > QUOTATION_VALID_DAYS * 86_400_000) {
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
      error: "The quoted trip start date has passed. Please contact us for an updated quote.",
    };
  }
  if (Number.isNaN(endAt.getTime()) || endAt.getTime() <= startAt.getTime()) {
    return { ok: false, error: "This quotation has invalid dates. Please contact us." };
  }
  if (!Number.isInteger(quote.amountCents) || quote.amountCents <= 0) {
    return { ok: false, error: "This quotation has an invalid amount. Please contact us." };
  }

  const activeBookings = await db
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
        inArray(schema.booking.status, ["pending_payment", "confirmed", "completed"]),
      ),
    );

  const existingConfirmed = activeBookings.find((b) => b.status !== "pending_payment");
  if (existingConfirmed) {
    return {
      ok: false,
      error: `This quotation has already been paid (Booking ${existingConfirmed.reference}).`,
    };
  }

  // A previous checkout for this quotation is still open (e.g. another tab). Expire it at
  // Stripe first: Stripe refuses if it was already paid, so we never issue a second session
  // for a quotation that is mid-payment.
  for (const pending of activeBookings) {
    if (pending.stripeCheckoutSessionId) {
      try {
        await getStripeGateway().expireCheckoutSession(pending.stripeCheckoutSessionId);
      } catch {
        return {
          ok: false,
          error:
            "A payment for this quotation is already in progress. Please wait a few minutes and refresh this page.",
        };
      }
    }
    await db
      .update(schema.booking)
      .set({ status: "expired", expiresAt: null })
      .where(and(eq(schema.booking.id, pending.id), eq(schema.booking.status, "pending_payment")));
  }

  const settings = await getSiteSettings();
  const bookingId = crypto.randomUUID();
  const reference = generateBookingReference();
  const rawToken = deriveGuestAccessToken(bookingId, reference);
  const accessTokenHash = hashAccessToken(rawToken);
  const expiresAt = new Date(Date.now() + settings.holdMinutes * 60 * 1000);

  try {
    await db.insert(schema.booking).values({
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
      customerPhone: inq.phone ?? "+61000000000",
      notes: quote.notes ? `${inq.message}\n\nQuotation notes: ${quote.notes}` : inq.message,
      status: "pending_payment",
      paymentMode: "full",
      totalCents: quote.amountCents,
      depositCents: 0,
      pricingSnapshot: {
        version: 1,
        currency: "AUD",
        lines: [
          {
            label: quote.summaryLabel,
            quantity: 1,
            unitCents: quote.amountCents,
            totalCents: quote.amountCents,
          },
        ],
        adjustments: [],
        totalCents: quote.amountCents,
        depositCents: 0,
        computedAt: new Date().toISOString(),
      },
      expiresAt,
      accessTokenHash,
    });
  } catch (err) {
    if (isPgUniqueViolation(err)) {
      return {
        ok: false,
        error: "A checkout for this quotation was just started. Please refresh the page.",
      };
    }
    throw err;
  }

  const baseUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  try {
    const session = await getStripeGateway().createCheckoutSession({
      bookingId,
      reference,
      paymentType: "quote",
      customerEmail: emailLower,
      lineItemName: quote.summaryLabel,
      lineItemDescription: `Quotation ${reference}`,
      amountCents: quote.amountCents,
      expiresAt,
      successUrl: buildCheckoutSuccessUrl(reference),
      cancelUrl: `${baseUrl}/account/inquiries/${encodeURIComponent(inq.id)}`,
    });

    await db
      .update(schema.booking)
      .set({ stripeCheckoutSessionId: session.sessionId })
      .where(eq(schema.booking.id, bookingId));

    return { ok: true, checkoutUrl: session.url, reference };
  } catch {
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
