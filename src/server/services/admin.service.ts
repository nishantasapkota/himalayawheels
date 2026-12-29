import "server-only";
import crypto from "node:crypto";
import {
  and,
  asc,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  isNotNull,
  lt,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { env } from "@/config/env";
import type {
  BookingStatus,
  GuidePostStatus,
  InquiryStatus,
  InquiryType,
  PricingRuleScope,
  ServiceType,
  UserRole,
  VehicleCategory,
  VehicleDriverMode,
} from "@/lib/constants";
import { formatAud } from "@/lib/formatters";
import { parseNepalDateTime, toNepalDateString } from "@/lib/nepal-time";
import { db, schema } from "@/server/db";
import type { InquiryQuotation } from "@/server/db/schema/inquiry";
import { getStripeGateway } from "@/server/integrations/stripe";
import {
  checkoutSessionIdempotencyKey,
  refundIdempotencyKey,
  StripeIdempotencyConflictError,
} from "@/server/integrations/stripe/idempotency";
import {
  emailHasAccount,
  findEmailsWithAccounts,
} from "@/server/services/account-lookup.service";
import { recordAuditLog } from "@/server/services/audit.service";
import { pickPaymentToRefund } from "@/server/services/refund-math";
import {
  applyChargeRefundTotal,
  listBookingPaymentIntentIds,
} from "@/server/services/refund-ledger";
import {
  closeCheckoutSession,
  closeOpenInquiryCheckouts,
  closeOpenPaymentRequests,
  buildCheckoutSuccessUrl,
  buildGuestQuoteUrl,
  buildSecureBookingUrl,
  deriveGuestAccessToken,
  generateBookingReference,
  hashAccessToken,
  isGuestTokenUsable,
} from "@/server/services/booking.service";
import { QUOTATION_VALID_DAYS } from "@/server/services/customer.service";
import {
  sendBookingLinkEmail,
  sendInquiryQuotationEmail,
} from "@/server/services/email.service";
import {
  buildQuotationPricingLines,
  calculateQuotationTotalCents,
  type adminCreateDirectQuotationSchema,
  type adminCreateQuotePaymentLinkSchema,
  type adminFaqInputSchema,
  type adminGuideInputSchema,
  type adminPricingRuleInputSchema,
  type adminSiteSettingsSchema,
  type adminTourInputSchema,
  type adminTransferRateInputSchema,
  type adminTransferZoneInputSchema,
  type adminVehicleInputSchema,
} from "@/server/validators/admin";
import type { z } from "zod";

export async function getAdminDashboardStats() {
  const now = new Date();
  const todayNepal = toNepalDateString(now);
  const todayStart = parseNepalDateTime(todayNepal, "00:00");
  const todayEnd = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const [
    todaysPickups,
    recentBookings,
    revenueRow,
    openInquiriesRow,
    activePendingRow,
  ] = await Promise.all([
    db.query.booking.findMany({
      where: and(
        inArray(schema.booking.status, ["confirmed", "pending_payment"]),
        gte(schema.booking.startAt, todayStart),
        lt(schema.booking.startAt, todayEnd),
      ),
      orderBy: [asc(schema.booking.startAt)],
      with: {
        vehicle: { columns: { name: true } },
        tour: { columns: { title: true } },
      },
    }),
    db.query.booking.findMany({
      orderBy: [desc(schema.booking.createdAt)],
      limit: 8,
      with: { vehicle: { columns: { name: true } } },
    }),
    db
      .select({
        paidCents: sql<number>`coalesce(sum(${schema.booking.amountPaidCents}), 0)::int`,
        refundedCents: sql<number>`coalesce(sum(${schema.booking.amountRefundedCents}), 0)::int`,
        confirmedCount: sql<number>`count(*) filter (where ${schema.booking.status} = 'confirmed')::int`,
      })
      .from(schema.booking)
      .where(gte(schema.booking.createdAt, thirtyDaysAgo)),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.inquiry)
      .where(inArray(schema.inquiry.status, ["new", "in_progress"])),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.booking)
      .where(eq(schema.booking.status, "pending_payment")),
  ]);

  const rev = revenueRow[0] ?? {
    paidCents: 0,
    refundedCents: 0,
    confirmedCount: 0,
  };

  return {
    todayNepal,
    todaysPickups,
    recentBookings,
    netRevenue30dCents: rev.paidCents - rev.refundedCents,
    confirmed30dCount: rev.confirmedCount,
    openInquiriesCount: openInquiriesRow[0]?.count ?? 0,
    unpaidCheckoutsCount: activePendingRow[0]?.count ?? 0,
  };
}

export async function listAdminBookings(filters?: {
  status?: BookingStatus;
  q?: string;
}) {
  const conditions: SQL[] = [];
  if (filters?.status) {
    conditions.push(eq(schema.booking.status, filters.status));
  }
  if (filters?.q) {
    const pattern = `%${filters.q}%`;
    conditions.push(
      or(
        ilike(schema.booking.reference, pattern),
        ilike(schema.booking.customerName, pattern),
        ilike(schema.booking.customerEmail, pattern),
      )!,
    );
  }

  return db.query.booking.findMany({
    where: conditions.length > 0 ? and(...conditions) : undefined,
    orderBy: [desc(schema.booking.createdAt)],
    limit: 100,
    with: {
      vehicle: { columns: { id: true, name: true } },
      tour: { columns: { id: true, title: true } },
    },
  });
}

export async function adminUpdateBookingStatus(params: {
  actorUserId: string;
  bookingId: string;
  status: "confirmed" | "completed" | "cancelled";
  reason?: string;
}) {
  const [existing] = await db
    .select()
    .from(schema.booking)
    .where(eq(schema.booking.id, params.bookingId))
    .limit(1);

  if (!existing) throw new Error("Booking not found.");

  // Stop an unpaid booking's checkout from taking a payment after staff cancel it.
  if (
    params.status === "cancelled" &&
    existing.status === "pending_payment" &&
    existing.stripeCheckoutSessionId
  ) {
    const state = await closeCheckoutSession(existing.stripeCheckoutSessionId);
    if (state === "paid_or_processing") {
      throw new Error(
        "The customer has already paid (or the payment is still processing). Wait for the booking to confirm, then cancel and refund it.",
      );
    }
  }
  // Staff confirming an unpaid booking (e.g. paid in cash) must stop its online checkout, or
  // the customer could pay a second time without anyone noticing.
  if (
    params.status !== "cancelled" &&
    existing.status === "pending_payment" &&
    existing.stripeCheckoutSessionId
  ) {
    const state = await closeCheckoutSession(existing.stripeCheckoutSessionId);
    if (state === "paid_or_processing") {
      throw new Error(
        "The customer has already paid online (or the payment is still processing). Wait a few minutes for the booking to confirm by itself.",
      );
    }
  }
  // A cancelled booking's balance link must not take a payment either.
  if (
    params.status === "cancelled" &&
    (await closeOpenPaymentRequests(existing.id)) === "paid_or_processing"
  ) {
    throw new Error(
      "The customer has already paid the balance link (or the payment is still processing). Wait for it to be recorded, then cancel and refund the booking.",
    );
  }

  await db
    .update(schema.booking)
    .set({
      status: params.status,
      ...(params.status === "cancelled"
        ? {
            cancelledAt: new Date(),
            cancelledBy: "staff" as const,
            cancellationReason: params.reason ?? "Cancelled by staff",
            expiresAt: null,
          }
        : {}),
      ...(params.status === "confirmed"
        ? { confirmedAt: existing.confirmedAt ?? new Date(), expiresAt: null }
        : {}),
    })
    .where(eq(schema.booking.id, existing.id));

  if (
    existing.inquiryId &&
    (params.status === "confirmed" || params.status === "completed")
  ) {
    await db
      .update(schema.inquiry)
      .set({ status: "converted" })
      .where(eq(schema.inquiry.id, existing.inquiryId));
  }

  await recordAuditLog({
    actorUserId: params.actorUserId,
    action: "booking.status_change",
    entity: "booking",
    entityId: existing.id,
    metadata: {
      reference: existing.reference,
      from: existing.status,
      to: params.status,
      reason: params.reason ?? null,
    },
  });
}

