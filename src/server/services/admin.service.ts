import "server-only";
import crypto from "node:crypto";
import { and, asc, desc, eq, gte, ilike, inArray, lt, or, sql, type SQL } from "drizzle-orm";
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
} from "@/lib/constants";
import { formatAud } from "@/lib/formatters";
import { parseNepalDateTime, toNepalDateString } from "@/lib/nepal-time";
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
} from "@/server/services/booking.service";
import type {
  adminCreateQuotePaymentLinkSchema,
  adminFaqInputSchema,
  adminGuideInputSchema,
  adminPricingRuleInputSchema,
  adminSiteSettingsSchema,
  adminTourInputSchema,
  adminTransferRateInputSchema,
  adminTransferZoneInputSchema,
  adminVehicleInputSchema,
} from "@/server/validators/admin";
import type { z } from "zod";

export async function getAdminDashboardStats() {
  const now = new Date();
  const todayNepal = toNepalDateString(now);
  const todayStart = parseNepalDateTime(todayNepal, "00:00");
  const todayEnd = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const [todaysPickups, recentBookings, revenueRow, openInquiriesRow, activePendingRow] =
    await Promise.all([
      db.query.booking.findMany({
        where: and(
          inArray(schema.booking.status, ["confirmed", "pending_payment"]),
          gte(schema.booking.startAt, todayStart),
          lt(schema.booking.startAt, todayEnd),
        ),
        orderBy: [asc(schema.booking.startAt)],
        with: { vehicle: { columns: { name: true } }, tour: { columns: { title: true } } },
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

  const rev = revenueRow[0] ?? { paidCents: 0, refundedCents: 0, confirmedCount: 0 };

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

export async function listAdminBookings(filters?: { status?: BookingStatus; q?: string }) {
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

  if (existing.inquiryId && (params.status === "confirmed" || params.status === "completed")) {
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
  amountCents?: number;
  reason: string;
}) {
  const [existing] = await db
    .select()
    .from(schema.booking)
    .where(eq(schema.booking.id, params.bookingId))
    .limit(1);

  if (!existing) throw new Error("Booking not found.");
  if (!existing.stripePaymentIntentId) {
    throw new Error("Booking has no recorded Stripe PaymentIntent to refund.");
  }

  const remainingRefundable = existing.amountPaidCents - existing.amountRefundedCents;
  if (remainingRefundable <= 0) {
    throw new Error("Booking has already been fully refunded.");
  }

  const refundAmount = params.amountCents ?? remainingRefundable;
  if (refundAmount > remainingRefundable) {
    throw new Error(`Maximum refundable amount is ${remainingRefundable} cents.`);
  }

  const stripeRefund = await getStripeGateway().createRefund({
    paymentIntentId: existing.stripePaymentIntentId,
    amountCents: refundAmount,
    reason: "requested_by_customer",
    metadata: {
      bookingId: existing.id,
      reference: existing.reference,
      actorUserId: params.actorUserId,
    },
  });

  const newRefundedTotal = existing.amountRefundedCents + stripeRefund.amountCents;
  const fullyRefunded = newRefundedTotal >= existing.amountPaidCents;

  await db
    .update(schema.booking)
    .set({
      amountRefundedCents: newRefundedTotal,
      status: fullyRefunded ? "refunded" : existing.status,
    })
    .where(eq(schema.booking.id, existing.id));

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

  // Cancel any existing open payment request for this booking
  await db
    .update(schema.paymentRequest)
    .set({ status: "cancelled" })
    .where(
      and(
        eq(schema.paymentRequest.bookingId, existing.id),
        eq(schema.paymentRequest.status, "open"),
      ),
    );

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
    metadata: { reference: existing.reference, amountCents: balanceCents, requestId },
  });

  return { checkoutUrl: session.url, amountCents: balanceCents };
}

export async function getFleetCalendarData(days = 14) {
  const todayNepal = toNepalDateString(new Date());
  const windowStart = parseNepalDateTime(todayNepal, "00:00");
  const windowEnd = new Date(windowStart.getTime() + days * 24 * 60 * 60 * 1000);

  const [vehicles, activeBookings] = await Promise.all([
    db.select().from(schema.vehicle).orderBy(asc(schema.vehicle.sortOrder), asc(schema.vehicle.name)),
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
    dateColumns.push(toNepalDateString(new Date(windowStart.getTime() + i * 24 * 60 * 60 * 1000)));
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
  const images = input.imageUrl ? [{ url: input.imageUrl, alt: input.name }] : [];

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
        ...(images.length > 0 ? { images } : {}),
        features,
        isActive: input.isActive,
        sortOrder: input.sortOrder,
      })
      .where(eq(schema.vehicle.id, input.id));

    await recordAuditLog({
      actorUserId,
      action: "vehicle.update",
      entity: "vehicle",
      entityId: input.id,
      metadata: { slug: input.slug, dailyPriceCents: input.dailyPriceCents, isActive: input.isActive },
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
      images:
        images.length > 0
          ? images
          : [{ url: "/images/placeholders/compact-city-sedan.svg", alt: input.name }],
      features,
      isActive: input.isActive,
      sortOrder: input.sortOrder,
    })
    .returning({ id: schema.vehicle.id });

  await recordAuditLog({
    actorUserId,
    action: "vehicle.create",
    entity: "vehicle",
    entityId: created.id,
    metadata: { slug: input.slug, dailyPriceCents: input.dailyPriceCents },
  });
}

export async function listAllToursAdmin() {
  return db.select().from(schema.tour).orderBy(asc(schema.tour.sortOrder), asc(schema.tour.title));
}

export async function adminUpsertTour(
  actorUserId: string,
  input: z.infer<typeof adminTourInputSchema>,
) {
  const tags = (input.tagsText ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const images = input.imageUrl ? [{ url: input.imageUrl, alt: input.title }] : [];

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
      metadata: { slug: input.slug, basePriceCents: input.basePriceCents, isActive: input.isActive },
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
      images:
        images.length > 0
          ? images
          : [{ url: "/images/placeholders/tour-pokhara-foothills.svg", alt: input.title }],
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
    metadata: { slug: input.slug, basePriceCents: input.basePriceCents, addonsCount: input.addons.length },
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
      .orderBy(asc(schema.transferZone.kind), asc(schema.transferZone.sortOrder), asc(schema.transferZone.name)),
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
        airportCode: input.kind === "airport" ? input.airportCode ?? null : null,
        isActive: input.isActive,
        sortOrder: input.sortOrder,
      })
      .where(eq(schema.transferZone.id, input.id));

    await recordAuditLog({
      actorUserId,
      action: "transfer_zone.update",
      entity: "transfer_zone",
      entityId: input.id,
      metadata: { slug: input.slug, kind: input.kind, isActive: input.isActive },
    });
    return;
  }

  const [upserted] = await db
    .insert(schema.transferZone)
    .values({
      slug: input.slug,
      name: input.name,
      kind: input.kind,
      airportCode: input.kind === "airport" ? input.airportCode ?? null : null,
      isActive: input.isActive,
      sortOrder: input.sortOrder,
    })
    .onConflictDoUpdate({
      target: schema.transferZone.slug,
      set: {
        name: input.name,
        kind: input.kind,
        airportCode: input.kind === "airport" ? input.airportCode ?? null : null,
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
  const [upserted] = await db
    .insert(schema.transferRate)
    .values({
      airportZoneId: input.airportZoneId,
      destinationZoneId: input.destinationZoneId,
      vehicleCategory: input.vehicleCategory,
      priceCents,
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
    },
  });
}

export async function adminDeleteTransferRate(actorUserId: string, rateId: string) {
  await db.delete(schema.transferRate).where(eq(schema.transferRate.id, rateId));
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
    .orderBy(desc(schema.pricingRule.priority), asc(schema.pricingRule.startsOn));
}

export async function adminCreatePricingRule(
  actorUserId: string,
  input: z.infer<typeof adminPricingRuleInputSchema>,
) {
  const values = {
    name: input.name,
    scope: input.scope,
    serviceType: input.scope === "service_type" ? input.serviceType ?? null : null,
    vehicleCategory: input.scope === "vehicle_category" ? input.vehicleCategory ?? null : null,
    vehicleId: input.scope === "vehicle" ? input.vehicleId ?? null : null,
    tourId: input.scope === "tour" ? input.tourId ?? null : null,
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
      metadata: { name: input.name, scope: input.scope, adjustmentValue: input.adjustmentValue },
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
    metadata: { name: input.name, scope: input.scope, adjustmentValue: input.adjustmentValue },
  });
}

export async function adminDeletePricingRule(actorUserId: string, ruleId: string) {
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

function buildInquiryWhereConditions(normalized: AdminInquiryFilters, includeStatus = true): SQL[] {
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

export async function listInquiriesAdminPaginated(filters: AdminInquiryFilters = {}) {
  const pageSize = Math.min(Math.max(filters.pageSize ?? 25, 10), 50);
  const requestedPage = Math.max(filters.page ?? 1, 1);

  const fullConditions = buildInquiryWhereConditions(filters, true);
  const countConditions = buildInquiryWhereConditions(filters, false);
  const fullWhere = fullConditions.length > 0 ? and(...fullConditions) : undefined;
  const countWhere = countConditions.length > 0 ? and(...countConditions) : undefined;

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
    metadata: { status, ...(adminNotes !== undefined ? { hasAdminNotes: Boolean(adminNotes) } : {}) },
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
    throw new Error("This inquiry has already been converted into a paid booking.");
  }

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
      totalCents: input.amountCents,
      depositCents: 0,
      pricingSnapshot: {
        version: 1,
        currency: "AUD",
        lines: [
          {
            label: input.summaryLabel,
            quantity: 1,
            unitCents: input.amountCents,
            totalCents: input.amountCents,
          },
        ],
        adjustments: [],
        totalCents: input.amountCents,
        depositCents: 0,
        computedAt: new Date().toISOString(),
      },
      expiresAt,
      accessTokenHash,
    });
  } catch (err) {
    const code =
      (err as { code?: unknown })?.code ?? (err as { cause?: { code?: unknown } })?.cause?.code;
    if (code === "23505") {
      throw new Error(
        "This inquiry already has an open checkout or a confirmed booking. Expire or cancel it first.",
      );
    }
    throw err;
  }

  const baseUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const session = await getStripeGateway().createCheckoutSession({
    bookingId,
    reference,
    paymentType: "quote",
    customerEmail: inq.email,
    lineItemName: input.summaryLabel,
    lineItemDescription: `Agreed custom quote (${reference})`,
    amountCents: input.amountCents,
    expiresAt,
    successUrl: buildCheckoutSuccessUrl(reference),
    cancelUrl: `${baseUrl}/booking/cancelled?reference=${encodeURIComponent(reference)}`,
  });

  await db
    .update(schema.booking)
    .set({ stripeCheckoutSessionId: session.sessionId })
    .where(eq(schema.booking.id, bookingId));

  await db
    .update(schema.inquiry)
    .set({ status: "quoted" })
    .where(eq(schema.inquiry.id, inq.id));

  await recordAuditLog({
    actorUserId,
    action: "inquiry.quote_link_created",
    entity: "inquiry",
    entityId: inq.id,
    metadata: { bookingId, reference, amountCents: input.amountCents },
  });

  return { checkoutUrl: session.url, reference };
}