export async function adminRefundBooking(params: {
  actorUserId: string;
  bookingId: string;
  /** Created when the refund form opens; repeats of the same form reuse it. */
  requestId: string;
  amountCents?: number;
  reason: string;
}) {
  // The booking row stays locked until the refund is recorded, so two refunds (two admins,
  // two tabs) are handled one after the other and the second sees the first one's total.
  const { existing, stripeRefund } = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(schema.booking)
      .where(eq(schema.booking.id, params.bookingId))
      .limit(1)
      .for("update");

    if (!existing) throw new Error("Booking not found.");

    const remainingRefundable =
      existing.amountPaidCents - existing.amountRefundedCents;
    if (remainingRefundable <= 0) {
      throw new Error("Booking has already been fully refunded.");
    }

    const refundAmount = params.amountCents ?? remainingRefundable;
    if (refundAmount > remainingRefundable) {
      throw new Error(
        `Maximum refundable amount is ${remainingRefundable} cents.`,
      );
    }

    // A booking can be paid in parts (deposit, then balance). Refund from the newest payment
    // that can cover the amount; Stripe says how much each one still has.
    const paymentIntentIds = await listBookingPaymentIntentIds(tx, existing);
    if (paymentIntentIds.length === 0) {
      throw new Error("Booking has no recorded Stripe payment to refund.");
    }
    const gateway = getStripeGateway();
    const refundable = await Promise.all(
      paymentIntentIds.map((id) => gateway.getPaymentIntentRefundable(id)),
    );
    const pick = pickPaymentToRefund(refundable, refundAmount);
    if (!pick.payment) {
      throw new Error(
        pick.largestRefundableCents > 0
          ? `This booking was paid in more than one payment, and one refund can return at most ${formatAud(pick.largestRefundableCents)}. Refund that first, then refund the rest separately.`
          : "Stripe shows nothing left to refund on this booking's payments.",
      );
    }
    const paymentIntentId = pick.payment.paymentIntentId;

    let stripeRefund;
    try {
      stripeRefund = await gateway.createRefund({
        paymentIntentId,
        amountCents: refundAmount,
        reason: "requested_by_customer",
        metadata: {
          bookingId: existing.id,
          reference: existing.reference,
          actorUserId: params.actorUserId,
        },
        // A repeat of this same refund request returns the original refund instead of
        // sending the money a second time.
        idempotencyKey: refundIdempotencyKey({
          bookingId: existing.id,
          requestId: params.requestId,
        }),
      });
    } catch (err) {
      if (err instanceof StripeIdempotencyConflictError) {
        throw new Error(
          "This refund was already sent to Stripe with different details, or is still being processed. Refresh the page to see the current refund status, then open the refund form again if another refund is needed.",
        );
      }
      throw err;
    }

    // Record it per charge, exactly like the `charge.refunded` webhook does, so whichever
    // arrives first, the refund is counted once.
    let chargeId = stripeRefund.chargeId;
    let chargeAmountRefundedCents = stripeRefund.chargeAmountRefundedCents;
    if (!chargeId || chargeAmountRefundedCents === null) {
      const after = await gateway.getPaymentIntentRefundable(paymentIntentId);
      chargeId = chargeId ?? after.chargeId;
      chargeAmountRefundedCents = after.amountRefundedCents;
    }
    if (chargeId) {
      await applyChargeRefundTotal(tx, {
        bookingId: existing.id,
        chargeId,
        chargeAmountRefundedCents,
        ledgerKey: `refund:${stripeRefund.refundId}`,
        eventType: "admin.refund",
      });
    }

    return { existing, stripeRefund };
  });

  await recordAuditLog({
    actorUserId: params.actorUserId,
    action: "booking.refund",
    entity: "booking",
    entityId: existing.id,
    metadata: {
      reference: existing.reference,
      refundId: stripeRefund.refundId,
      amountCents: stripeRefund.amountCents,
      reason: params.reason,
      requestId: params.requestId,
      replayed: stripeRefund.replayed,
    },
  });

  return stripeRefund;
}

export async function adminCreateBalancePaymentLink(params: {
  actorUserId: string;
  bookingId: string;
}): Promise<{ checkoutUrl: string; amountCents: number }> {
  const [existing] = await db
    .select()
    .from(schema.booking)
    .where(eq(schema.booking.id, params.bookingId))
    .limit(1);

  if (!existing) throw new Error("Booking not found.");
  const balanceCents = existing.totalCents - existing.amountPaidCents;
  if (balanceCents <= 0) {
    throw new Error("This booking has no remaining balance.");
  }

  // Close the earlier balance link in Stripe too, so the customer can't pay both.
  if ((await closeOpenPaymentRequests(existing.id)) === "paid_or_processing") {
    throw new Error(
      "The customer has already paid the earlier balance link (or the payment is still processing). Wait a few minutes for it to be recorded before sending a new link.",
    );
  }

  const requestId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 23 * 60 * 60 * 1000); // 23h (within Stripe 24h max)
  const baseUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");

  const session = await getStripeGateway().createCheckoutSession({
    bookingId: existing.id,
    reference: existing.reference,
    paymentType: "balance",
    paymentRequestId: requestId,
    customerEmail: existing.customerEmail,
    lineItemName: `Balance Payment — Booking ${existing.reference}`,
    lineItemDescription: "Remaining AUD balance for Himalaya Wheels booking",
    amountCents: balanceCents,
    expiresAt,
    successUrl: buildCheckoutSuccessUrl(existing.reference),
    cancelUrl: `${baseUrl}/booking/cancelled?reference=${encodeURIComponent(existing.reference)}`,
    idempotencyKey: checkoutSessionIdempotencyKey({
      bookingId: existing.id,
      paymentRequestId: requestId,
    }),
  });

  await db.insert(schema.paymentRequest).values({
    id: requestId,
    bookingId: existing.id,
    type: "balance",
    amountCents: balanceCents,
    status: "open",
    stripeCheckoutSessionId: session.sessionId,
    expiresAt,
    createdByUserId: params.actorUserId,
  });

  await recordAuditLog({
    actorUserId: params.actorUserId,
    action: "booking.balance_link_created",
    entity: "booking",
    entityId: existing.id,
    metadata: {
      reference: existing.reference,
      amountCents: balanceCents,
      requestId,
    },
  });

  return { checkoutUrl: session.url, amountCents: balanceCents };
}

export async function getFleetCalendarData(days = 14) {
  const todayNepal = toNepalDateString(new Date());
  const windowStart = parseNepalDateTime(todayNepal, "00:00");
  const windowEnd = new Date(
    windowStart.getTime() + days * 24 * 60 * 60 * 1000,
  );

  const [vehicles, activeBookings] = await Promise.all([
    db
      .select()
      .from(schema.vehicle)
      .orderBy(asc(schema.vehicle.sortOrder), asc(schema.vehicle.name)),
    db
      .select({
        id: schema.booking.id,
        reference: schema.booking.reference,
        vehicleId: schema.booking.vehicleId,
        customerName: schema.booking.customerName,
        status: schema.booking.status,
        startAt: schema.booking.startAt,
        endAt: schema.booking.endAt,
      })
      .from(schema.booking)
      .where(
        and(
          // Only paid bookings appear on the calendar: unpaid checkouts do not hold a vehicle.
          eq(schema.booking.status, "confirmed"),
          lt(schema.booking.startAt, windowEnd),
          gte(schema.booking.endAt, windowStart),
        ),
      ),
  ]);

  const dateColumns: string[] = [];
  for (let i = 0; i < days; i++) {
    dateColumns.push(
      toNepalDateString(
        new Date(windowStart.getTime() + i * 24 * 60 * 60 * 1000),
      ),
    );
  }

  return { dateColumns, vehicles, activeBookings };
}

export async function listAllVehiclesAdmin() {
  return db
    .select()
    .from(schema.vehicle)
    .orderBy(asc(schema.vehicle.sortOrder), asc(schema.vehicle.name));
}

export async function adminUpsertVehicle(
  actorUserId: string,
  input: z.infer<typeof adminVehicleInputSchema>,
) {
  const features = (input.featuresText ?? "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  const images = input.imageUrl
    ? [{ url: input.imageUrl, alt: input.name }]
    : [];

  if (input.id) {
    await db
      .update(schema.vehicle)
      .set({
        slug: input.slug,
        name: input.name,
        category: input.category,
        description: input.description ?? null,
        seatsMin: input.seatsMin,
        seatsMax: input.seatsMax,
        bags: input.bags,
        transmission: input.transmission,
        fuelType: input.fuelType,
        dailyPriceCents: input.dailyPriceCents,
        holidayPriceCents: input.holidayPriceCents,
        ...(images.length > 0 ? { images } : {}),
        features,
        driverMode: input.driverMode,
        isActive: input.isActive,
        sortOrder: input.sortOrder,
      })
      .where(eq(schema.vehicle.id, input.id));

    await recordAuditLog({
      actorUserId,
      action: "vehicle.update",
      entity: "vehicle",
      entityId: input.id,
      metadata: {
        slug: input.slug,
        dailyPriceCents: input.dailyPriceCents,
        holidayPriceCents: input.holidayPriceCents,
        driverMode: input.driverMode,
        isActive: input.isActive,
      },
    });
    return;
  }

  const [created] = await db
    .insert(schema.vehicle)
    .values({
      slug: input.slug,
      name: input.name,
      category: input.category,
      description: input.description ?? null,
      seatsMin: input.seatsMin,
      seatsMax: input.seatsMax,
      bags: input.bags,
      transmission: input.transmission,
      fuelType: input.fuelType,
      dailyPriceCents: input.dailyPriceCents,
      holidayPriceCents: input.holidayPriceCents,
      images:
        images.length > 0
          ? images
          : [
              {
                url: "/images/placeholders/compact-city-sedan.svg",
                alt: input.name,
              },
            ],
      features,
      driverMode: input.driverMode,
      isActive: input.isActive,
      sortOrder: input.sortOrder,
    })
    .returning({ id: schema.vehicle.id });

  await recordAuditLog({
    actorUserId,
    action: "vehicle.create",
    entity: "vehicle",
    entityId: created.id,
    metadata: {
      slug: input.slug,
      dailyPriceCents: input.dailyPriceCents,
      holidayPriceCents: input.holidayPriceCents,
      driverMode: input.driverMode,
    },
  });
}

export async function listAllToursAdmin() {
  return db
    .select()
    .from(schema.tour)
    .orderBy(asc(schema.tour.sortOrder), asc(schema.tour.title));
}

export async function adminUpsertTour(
  actorUserId: string,
  input: z.infer<typeof adminTourInputSchema>,
) {
  const tags = (input.tagsText ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const images = input.imageUrl
    ? [{ url: input.imageUrl, alt: input.title }]
    : [];

  if (input.id) {
    await db
      .update(schema.tour)
      .set({
        slug: input.slug,
        title: input.title,
        summary: input.summary,
        description: input.description,
        durationDays: input.durationDays,
        vehicleType: input.vehicleType,
        maxPassengers: input.maxPassengers,
        basePriceCents: input.basePriceCents,
        holidayPriceCents: input.holidayPriceCents,
        ...(images.length > 0 ? { images } : {}),
        tags,
        addons: input.addons,
        requiresQuote: input.requiresQuote,
        isActive: input.isActive,
        sortOrder: input.sortOrder,
      })
      .where(eq(schema.tour.id, input.id));

    await recordAuditLog({
      actorUserId,
      action: "tour.update",
      entity: "tour",
      entityId: input.id,
      metadata: {
        slug: input.slug,
        basePriceCents: input.basePriceCents,
        holidayPriceCents: input.holidayPriceCents,
        isActive: input.isActive,
      },
    });
    return;
  }

  const [created] = await db
    .insert(schema.tour)
    .values({
      slug: input.slug,
      title: input.title,
      summary: input.summary,
      description: input.description,
      durationDays: input.durationDays,
      vehicleType: input.vehicleType,
      maxPassengers: input.maxPassengers,
      basePriceCents: input.basePriceCents,
      holidayPriceCents: input.holidayPriceCents,
      images:
        images.length > 0
          ? images
          : [
              {
                url: "/images/placeholders/tour-pokhara-foothills.svg",
                alt: input.title,
              },
            ],
      tags,
      addons: input.addons,
      requiresQuote: input.requiresQuote,
      isActive: input.isActive,
      sortOrder: input.sortOrder,
    })
    .returning({ id: schema.tour.id });

  await recordAuditLog({
    actorUserId,
    action: "tour.create",
    entity: "tour",
    entityId: created.id,
    metadata: {
      slug: input.slug,
      basePriceCents: input.basePriceCents,
      holidayPriceCents: input.holidayPriceCents,
      addonsCount: input.addons.length,
    },
  });
}

export async function adminUpdateTourAddons(
  actorUserId: string,
  tourId: string,
  addons: z.infer<typeof adminTourInputSchema>["addons"],
) {
  const [updated] = await db
    .update(schema.tour)
    .set({ addons })
    .where(eq(schema.tour.id, tourId))
    .returning({ id: schema.tour.id, slug: schema.tour.slug });

  if (!updated) {
    throw new Error("Tour not found.");
  }

  await recordAuditLog({
    actorUserId,
    action: "tour.addons_update",
    entity: "tour",
    entityId: updated.id,
    metadata: { slug: updated.slug, addonsCount: addons.length },
  });

  return updated;
}

export async function listTransferAdminData() {
  const [zones, rates] = await Promise.all([
    db
      .select()
      .from(schema.transferZone)
      .orderBy(
        asc(schema.transferZone.kind),
        asc(schema.transferZone.sortOrder),
        asc(schema.transferZone.name),
      ),
    db
      .select()
      .from(schema.transferRate)
      .orderBy(asc(schema.transferRate.priceCents)),
  ]);

  const zoneById = new Map(zones.map((z) => [z.id, z]));
  const enrichedRates = rates.map((rate) => ({
    ...rate,
    airportZone: zoneById.get(rate.airportZoneId) ?? null,
    destinationZone: zoneById.get(rate.destinationZoneId) ?? null,
  }));

  return {
    zones,
    airports: zones.filter((z) => z.kind === "airport"),
    areas: zones.filter((z) => z.kind === "area"),
    rates: enrichedRates,
  };
}

export async function adminUpsertTransferZone(
  actorUserId: string,
  input: z.infer<typeof adminTransferZoneInputSchema>,
) {
  if (input.id) {
    await db
      .update(schema.transferZone)
      .set({
        slug: input.slug,
        name: input.name,
        kind: input.kind,
        airportCode:
          input.kind === "airport" ? (input.airportCode ?? null) : null,
        isActive: input.isActive,
        sortOrder: input.sortOrder,
      })
      .where(eq(schema.transferZone.id, input.id));

    await recordAuditLog({
      actorUserId,
      action: "transfer_zone.update",
      entity: "transfer_zone",
      entityId: input.id,
      metadata: {
        slug: input.slug,
        kind: input.kind,
        isActive: input.isActive,
      },
    });
    return;
  }

  const [upserted] = await db
    .insert(schema.transferZone)
    .values({
      slug: input.slug,
      name: input.name,
      kind: input.kind,
      airportCode:
        input.kind === "airport" ? (input.airportCode ?? null) : null,
      isActive: input.isActive,
      sortOrder: input.sortOrder,
    })
    .onConflictDoUpdate({
      target: schema.transferZone.slug,
      set: {
        name: input.name,
        kind: input.kind,
        airportCode:
          input.kind === "airport" ? (input.airportCode ?? null) : null,
        isActive: input.isActive,
        sortOrder: input.sortOrder,
      },
    })
    .returning({ id: schema.transferZone.id });

  await recordAuditLog({
    actorUserId,
    action: "transfer_zone.upsert",
    entity: "transfer_zone",
    entityId: upserted.id,
    metadata: { slug: input.slug, kind: input.kind, isActive: input.isActive },
  });
}

export async function adminToggleTransferZone(
  actorUserId: string,
  zoneId: string,
  isActive: boolean,
) {
  await db
    .update(schema.transferZone)
    .set({ isActive })
    .where(eq(schema.transferZone.id, zoneId));

  await recordAuditLog({
    actorUserId,
    action: "transfer_zone.toggle",
    entity: "transfer_zone",
    entityId: zoneId,
    metadata: { isActive },
  });
}

export async function adminUpsertTransferRate(
  actorUserId: string,
  input: z.infer<typeof adminTransferRateInputSchema>,
) {
  const priceCents = Math.round(input.priceAud * 100);
  const holidayPriceCents =
    input.holidayPriceAud === null ? null : Math.round(input.holidayPriceAud * 100);
  const [upserted] = await db
    .insert(schema.transferRate)
    .values({
      airportZoneId: input.airportZoneId,
      destinationZoneId: input.destinationZoneId,
      vehicleCategory: input.vehicleCategory,
      priceCents,
      holidayPriceCents,
      estimatedDurationMinutes: input.estimatedDurationMinutes,
      isActive: input.isActive,
    })
    .onConflictDoUpdate({
      target: [
        schema.transferRate.airportZoneId,
        schema.transferRate.destinationZoneId,
        schema.transferRate.vehicleCategory,
      ],
      set: {
        priceCents,
        holidayPriceCents,
        estimatedDurationMinutes: input.estimatedDurationMinutes,
        isActive: input.isActive,
      },
    })
    .returning({ id: schema.transferRate.id });

  await recordAuditLog({
    actorUserId,
    action: "transfer_rate.upsert",
    entity: "transfer_rate",
    entityId: upserted.id,
    metadata: {
      airportZoneId: input.airportZoneId,
      destinationZoneId: input.destinationZoneId,
      vehicleCategory: input.vehicleCategory,
      priceCents,
      holidayPriceCents,
    },
  });
}

export async function adminDeleteTransferRate(
  actorUserId: string,
  rateId: string,
) {
  await db
    .delete(schema.transferRate)
    .where(eq(schema.transferRate.id, rateId));
  await recordAuditLog({
    actorUserId,
    action: "transfer_rate.delete",
    entity: "transfer_rate",
    entityId: rateId,
  });
}

export async function listPricingRulesAdmin() {
  return db
    .select()
    .from(schema.pricingRule)
    .orderBy(
      desc(schema.pricingRule.priority),
      asc(schema.pricingRule.startsOn),
    );
}

export async function adminCreatePricingRule(
  actorUserId: string,
  input: z.infer<typeof adminPricingRuleInputSchema>,
) {
  const values = {
    name: input.name,
    scope: input.scope,
    serviceType:
      input.scope === "service_type" ? (input.serviceType ?? null) : null,
    vehicleCategory:
      input.scope === "vehicle_category"
        ? (input.vehicleCategory ?? null)
        : null,
    vehicleId: input.scope === "vehicle" ? (input.vehicleId ?? null) : null,
    tourId: input.scope === "tour" ? (input.tourId ?? null) : null,
    startsOn: input.startsOn,
    endsOn: input.endsOn,
    adjustmentType: input.adjustmentType,
    adjustmentValue: input.adjustmentValue,
    priority: input.priority,
  };

  if (input.id) {
    await db
      .update(schema.pricingRule)
      .set(values)
      .where(eq(schema.pricingRule.id, input.id));

    await recordAuditLog({
      actorUserId,
      action: "pricing_rule.update",
      entity: "pricing_rule",
      entityId: input.id,
      metadata: {
        name: input.name,
        scope: input.scope,
        adjustmentType: input.adjustmentType,
        adjustmentValue: input.adjustmentValue,
      },
    });
    return;
  }

  const [created] = await db
    .insert(schema.pricingRule)
    .values(values)
    .returning({ id: schema.pricingRule.id });

  await recordAuditLog({
    actorUserId,
    action: "pricing_rule.create",
    entity: "pricing_rule",
    entityId: created.id,
    metadata: {
      name: input.name,
      scope: input.scope,
      adjustmentType: input.adjustmentType,
      adjustmentValue: input.adjustmentValue,
    },
  });
}

export async function adminDeletePricingRule(
  actorUserId: string,
  ruleId: string,
) {
  await db.delete(schema.pricingRule).where(eq(schema.pricingRule.id, ruleId));
  await recordAuditLog({
    actorUserId,
    action: "pricing_rule.delete",
    entity: "pricing_rule",
    entityId: ruleId,
  });
}

export type AdminInquiryFilters = {
  status?: InquiryStatus;
  type?: InquiryType;
  q?: string;
  page?: number;
  pageSize?: number;
};

function buildInquiryWhereConditions(
  normalized: AdminInquiryFilters,
  includeStatus = true,
): SQL[] {
  const conditions: SQL[] = [];
  if (includeStatus && normalized.status) {
    conditions.push(eq(schema.inquiry.status, normalized.status));
  }
  if (normalized.type) {
    conditions.push(eq(schema.inquiry.type, normalized.type));
  }
  if (normalized.q) {
    const pattern = `%${normalized.q}%`;
    conditions.push(
      or(
        ilike(schema.inquiry.name, pattern),
        ilike(schema.inquiry.email, pattern),
        ilike(schema.inquiry.phone, pattern),
        ilike(schema.inquiry.message, pattern),
        ilike(schema.inquiry.adminNotes, pattern),
      )!,
    );
  }
  return conditions;
}

export async function listInquiriesAdmin(
  filters?: InquiryStatus | AdminInquiryFilters,
  options: { limit?: number } = {},
) {
  const normalized: AdminInquiryFilters =
    typeof filters === "string" ? { status: filters } : (filters ?? {});
  const conditions = buildInquiryWhereConditions(normalized, true);
  const limit = Math.min(Math.max(options.limit ?? 100, 1), 100);

  return db
    .select()
    .from(schema.inquiry)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(schema.inquiry.createdAt))
    .limit(limit);
}

export async function listInquiriesAdminPaginated(
  filters: AdminInquiryFilters = {},
) {
  const pageSize = Math.min(Math.max(filters.pageSize ?? 25, 10), 50);
  const requestedPage = Math.max(filters.page ?? 1, 1);

  const fullConditions = buildInquiryWhereConditions(filters, true);
  const countConditions = buildInquiryWhereConditions(filters, false);
  const fullWhere =
    fullConditions.length > 0 ? and(...fullConditions) : undefined;
  const countWhere =
    countConditions.length > 0 ? and(...countConditions) : undefined;

  const fetchPage = (pageNumber: number) =>
    db
      .select()
      .from(schema.inquiry)
      .where(fullWhere)
      .orderBy(desc(schema.inquiry.createdAt))
      .limit(pageSize)
      .offset((pageNumber - 1) * pageSize);

  // The per-status GROUP BY already holds the filtered total, so no separate COUNT(*).
  // The requested page is fetched in parallel; it is only re-fetched in the rare case the
  // requested page is past the end and has to be clamped.
  const [statusGroupRows, requestedItems] = await Promise.all([
    db
      .select({
        status: schema.inquiry.status,
        count: sql<number>`count(*)::int`,
      })
      .from(schema.inquiry)
      .where(countWhere)
      .groupBy(schema.inquiry.status),
    fetchPage(requestedPage),
  ]);

  const statusCounts: Record<InquiryStatus, number> = {
    new: 0,
    in_progress: 0,
    quoted: 0,
    converted: 0,
    closed: 0,
    spam: 0,
  };
  let allCount = 0;
  for (const row of statusGroupRows) {
    statusCounts[row.status] = Number(row.count);
    allCount += Number(row.count);
  }

  const totalCount = filters.status ? statusCounts[filters.status] : allCount;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const page = Math.min(requestedPage, totalPages);
  const items = page === requestedPage ? requestedItems : await fetchPage(page);

  return {
    items,
    totalCount,
    allCount,
    page,
    pageSize,
    totalPages,
    statusCounts,
  };
}

export async function adminUpdateInquiryStatus(
  actorUserId: string,
  inquiryId: string,
  status: InquiryStatus,
  adminNotes?: string,
) {
  // Moving a quoted enquiry anywhere else withdraws its quotation: close any checkout the
  // customer still has open so the withdrawn price can't be paid.
  if (
    status !== "quoted" &&
    (await closeOpenInquiryCheckouts(inquiryId)) === "paid_or_processing"
  ) {
    throw new Error(
      "The customer is paying this quotation right now. Wait a few minutes for the booking to confirm, then change the enquiry.",
    );
  }

  await db
    .update(schema.inquiry)
    .set({
      status,
      ...(adminNotes !== undefined ? { adminNotes: adminNotes || null } : {}),
    })
    .where(eq(schema.inquiry.id, inquiryId));

  await recordAuditLog({
    actorUserId,
    action: "inquiry.status_change",
    entity: "inquiry",
    entityId: inquiryId,
    metadata: {
      status,
      ...(adminNotes !== undefined
        ? { hasAdminNotes: Boolean(adminNotes) }
        : {}),
    },
  });
}

export async function adminUpdateInquiryNotes(
  actorUserId: string,
  inquiryId: string,
  adminNotes: string,
) {
  await db
    .update(schema.inquiry)
    .set({ adminNotes: adminNotes || null })
    .where(eq(schema.inquiry.id, inquiryId));

  await recordAuditLog({
    actorUserId,
    action: "inquiry.notes_update",
    entity: "inquiry",
    entityId: inquiryId,
    metadata: { hasAdminNotes: Boolean(adminNotes) },
  });
}

function buildInquiryQuotation(
  actorUserId: string,
  input: z.infer<typeof adminCreateQuotePaymentLinkSchema>,
  previousQuotedAt?: string | null,
): InquiryQuotation {
  const prevMs = previousQuotedAt ? Date.parse(previousQuotedAt) : Number.NaN;
  const quotedAtMs = Number.isFinite(prevMs)
    ? Math.max(Date.now(), prevMs + 1)
    : Date.now();
  const items =
    input.items && input.items.length > 0
      ? input.items.map((item) => ({
          name: item.name,
          priceCents: item.priceCents,
        }))
      : undefined;
  const amountCents = items
    ? calculateQuotationTotalCents(items)
    : input.amountCents;
  return {
    amountCents,
    currency: "AUD" as const,
    summaryLabel: input.summaryLabel,
    ...(items ? { items } : {}),
    pickupLocation: input.pickupLocation,
    dropoffLocation: input.dropoffLocation,
    startDate: input.startDate,
    endDate: input.endDate,
    passengers: input.passengers,
    notes: input.notes || undefined,
    quotedAt: new Date(quotedAtMs).toISOString(),
    quotedByUserId: actorUserId,
  };
}

export async function adminCreateQuotePaymentLink(
  actorUserId: string,
  input: z.infer<typeof adminCreateQuotePaymentLinkSchema>,
): Promise<{ checkoutUrl: string; reference: string }> {
  const [inq] = await db
    .select()
    .from(schema.inquiry)
    .where(eq(schema.inquiry.id, input.inquiryId))
    .limit(1);

  if (!inq) throw new Error("Inquiry not found.");

  const emailLower = inq.email.trim().toLowerCase();
  const [matchedUser] = await db
    .select({ id: schema.user.id })
    .from(schema.user)
    .where(eq(sql`lower(${schema.user.email})`, emailLower))
    .limit(1);

  const bookingId = crypto.randomUUID();
  const reference = generateBookingReference();
  const rawToken = deriveGuestAccessToken(bookingId, reference);
  const accessTokenHash = hashAccessToken(rawToken);
  const expiresAt = new Date(Date.now() + 23 * 60 * 60 * 1000);
  const startAt = parseNepalDateTime(input.startDate, "09:00");
  const endAt = parseNepalDateTime(input.endDate, "17:00");

  if (inq.status === "converted") {
    throw new Error(
      "This inquiry has already been converted into a paid booking.",
    );
  }

  const quotation = buildInquiryQuotation(
    actorUserId,
    input,
    inq.quotation?.quotedAt,
  );

  try {
    await db.insert(schema.booking).values({
      id: bookingId,
      reference,
      userId: matchedUser?.id ?? null,
      serviceType: "custom",
      inquiryId: inq.id,
      pickupLocation: input.pickupLocation,
      dropoffLocation: input.dropoffLocation,
      startAt,
      endAt,
      passengers: input.passengers,
      customerName: inq.name,
      customerEmail: emailLower,
      customerPhone: inq.phone ?? "+61000000000",
      notes: inq.message,
      status: "pending_payment",
      paymentMode: "full",
      totalCents: quotation.amountCents,
      depositCents: 0,
      pricingSnapshot: {
        version: 1,
        currency: "AUD",
        lines: buildQuotationPricingLines(quotation),
        adjustments: [],
        totalCents: quotation.amountCents,
        depositCents: 0,
        computedAt: new Date().toISOString(),
        quotedAt: quotation.quotedAt,
      },
      expiresAt,
      accessTokenHash,
    });
  } catch (err) {
    const code =
      (err as { code?: unknown })?.code ??
      (err as { cause?: { code?: unknown } })?.cause?.code;
    if (code === "23505") {
      throw new Error(
        "This inquiry already has an open checkout or a confirmed booking. Expire or cancel it first.",
      );
    }
    throw err;
  }

  const baseUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  let createdSessionId: string | null = null;
  try {
    const session = await getStripeGateway().createCheckoutSession({
      bookingId,
      reference,
      paymentType: "quote",
      customerEmail: inq.email,
      lineItemName: quotation.summaryLabel,
      lineItemDescription: `Agreed custom quote (${reference})`,
      amountCents: quotation.amountCents,
      expiresAt,
      successUrl: buildCheckoutSuccessUrl(reference),
      cancelUrl: `${baseUrl}/booking/cancelled?reference=${encodeURIComponent(reference)}`,
      idempotencyKey: checkoutSessionIdempotencyKey({ bookingId }),
    });
    createdSessionId = session.sessionId;

    const attached = await db.transaction(async (tx) => {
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

      if (updated.length === 0) return false;

      await tx
        .update(schema.inquiry)
        .set({ quotation, status: "quoted" })
        .where(eq(schema.inquiry.id, inq.id));
      return true;
    });

    if (!attached) {
      await getStripeGateway()
        .expireCheckoutSession(session.sessionId)
        .catch(() => undefined);
      throw new Error(
        "This quote checkout was closed before it could open. Please try again.",
      );
    }

    await recordAuditLog({
      actorUserId,
      action: "inquiry.quote_link_created",
      entity: "inquiry",
      entityId: inq.id,
      metadata: {
        bookingId,
        reference,
        amountCents: quotation.amountCents,
        itemsCount: quotation.items?.length ?? 0,
      },
    });

    return { checkoutUrl: session.url, reference };
  } catch (err) {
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
    throw err;
  }
}

/** Emails the customer their secure guest booking link again. */
export async function adminResendBookingLink(
  actorUserId: string,
  bookingId: string,
): Promise<{ sentTo: string }> {
  const [found] = await db
    .select()
    .from(schema.booking)
    .where(eq(schema.booking.id, bookingId))
    .limit(1);
  if (!found) throw new Error("Booking not found.");
  if (found.status === "expired") {
    throw new Error(
      "This booking expired before payment, so there is no link to send.",
    );
  }
  if (!isGuestTokenUsable(found)) {
    throw new Error(
      "The guest link for this booking has expired (more than 90 days after the trip).",
    );
  }

  await sendBookingLinkEmail({
    to: found.customerEmail,
    customerName: found.customerName,
    reference: found.reference,
    secureBookingUrl: buildSecureBookingUrl(
      found.reference,
      deriveGuestAccessToken(found.id, found.reference),
    ),
    customerHasAccount:
      Boolean(found.userId) || (await emailHasAccount(found.customerEmail)),
  });

  await recordAuditLog({
    actorUserId,
    action: "booking.guest_link_resent",
    entity: "booking",
    entityId: found.id,
    metadata: { reference: found.reference },
  });

  return { sentTo: found.customerEmail };
}

export async function adminSendInquiryQuotation(
  actorUserId: string,
  input: z.infer<typeof adminCreateQuotePaymentLinkSchema>,
): Promise<{ quotationUrl: string; inquiryId: string; quotation: InquiryQuotation }> {
  const [inq] = await db
    .select()
    .from(schema.inquiry)
    .where(eq(schema.inquiry.id, input.inquiryId))
    .limit(1);

  if (!inq) throw new Error("Inquiry not found.");

  const [paidBooking] = await db
    .select({ reference: schema.booking.reference })
    .from(schema.booking)
    .where(
      and(
        eq(schema.booking.inquiryId, inq.id),
        inArray(schema.booking.status, ["confirmed", "completed"]),
      ),
    )
    .limit(1);
  if (paidBooking) {
    throw new Error(
      `This enquiry is already paid (booking ${paidBooking.reference}). Cancel that booking before sending a new quotation.`,
    );
  }

  // A checkout the customer opened at the previous price must not stay payable, and the
  // inquiry quotation is only updated inside a transaction once no Stripe checkout remains open.
  const paidWhileRequoting = () =>
    new Error(
      "The customer is paying the current quotation right now. Wait a few minutes for the booking to confirm before sending a new one.",
    );

  let quotation: ReturnType<typeof buildInquiryQuotation> | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    if ((await closeOpenInquiryCheckouts(inq.id)) === "paid_or_processing") {
      throw paidWhileRequoting();
    }

    const result = await db.transaction(async (tx) => {
      const [lockedInq] = await tx
        .select({
          id: schema.inquiry.id,
          quotation: schema.inquiry.quotation,
        })
        .from(schema.inquiry)
        .where(eq(schema.inquiry.id, inq.id))
        .limit(1)
        .for("update");

      if (!lockedInq) throw new Error("Inquiry not found.");

      const activeBookings = await tx
        .select({
          reference: schema.booking.reference,
          status: schema.booking.status,
          stripeCheckoutSessionId: schema.booking.stripeCheckoutSessionId,
        })
        .from(schema.booking)
        .where(
          and(
            eq(schema.booking.inquiryId, inq.id),
            inArray(schema.booking.status, [
              "pending_payment",
              "confirmed",
              "completed",
            ]),
          ),
        );

      const paid = activeBookings.find(
        (b) => b.status === "confirmed" || b.status === "completed",
      );
      if (paid) {
        throw new Error(
          `This enquiry is already paid (booking ${paid.reference}). Cancel that booking before sending a new quotation.`,
        );
      }

      // A customer checkout just finished creating a Stripe session after our close pass:
      // abort without mutating the inquiry so the next iteration checks/closes it in Stripe.
      if (activeBookings.some((b) => b.stripeCheckoutSessionId !== null)) {
        return null;
      }

      // Expire any mid-flight holds whose Stripe session ID is not attached yet; the checkout
      // handler checks status === 'pending_payment' and expires its Stripe session before returning.
      if (activeBookings.length > 0) {
        await tx
          .update(schema.booking)
          .set({ status: "expired", expiresAt: null })
          .where(
            and(
              eq(schema.booking.inquiryId, inq.id),
              eq(schema.booking.status, "pending_payment"),
            ),
          );
      }

      const nextQuotation = buildInquiryQuotation(
        actorUserId,
        input,
        lockedInq.quotation?.quotedAt,
      );
      await tx
        .update(schema.inquiry)
        .set({
          quotation: nextQuotation,
          status: "quoted",
        })
        .where(eq(schema.inquiry.id, inq.id));

      return nextQuotation;
    });

    if (result) {
      quotation = result;
      break;
    }
    if (attempt === 1) throw paidWhileRequoting();
  }

  if (!quotation) throw paidWhileRequoting();

  const quotationUrl = buildGuestQuoteUrl(inq.id);

  try {
    await sendInquiryQuotationEmail({
      inquiryId: inq.id,
      customerName: inq.name,
      customerEmail: inq.email,
      summaryLabel: quotation.summaryLabel,
      items: quotation.items,
      amountCents: quotation.amountCents,
      pickupLocation: quotation.pickupLocation,
      dropoffLocation: quotation.dropoffLocation,
      startDate: quotation.startDate,
      endDate: quotation.endDate,
      passengers: quotation.passengers,
      notes: quotation.notes,
      quotedAt: quotation.quotedAt,
      validDays: QUOTATION_VALID_DAYS,
      quotationUrl,
    });
  } catch (err) {
    console.error("[quotation-email] Failed to send quotation email:", err);
  }

  await recordAuditLog({
    actorUserId,
    action: "inquiry.quotation_sent",
    entity: "inquiry",
    entityId: inq.id,
    metadata: {
      amountCents: quotation.amountCents,
      summaryLabel: quotation.summaryLabel,
      itemsCount: quotation.items?.length ?? 0,
    },
  });

  return { quotationUrl, inquiryId: inq.id, quotation };
}