export async function adminSendInquiryQuotation(
  actorUserId: string,
  input: z.infer<typeof adminCreateQuotePaymentLinkSchema>,
): Promise<{ quotationUrl: string; inquiryId: string }> {
  const [inq] = await db
    .select()
    .from(schema.inquiry)
    .where(eq(schema.inquiry.id, input.inquiryId))
    .limit(1);

  if (!inq) throw new Error("Inquiry not found.");

  const quotation = {
    amountCents: input.amountCents,
    currency: "AUD" as const,
    summaryLabel: input.summaryLabel,
    pickupLocation: input.pickupLocation,
    dropoffLocation: input.dropoffLocation,
    startDate: input.startDate,
    endDate: input.endDate,
    passengers: input.passengers,
    notes: input.notes || undefined,
    quotedAt: new Date().toISOString(),
    quotedByUserId: actorUserId,
  };

  await db
    .update(schema.inquiry)
    .set({
      quotation,
      status: "quoted",
    })
    .where(eq(schema.inquiry.id, inq.id));

  const baseUrl = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const quotationUrl = `${baseUrl}/account/inquiries/${inq.id}`;

  try {
    const emailText = [
      `Hi ${inq.name},`,
      "",
      `Your quotation from Himalaya Wheels is ready:`,
      `Service: ${quotation.summaryLabel}`,
      `Total: ${formatAud(quotation.amountCents)}`,
      `Route: ${quotation.pickupLocation} → ${quotation.dropoffLocation}`,
      `Dates: ${quotation.startDate} to ${quotation.endDate} (${quotation.passengers} passenger(s))`,
      quotation.notes ? `Notes: ${quotation.notes}` : null,
      "",
      `View your quotation and proceed to checkout in your account:`,
      quotationUrl,
      "",
      `Please sign in (or create an account) using ${inq.email} to review the full quotation and pay securely online.`,
    ]
      .filter((line) => line !== null)
      .join("\n");

    await getEmailProvider().send({
      to: inq.email,
      subject: `Your Himalaya Wheels Quotation — ${formatAud(quotation.amountCents)}`,
      text: emailText,
      html: `<p>Hi ${escapeHtml(inq.name)},</p><p>Your quotation from <strong>Himalaya Wheels</strong> is ready:</p><ul><li><strong>Service:</strong> ${escapeHtml(quotation.summaryLabel)}</li><li><strong>Total:</strong> ${escapeHtml(formatAud(quotation.amountCents))}</li><li><strong>Route:</strong> ${escapeHtml(quotation.pickupLocation)} &rarr; ${escapeHtml(quotation.dropoffLocation)}</li><li><strong>Dates:</strong> ${escapeHtml(quotation.startDate)} to ${escapeHtml(quotation.endDate)} (${escapeHtml(quotation.passengers)} passenger(s))</li>${quotation.notes ? `<li><strong>Notes:</strong> ${escapeHtml(quotation.notes)}</li>` : ""}</ul><p><a href="${escapeHtml(quotationUrl)}" style="display:inline-block;padding:10px 18px;background:#3d8fce;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;">View Quotation &amp; Checkout</a></p><p style="font-size:12px;color:#555;">Sign in or create an account with <strong>${escapeHtml(inq.email)}</strong> to view your quotation and complete payment.</p>`,
    });
  } catch (err) {
    console.error("[quotation-email] Failed to send quotation email:", err);
  }

  await recordAuditLog({
    actorUserId,
    action: "inquiry.quotation_sent",
    entity: "inquiry",
    entityId: inq.id,
    metadata: { amountCents: input.amountCents, summaryLabel: input.summaryLabel },
  });

  return { quotationUrl, inquiryId: inq.id };
}