export type AdminQuotationFilters = {
  status?: "quoted" | "converted" | "closed";
  q?: string;
  page?: number;
  pageSize?: number;
};

export async function adminCreateDirectQuotation(
  actorUserId: string,
  input: z.infer<typeof adminCreateDirectQuotationSchema>,
): Promise<{
  inquiryId: string;
  quotationUrl: string;
  quotation: InquiryQuotation;
  emailSent: boolean;
  createdAt: string;
}> {
  const items = input.items.map((item) => ({
    name: item.name,
    priceCents: item.priceCents,
  }));
  const amountCents = calculateQuotationTotalCents(items);
  const quotation: InquiryQuotation = {
    amountCents,
    currency: "AUD",
    summaryLabel: input.summaryLabel,
    items,
    pickupLocation: input.pickupLocation,
    dropoffLocation: input.dropoffLocation,
    startDate: input.startDate,
    endDate: input.endDate,
    passengers: input.passengers,
    notes: input.notes || undefined,
    quotedAt: new Date().toISOString(),
    quotedByUserId: actorUserId,
  };

  const messageLines = [
    "Direct quotation (phone/manual entry)",
    `Service: ${quotation.summaryLabel}`,
    `Route: ${quotation.pickupLocation} → ${quotation.dropoffLocation}`,
    `Dates: ${quotation.startDate} to ${quotation.endDate}`,
    `Passengers: ${quotation.passengers}`,
    quotation.notes ? `Notes: ${quotation.notes}` : null,
  ].filter((line): line is string => line !== null);

  const [created] = await db
    .insert(schema.inquiry)
    .values({
      type: "quote",
      metadata: null,
      name: input.customerName,
      email: input.customerEmail,
      phone: input.customerPhone ?? null,
      message: messageLines.join("\n"),
      quotation,
      status: "quoted",
      adminNotes: input.adminNotes ?? null,
      assignedToUserId: actorUserId,
    })
    .returning({
      id: schema.inquiry.id,
      createdAt: schema.inquiry.createdAt,
    });

  const quotationUrl = buildGuestQuoteUrl(created.id);

  let emailSent = false;
  try {
    await sendInquiryQuotationEmail({
      inquiryId: created.id,
      customerName: input.customerName,
      customerEmail: input.customerEmail,
      summaryLabel: quotation.summaryLabel,
      items: quotation.items,
      amountCents: quotation.amountCents,
      pickupLocation: quotation.pickupLocation,
      dropoffLocation: quotation.dropoffLocation,
      startDate: quotation.startDate,
      endDate: quotation.endDate,
      passengers: quotation.passengers,
      notes: quotation.notes,
      quotedAt: quotation.quotedAt,
      validDays: QUOTATION_VALID_DAYS,
      quotationUrl,
    });
    emailSent = true;
  } catch (err) {
    console.error("[direct-quotation-email] Failed to send quotation email:", err);
  }

  await recordAuditLog({
    actorUserId,
    action: "inquiry.direct_quotation_created",
    entity: "inquiry",
    entityId: created.id,
    metadata: {
      amountCents: quotation.amountCents,
      itemsCount: quotation.items?.length ?? 0,
      summaryLabel: quotation.summaryLabel,
      customerEmail: input.customerEmail,
      emailSent,
    },
  });

  return {
    inquiryId: created.id,
    quotationUrl,
    quotation,
    emailSent,
    createdAt: created.createdAt.toISOString(),
  };
}

export async function listQuotationsAdminPaginated(
  filters: AdminQuotationFilters = {},
) {
  const pageSize = Math.min(Math.max(filters.pageSize ?? 25, 10), 50);
  const requestedPage = Math.max(filters.page ?? 1, 1);

  const baseConditions: SQL[] = [isNotNull(schema.inquiry.quotation)];
  if (filters.q) {
    const pattern = `%${filters.q}%`;
    baseConditions.push(
      or(
        ilike(schema.inquiry.name, pattern),
        ilike(schema.inquiry.email, pattern),
        ilike(schema.inquiry.phone, pattern),
        ilike(schema.inquiry.message, pattern),
        ilike(schema.inquiry.adminNotes, pattern),
      )!,
    );
  }

  const fullConditions: SQL[] = [...baseConditions];
  if (filters.status) {
    fullConditions.push(eq(schema.inquiry.status, filters.status));
  }

  const countWhere = and(...baseConditions);
  const fullWhere = and(...fullConditions);

  const fetchPage = (pageNumber: number) =>
    db
      .select()
      .from(schema.inquiry)
      .where(fullWhere)
      .orderBy(desc(schema.inquiry.updatedAt), desc(schema.inquiry.createdAt))
      .limit(pageSize)
      .offset((pageNumber - 1) * pageSize);

  const [statusGroupRows, requestedItems] = await Promise.all([
    db
      .select({
        status: schema.inquiry.status,
        count: sql<number>`count(*)::int`,
      })
      .from(schema.inquiry)
      .where(countWhere)
      .groupBy(schema.inquiry.status),
    fetchPage(requestedPage),
  ]);

  const statusCounts: { quoted: number; converted: number; closed: number } = {
    quoted: 0,
    converted: 0,
    closed: 0,
  };
  let allCount = 0;
  for (const row of statusGroupRows) {
    const count = Number(row.count);
    allCount += count;
    if (
      row.status === "quoted" ||
      row.status === "converted" ||
      row.status === "closed"
    ) {
      statusCounts[row.status] = count;
    }
  }

  const totalCount = filters.status ? statusCounts[filters.status] : allCount;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const page = Math.min(requestedPage, totalPages);
  const rawItems =
    page === requestedPage ? requestedItems : await fetchPage(page);

  const ids = rawItems.map((item) => item.id);
  const bookingByInquiryId = new Map<string, string>();
  if (ids.length > 0) {
    const paidBookings = await db
      .select({
        inquiryId: schema.booking.inquiryId,
        reference: schema.booking.reference,
      })
      .from(schema.booking)
      .where(
        and(
          inArray(schema.booking.inquiryId, ids),
          inArray(schema.booking.status, ["confirmed", "completed"]),
        ),
      )
      .orderBy(desc(schema.booking.createdAt));

    for (const row of paidBookings) {
      if (row.inquiryId && !bookingByInquiryId.has(row.inquiryId)) {
        bookingByInquiryId.set(row.inquiryId, row.reference);
      }
    }
  }

  const items = rawItems.map((item) => ({
    ...item,
    bookingReference: bookingByInquiryId.get(item.id) ?? null,
  }));

  return {
    items,
    totalCount,
    allCount,
    page,
    pageSize,
    totalPages,
    statusCounts,
  };
}