export async function listCmsAdmin() {
  const [faqs, guides] = await Promise.all([
    db.select().from(schema.faq).orderBy(asc(schema.faq.sortOrder)),
    db.select().from(schema.guidePost).orderBy(desc(schema.guidePost.updatedAt)),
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
    await recordAuditLog({ actorUserId, action: "faq.update", entity: "faq", entityId: input.id });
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
  await recordAuditLog({ actorUserId, action: "faq.create", entity: "faq", entityId: created.id });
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
  await db.update(schema.user).set({ role }).where(eq(schema.user.id, targetUserId));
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

function clampPage(requestedPage: number | undefined, totalCount: number, pageSize: number) {
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const page = Math.min(Math.max(requestedPage ?? 1, 1), totalPages);
  return { page, totalPages, offset: (page - 1) * pageSize };
}

export async function listAdminBookingsPaginated(filters: {
  status?: BookingStatus;
  serviceType?: ServiceType;
  q?: string;
  page?: number;
  pageSize?: number;
} = {}) {
  const pageSize = Math.min(Math.max(filters.pageSize ?? 20, 10), 50);
  const conditions: SQL[] = [];
  if (filters.status) conditions.push(eq(schema.booking.status, filters.status));
  if (filters.serviceType) conditions.push(eq(schema.booking.serviceType, filters.serviceType));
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
  const { page, totalPages, offset } = clampPage(filters.page, totalCount, pageSize);

  const items = await db.query.booking.findMany({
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

  return { items, totalCount, page, pageSize, totalPages };
}

export async function listAdminVehiclesPaginated(filters: {
  category?: VehicleCategory;
  active?: "all" | "active" | "hidden";
  q?: string;
  page?: number;
  pageSize?: number;
} = {}) {
  const pageSize = Math.min(Math.max(filters.pageSize ?? 20, 10), 50);
  const conditions: SQL[] = [];
  if (filters.category) conditions.push(eq(schema.vehicle.category, filters.category));
  if (filters.active === "active") conditions.push(eq(schema.vehicle.isActive, true));
  if (filters.active === "hidden") conditions.push(eq(schema.vehicle.isActive, false));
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
  const { page, totalPages, offset } = clampPage(filters.page, totalCount, pageSize);

  const items = await db
    .select()
    .from(schema.vehicle)
    .where(where)
    .orderBy(asc(schema.vehicle.sortOrder), asc(schema.vehicle.name))
    .limit(pageSize)
    .offset(offset);

  return { items, totalCount, page, pageSize, totalPages };
}

export async function listAdminToursPaginated(filters: {
  vehicleType?: VehicleCategory;
  mode?: "all" | "instant" | "quote";
  q?: string;
  page?: number;
  pageSize?: number;
} = {}) {
  const pageSize = Math.min(Math.max(filters.pageSize ?? 20, 10), 50);
  const conditions: SQL[] = [];
  if (filters.vehicleType) conditions.push(eq(schema.tour.vehicleType, filters.vehicleType));
  if (filters.mode === "instant") conditions.push(eq(schema.tour.requiresQuote, false));
  if (filters.mode === "quote") conditions.push(eq(schema.tour.requiresQuote, true));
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
  const { page, totalPages, offset } = clampPage(filters.page, totalCount, pageSize);

  const items = await db
    .select()
    .from(schema.tour)
    .where(where)
    .orderBy(asc(schema.tour.sortOrder), asc(schema.tour.title))
    .limit(pageSize)
    .offset(offset);

  return { items, totalCount, page, pageSize, totalPages };
}

export async function listAdminTransfersPaginated(filters: {
  vehicleCategory?: VehicleCategory;
  kind?: "airport" | "area";
  ratePage?: number;
  zonePage?: number;
  pageSize?: number;
} = {}) {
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
  const filteredZones = filters.kind ? allZones.filter((z) => z.kind === filters.kind) : allZones;

  const rateTotal = Number(rateCountRow?.count ?? 0);
  const zoneTotal = filteredZones.length;
  const ratePaging = clampPage(filters.ratePage, rateTotal, pageSize);
  const zonePaging = clampPage(filters.zonePage, zoneTotal, pageSize);
  const pagedZones = filteredZones.slice(zonePaging.offset, zonePaging.offset + pageSize);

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

export async function listAdminPricingRulesPaginated(filters: {
  scope?: PricingRuleScope;
  q?: string;
  page?: number;
  pageSize?: number;
} = {}) {
  const pageSize = Math.min(Math.max(filters.pageSize ?? 20, 10), 50);
  const conditions: SQL[] = [];
  if (filters.scope) conditions.push(eq(schema.pricingRule.scope, filters.scope));
  if (filters.q) conditions.push(ilike(schema.pricingRule.name, `%${filters.q}%`));
  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.pricingRule)
    .where(where);
  const totalCount = Number(countRow?.count ?? 0);
  const { page, totalPages, offset } = clampPage(filters.page, totalCount, pageSize);

  const items = await db
    .select()
    .from(schema.pricingRule)
    .where(where)
    .orderBy(desc(schema.pricingRule.priority), asc(schema.pricingRule.startsOn))
    .limit(pageSize)
    .offset(offset);

  return { items, totalCount, page, pageSize, totalPages };
}

export async function listAdminCmsPaginated(filters: {
  q?: string;
  status?: GuidePostStatus;
  faqPage?: number;
  guidePage?: number;
  pageSize?: number;
} = {}) {
  const pageSize = Math.min(Math.max(filters.pageSize ?? 15, 10), 50);

  const faqConds: SQL[] = [];
  if (filters.q) {
    const p = `%${filters.q}%`;
    faqConds.push(or(ilike(schema.faq.question, p), ilike(schema.faq.answer, p), ilike(schema.faq.category, p))!);
  }
  const faqWhere = faqConds.length > 0 ? and(...faqConds) : undefined;

  const guideConds: SQL[] = [];
  if (filters.status) guideConds.push(eq(schema.guidePost.status, filters.status));
  if (filters.q) {
    const p = `%${filters.q}%`;
    guideConds.push(or(ilike(schema.guidePost.title, p), ilike(schema.guidePost.slug, p), ilike(schema.guidePost.excerpt, p))!);
  }
  const guideWhere = guideConds.length > 0 ? and(...guideConds) : undefined;

  const [[faqCountRow], [guideCountRow]] = await Promise.all([
    db.select({ count: sql<number>`count(*)::int` }).from(schema.faq).where(faqWhere),
    db.select({ count: sql<number>`count(*)::int` }).from(schema.guidePost).where(guideWhere),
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

export async function listAdminUsersPaginated(filters: {
  role?: UserRole;
  q?: string;
  page?: number;
  pageSize?: number;
} = {}) {
  const pageSize = Math.min(Math.max(filters.pageSize ?? 25, 10), 50);
  const conditions: SQL[] = [];
  if (filters.role) conditions.push(eq(schema.user.role, filters.role));
  if (filters.q) {
    const p = `%${filters.q}%`;
    conditions.push(or(ilike(schema.user.name, p), ilike(schema.user.email, p))!);
  }
  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.user)
    .where(where);
  const totalCount = Number(countRow?.count ?? 0);
  const { page, totalPages, offset } = clampPage(filters.page, totalCount, pageSize);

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