export async function listCmsAdmin() {
  const [faqs, guides] = await Promise.all([
    db.select().from(schema.faq).orderBy(asc(schema.faq.sortOrder)),
    db
      .select()
      .from(schema.guidePost)
      .orderBy(desc(schema.guidePost.updatedAt)),
  ]);
  return { faqs, guides };
}

export async function adminUpsertFaq(
  actorUserId: string,
  input: z.infer<typeof adminFaqInputSchema>,
) {
  if (input.id) {
    await db
      .update(schema.faq)
      .set({
        question: input.question,
        answer: input.answer,
        category: input.category,
        sortOrder: input.sortOrder,
        isPublished: input.isPublished,
      })
      .where(eq(schema.faq.id, input.id));
    await recordAuditLog({
      actorUserId,
      action: "faq.update",
      entity: "faq",
      entityId: input.id,
    });
    return;
  }

  const [created] = await db
    .insert(schema.faq)
    .values({
      question: input.question,
      answer: input.answer,
      category: input.category,
      sortOrder: input.sortOrder,
      isPublished: input.isPublished,
    })
    .returning({ id: schema.faq.id });
  await recordAuditLog({
    actorUserId,
    action: "faq.create",
    entity: "faq",
    entityId: created.id,
  });
}

export async function adminUpsertGuide(
  actorUserId: string,
  input: z.infer<typeof adminGuideInputSchema>,
) {
  const tags = (input.tagsText ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const publishedAt = input.status === "published" ? new Date() : null;
  // An empty upload field clears the cover, so the public page falls back to a topic photo.
  const coverImage = input.coverImageUrl
    ? { url: input.coverImageUrl, alt: input.coverImageAlt || input.title }
    : null;

  if (input.id) {
    await db
      .update(schema.guidePost)
      .set({
        slug: input.slug,
        title: input.title,
        excerpt: input.excerpt,
        body: input.body,
        coverImage,
        tags,
        status: input.status,
        ...(publishedAt ? { publishedAt } : {}),
      })
      .where(eq(schema.guidePost.id, input.id));
    await recordAuditLog({
      actorUserId,
      action: "guide_post.update",
      entity: "guide_post",
      entityId: input.id,
      metadata: { slug: input.slug, status: input.status },
    });
    return;
  }

  const [created] = await db
    .insert(schema.guidePost)
    .values({
      slug: input.slug,
      title: input.title,
      excerpt: input.excerpt,
      body: input.body,
      coverImage,
      tags,
      status: input.status,
      publishedAt,
      authorUserId: actorUserId,
    })
    .returning({ id: schema.guidePost.id });
  await recordAuditLog({
    actorUserId,
    action: "guide_post.create",
    entity: "guide_post",
    entityId: created.id,
    metadata: { slug: input.slug, status: input.status },
  });
}

export async function listUsersAdmin() {
  return db
    .select({
      id: schema.user.id,
      name: schema.user.name,
      email: schema.user.email,
      role: schema.user.role,
      emailVerified: schema.user.emailVerified,
      banned: schema.user.banned,
      createdAt: schema.user.createdAt,
    })
    .from(schema.user)
    .orderBy(desc(schema.user.createdAt))
    .limit(100);
}

export async function adminUpdateUserRole(
  actorUserId: string,
  targetUserId: string,
  role: UserRole,
) {
  if (actorUserId === targetUserId && role !== "admin") {
    throw new Error("You cannot remove your own admin role.");
  }
  await db
    .update(schema.user)
    .set({ role })
    .where(eq(schema.user.id, targetUserId));
  await recordAuditLog({
    actorUserId,
    action: "user.role_change",
    entity: "user",
    entityId: targetUserId,
    metadata: { role },
  });
}

export async function adminUpdateSiteSettings(
  actorUserId: string,
  input: z.infer<typeof adminSiteSettingsSchema>,
) {
  await db
    .insert(schema.siteSetting)
    .values({ id: 1, ...input, updatedByUserId: actorUserId })
    .onConflictDoUpdate({
      target: schema.siteSetting.id,
      set: { ...input, updatedByUserId: actorUserId },
    });

  await recordAuditLog({
    actorUserId,
    action: "settings.update",
    entity: "site_setting",
    entityId: "1",
    metadata: {
      paymentMode: input.paymentMode,
      depositPercent: input.depositPercent,
      freeCancellationHours: input.freeCancellationHours,
    },
  });
}

function clampPage(
  requestedPage: number | undefined,
  totalCount: number,
  pageSize: number,
) {
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const page = Math.min(Math.max(requestedPage ?? 1, 1), totalPages);
  return { page, totalPages, offset: (page - 1) * pageSize };
}

export async function listAdminBookingsPaginated(
  filters: {
    status?: BookingStatus;
    serviceType?: ServiceType;
    q?: string;
    page?: number;
    pageSize?: number;
  } = {},
) {
  const pageSize = Math.min(Math.max(filters.pageSize ?? 20, 10), 50);
  const conditions: SQL[] = [];
  if (filters.status)
    conditions.push(eq(schema.booking.status, filters.status));
  if (filters.serviceType)
    conditions.push(eq(schema.booking.serviceType, filters.serviceType));
  if (filters.q) {
    const pattern = `%${filters.q}%`;
    conditions.push(
      or(
        ilike(schema.booking.reference, pattern),
        ilike(schema.booking.customerName, pattern),
        ilike(schema.booking.customerEmail, pattern),
        ilike(schema.booking.pickupLocation, pattern),
        ilike(schema.booking.dropoffLocation, pattern),
      )!,
    );
  }
  const where = conditions.length > 0 ? and(...conditions) : undefined;
  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.booking)
    .where(where);
  const totalCount = Number(countRow?.count ?? 0);
  const { page, totalPages, offset } = clampPage(
    filters.page,
    totalCount,
    pageSize,
  );

  const rows = await db.query.booking.findMany({
    where,
    orderBy: [desc(schema.booking.createdAt)],
    limit: pageSize,
    offset,
    with: {
      vehicle: { columns: { name: true, slug: true, category: true } },
      tour: { columns: { title: true, slug: true, durationDays: true } },
      payments: { orderBy: [desc(schema.payment.createdAt)] },
    },
  });

  // "Account" means the customer can sign in to manage the booking: it was made while
  // signed in, or its email belongs to an account (bookings are matched by email).
  const emailsWithAccounts = await findEmailsWithAccounts(
    rows.filter((b) => !b.userId).map((b) => b.customerEmail),
  );
  const items = rows.map((b) => ({
    ...b,
    hasAccount:
      Boolean(b.userId) ||
      emailsWithAccounts.has(b.customerEmail.trim().toLowerCase()),
  }));

  return { items, totalCount, page, pageSize, totalPages };
}

export async function listAdminVehiclesPaginated(
  filters: {
    category?: VehicleCategory;
    driverMode?: VehicleDriverMode;
    active?: "all" | "active" | "hidden";
    q?: string;
    page?: number;
    pageSize?: number;
  } = {},
) {
  const pageSize = Math.min(Math.max(filters.pageSize ?? 20, 10), 50);
  const conditions: SQL[] = [];
  if (filters.category)
    conditions.push(eq(schema.vehicle.category, filters.category));
  if (filters.driverMode)
    conditions.push(eq(schema.vehicle.driverMode, filters.driverMode));
  if (filters.active === "active")
    conditions.push(eq(schema.vehicle.isActive, true));
  if (filters.active === "hidden")
    conditions.push(eq(schema.vehicle.isActive, false));
  if (filters.q) {
    const pattern = `%${filters.q}%`;
    conditions.push(
      or(
        ilike(schema.vehicle.name, pattern),
        ilike(schema.vehicle.slug, pattern),
        ilike(schema.vehicle.description, pattern),
      )!,
    );
  }
  const where = conditions.length > 0 ? and(...conditions) : undefined;
  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.vehicle)
    .where(where);
  const totalCount = Number(countRow?.count ?? 0);
  const { page, totalPages, offset } = clampPage(
    filters.page,
    totalCount,
    pageSize,
  );

  const items = await db
    .select()
    .from(schema.vehicle)
    .where(where)
    .orderBy(asc(schema.vehicle.sortOrder), asc(schema.vehicle.name))
    .limit(pageSize)
    .offset(offset);

  return { items, totalCount, page, pageSize, totalPages };
}

export async function listAdminToursPaginated(
  filters: {
    vehicleType?: VehicleCategory;
    mode?: "all" | "instant" | "quote";
    q?: string;
    page?: number;
    pageSize?: number;
  } = {},
) {
  const pageSize = Math.min(Math.max(filters.pageSize ?? 20, 10), 50);
  const conditions: SQL[] = [];
  if (filters.vehicleType)
    conditions.push(eq(schema.tour.vehicleType, filters.vehicleType));
  if (filters.mode === "instant")
    conditions.push(eq(schema.tour.requiresQuote, false));
  if (filters.mode === "quote")
    conditions.push(eq(schema.tour.requiresQuote, true));
  if (filters.q) {
    const pattern = `%${filters.q}%`;
    conditions.push(
      or(
        ilike(schema.tour.title, pattern),
        ilike(schema.tour.slug, pattern),
        ilike(schema.tour.summary, pattern),
      )!,
    );
  }
  const where = conditions.length > 0 ? and(...conditions) : undefined;
  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.tour)
    .where(where);
  const totalCount = Number(countRow?.count ?? 0);
  const { page, totalPages, offset } = clampPage(
    filters.page,
    totalCount,
    pageSize,
  );

  const items = await db
    .select()
    .from(schema.tour)
    .where(where)
    .orderBy(asc(schema.tour.sortOrder), asc(schema.tour.title))
    .limit(pageSize)
    .offset(offset);

  return { items, totalCount, page, pageSize, totalPages };
}

export async function listAdminTransfersPaginated(
  filters: {
    vehicleCategory?: VehicleCategory;
    kind?: "airport" | "area";
    ratePage?: number;
    zonePage?: number;
    pageSize?: number;
  } = {},
) {
  const pageSize = Math.min(Math.max(filters.pageSize ?? 20, 10), 50);
  const rateWhere = filters.vehicleCategory
    ? eq(schema.transferRate.vehicleCategory, filters.vehicleCategory)
    : undefined;

  // Zones are a small table that is loaded in full anyway (airport/area pickers and rate
  // labels), so the zone count and zone page are derived in memory instead of re-queried.
  const [allZones, [rateCountRow]] = await Promise.all([
    db
      .select()
      .from(schema.transferZone)
      .orderBy(
        asc(schema.transferZone.kind),
        asc(schema.transferZone.sortOrder),
        asc(schema.transferZone.name),
      ),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.transferRate)
      .where(rateWhere),
  ]);

  const zoneById = new Map(allZones.map((z) => [z.id, z]));
  const filteredZones = filters.kind
    ? allZones.filter((z) => z.kind === filters.kind)
    : allZones;

  const rateTotal = Number(rateCountRow?.count ?? 0);
  const zoneTotal = filteredZones.length;
  const ratePaging = clampPage(filters.ratePage, rateTotal, pageSize);
  const zonePaging = clampPage(filters.zonePage, zoneTotal, pageSize);
  const pagedZones = filteredZones.slice(
    zonePaging.offset,
    zonePaging.offset + pageSize,
  );

  const rawRates = await db
    .select()
    .from(schema.transferRate)
    .where(rateWhere)
    .orderBy(asc(schema.transferRate.priceCents))
    .limit(pageSize)
    .offset(ratePaging.offset);

  const rates = rawRates.map((rate) => ({
    ...rate,
    airportZone: zoneById.get(rate.airportZoneId) ?? null,
    destinationZone: zoneById.get(rate.destinationZoneId) ?? null,
  }));

  return {
    airports: allZones.filter((z) => z.kind === "airport"),
    areas: allZones.filter((z) => z.kind === "area"),
    rates,
    rateTotal,
    ratePage: ratePaging.page,
    rateTotalPages: ratePaging.totalPages,
    zones: pagedZones,
    zoneTotal,
    zonePage: zonePaging.page,
    zoneTotalPages: zonePaging.totalPages,
    pageSize,
  };
}

export async function listAdminPricingRulesPaginated(
  filters: {
    scope?: PricingRuleScope;
    q?: string;
    page?: number;
    pageSize?: number;
  } = {},
) {
  const pageSize = Math.min(Math.max(filters.pageSize ?? 20, 10), 50);
  const conditions: SQL[] = [];
  if (filters.scope)
    conditions.push(eq(schema.pricingRule.scope, filters.scope));
  if (filters.q)
    conditions.push(ilike(schema.pricingRule.name, `%${filters.q}%`));
  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.pricingRule)
    .where(where);
  const totalCount = Number(countRow?.count ?? 0);
  const { page, totalPages, offset } = clampPage(
    filters.page,
    totalCount,
    pageSize,
  );

  const items = await db
    .select()
    .from(schema.pricingRule)
    .where(where)
    .orderBy(
      desc(schema.pricingRule.priority),
      asc(schema.pricingRule.startsOn),
    )
    .limit(pageSize)
    .offset(offset);

  return { items, totalCount, page, pageSize, totalPages };
}

export async function listAdminCmsPaginated(
  filters: {
    q?: string;
    status?: GuidePostStatus;
    faqPage?: number;
    guidePage?: number;
    pageSize?: number;
  } = {},
) {
  const pageSize = Math.min(Math.max(filters.pageSize ?? 15, 10), 50);

  const faqConds: SQL[] = [];
  if (filters.q) {
    const p = `%${filters.q}%`;
    faqConds.push(
      or(
        ilike(schema.faq.question, p),
        ilike(schema.faq.answer, p),
        ilike(schema.faq.category, p),
      )!,
    );
  }
  const faqWhere = faqConds.length > 0 ? and(...faqConds) : undefined;

  const guideConds: SQL[] = [];
  if (filters.status)
    guideConds.push(eq(schema.guidePost.status, filters.status));
  if (filters.q) {
    const p = `%${filters.q}%`;
    guideConds.push(
      or(
        ilike(schema.guidePost.title, p),
        ilike(schema.guidePost.slug, p),
        ilike(schema.guidePost.excerpt, p),
      )!,
    );
  }
  const guideWhere = guideConds.length > 0 ? and(...guideConds) : undefined;

  const [[faqCountRow], [guideCountRow]] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.faq)
      .where(faqWhere),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.guidePost)
      .where(guideWhere),
  ]);

  const faqTotal = Number(faqCountRow?.count ?? 0);
  const guideTotal = Number(guideCountRow?.count ?? 0);
  const faqPaging = clampPage(filters.faqPage, faqTotal, pageSize);
  const guidePaging = clampPage(filters.guidePage, guideTotal, pageSize);

  const [faqs, guides] = await Promise.all([
    db
      .select()
      .from(schema.faq)
      .where(faqWhere)
      .orderBy(asc(schema.faq.sortOrder), asc(schema.faq.question))
      .limit(pageSize)
      .offset(faqPaging.offset),
    db
      .select()
      .from(schema.guidePost)
      .where(guideWhere)
      .orderBy(desc(schema.guidePost.updatedAt))
      .limit(pageSize)
      .offset(guidePaging.offset),
  ]);

  return {
    faqs,
    faqTotal,
    faqPage: faqPaging.page,
    faqTotalPages: faqPaging.totalPages,
    guides,
    guideTotal,
    guidePage: guidePaging.page,
    guideTotalPages: guidePaging.totalPages,
    pageSize,
  };
}

export async function listAdminUsersPaginated(
  filters: {
    role?: UserRole;
    q?: string;
    page?: number;
    pageSize?: number;
  } = {},
) {
  const pageSize = Math.min(Math.max(filters.pageSize ?? 25, 10), 50);
  const conditions: SQL[] = [];
  if (filters.role) conditions.push(eq(schema.user.role, filters.role));
  if (filters.q) {
    const p = `%${filters.q}%`;
    conditions.push(
      or(ilike(schema.user.name, p), ilike(schema.user.email, p))!,
    );
  }
  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.user)
    .where(where);
  const totalCount = Number(countRow?.count ?? 0);
  const { page, totalPages, offset } = clampPage(
    filters.page,
    totalCount,
    pageSize,
  );

  const items = await db
    .select({
      id: schema.user.id,
      name: schema.user.name,
      email: schema.user.email,
      emailVerified: schema.user.emailVerified,
      role: schema.user.role,
      createdAt: schema.user.createdAt,
    })
    .from(schema.user)
    .where(where)
    .orderBy(desc(schema.user.createdAt))
    .limit(pageSize)
    .offset(offset);

  return { items, totalCount, page, pageSize, totalPages };
}
