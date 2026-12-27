"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { PRICING_RULES_ENABLED } from "@/lib/constants";
import { isSiteContentKey } from "@/lib/site-content/sections";
import { AuthError, requireRole } from "@/server/auth/session";
import type { InquiryQuotation } from "@/server/db/schema/inquiry";
import {
  adminCreateBalancePaymentLink,
  adminCreateDirectQuotation,
  adminCreatePricingRule,
  adminCreateQuotePaymentLink,
  adminDeletePricingRule,
  adminDeleteTransferRate,
  adminRefundBooking,
  adminResendBookingLink,
  adminSendInquiryQuotation,
  adminToggleTransferZone,
  adminUpdateBookingStatus,
  adminUpdateInquiryNotes,
  adminUpdateInquiryStatus,
  adminUpdateSiteSettings,
  adminUpdateTourAddons,
  adminUpdateUserRole,
  adminUpsertFaq,
  adminUpsertGuide,
  adminUpsertTour,
  adminUpsertTransferRate,
  adminUpsertTransferZone,
  adminUpsertVehicle,
} from "@/server/services/admin.service";
import {
  adminDeleteCarouselSlide,
  adminUpsertCarouselSlide,
} from "@/server/services/carousel.service";
import { adminSetCouponActive, adminUpsertCoupon } from "@/server/services/coupon.service";
import {
  adminDeleteHoliday,
  adminSetHolidayActive,
  adminUpsertHoliday,
} from "@/server/services/holiday.service";
import {
  adminSetHotelAddonActive,
  adminUpsertHotelAddon,
} from "@/server/services/hotel-addon.service";
import {
  adminResetSiteSection,
  adminSaveSiteSection,
  SITE_CONTENT_TAG,
} from "@/server/services/site-content.service";
import {
  markAdminNotificationRead,
  markAllAdminNotificationsRead,
} from "@/server/services/notification.service";
import {
  adminCarouselSlideInputSchema,
  adminCouponInputSchema,
  adminCreateBalanceLinkSchema,
  adminCreateDirectQuotationSchema,
  adminCreateQuotePaymentLinkSchema,
  adminDeleteCarouselSlideSchema,
  adminDeleteHolidaySchema,
  adminFaqInputSchema,
  adminGuideInputSchema,
  adminHolidayInputSchema,
  adminHotelAddonInputSchema,
  adminInquiryNotesSchema,
  adminInquiryStatusSchema,
  adminPricingRuleInputSchema,
  adminRefundBookingSchema,
  adminSetCouponActiveSchema,
  adminSetHolidayActiveSchema,
  adminSetHotelAddonActiveSchema,
  adminSiteSettingsSchema,
  adminTourInputSchema,
  adminTransferRateInputSchema,
  adminTransferZoneInputSchema,
  adminUpdateBookingStatusSchema,
  adminUpdateTourAddonsSchema,
  adminUpdateUserRoleSchema,
  adminVehicleInputSchema,
} from "@/server/validators/admin";

export type ActionResult<T = undefined> = [T] extends [undefined]
  ? { ok: true } | { ok: false; error: string }
  : { ok: true; data: T } | { ok: false; error: string };

function safeError(err: unknown): string {
  if (err instanceof AuthError) return err.message;
  if (err instanceof Error) return err.message;
  return "Action failed. Please try again.";
}

export async function updateBookingStatusAction(input: unknown): Promise<ActionResult> {
  try {
    const session = await requireRole(["staff", "admin"]);
    const parsed = adminUpdateBookingStatusSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Invalid booking status update." };

    await adminUpdateBookingStatus({
      actorUserId: session.user.id,
      ...parsed.data,
    });
    revalidatePath("/admin");
    revalidatePath("/admin/bookings");
    revalidatePath("/admin/calendar");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: safeError(err) };
  }
}

export async function refundBookingAction(
  input: unknown,
): Promise<ActionResult<{ refundId: string; alreadyIssued: boolean }>> {
  try {
    const session = await requireRole("admin");
    const parsed = adminRefundBookingSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid refund request." };
    }

    const refund = await adminRefundBooking({
      actorUserId: session.user.id,
      ...parsed.data,
    });
    revalidatePath("/admin");
    revalidatePath("/admin/bookings");
    revalidatePath("/admin/audit-log");
    return { ok: true, data: { refundId: refund.refundId, alreadyIssued: refund.replayed } };
  } catch (err) {
    return { ok: false, error: safeError(err) };
  }
}

export async function createBalanceLinkAction(
  input: unknown,
): Promise<ActionResult<{ checkoutUrl: string; amountCents: number }>> {
  try {
    const session = await requireRole(["staff", "admin"]);
    const parsed = adminCreateBalanceLinkSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Invalid booking ID." };

    const result = await adminCreateBalancePaymentLink({
      actorUserId: session.user.id,
      bookingId: parsed.data.bookingId,
    });
    revalidatePath("/admin/bookings");
    return { ok: true, data: result };
  } catch (err) {
    return { ok: false, error: safeError(err) };
  }
}

export async function upsertVehicleAction(formData: FormData): Promise<ActionResult> {
  try {
    const session = await requireRole(["staff", "admin"]);
    const parsed = adminVehicleInputSchema.safeParse({
      id: formData.get("id") || undefined,
      slug: formData.get("slug"),
      name: formData.get("name"),
      category: formData.get("category"),
      description: formData.get("description") || undefined,
      seatsMin: formData.get("seatsMin"),
      seatsMax: formData.get("seatsMax"),
      bags: formData.get("bags"),
      transmission: formData.get("transmission"),
      fuelType: formData.get("fuelType"),
      dailyPriceAud: formData.get("dailyPriceAud"),
      holidayPriceAud: formData.get("holidayPriceAud"),
      imageUrl: formData.get("imageUrl") || undefined,
      featuresText: formData.get("featuresText") || undefined,
      allowSelfDrive: formData.get("allowSelfDrive") === "on",
      isActive: formData.get("isActive") === "on",
      sortOrder: formData.get("sortOrder") || 0,
    });
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid vehicle data." };
    }

    await adminUpsertVehicle(session.user.id, parsed.data);
    updateTag("vehicles");
    revalidatePath("/admin/vehicles");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: safeError(err) };
  }
}

export async function upsertTourAction(formData: FormData): Promise<ActionResult> {
  try {
    const session = await requireRole(["staff", "admin"]);
    const rawAddonsJson = formData.get("addonsJson");
    let addons: unknown = [];
    if (typeof rawAddonsJson === "string" && rawAddonsJson.trim().length > 0) {
      try {
        addons = JSON.parse(rawAddonsJson);
      } catch {
        return { ok: false, error: "Invalid add-ons format." };
      }
    }

    const parsed = adminTourInputSchema.safeParse({
      id: formData.get("id") || undefined,
      slug: formData.get("slug"),
      title: formData.get("title"),
      summary: formData.get("summary"),
      description: formData.get("description"),
      durationDays: formData.get("durationDays"),
      vehicleType: formData.get("vehicleType"),
      maxPassengers: formData.get("maxPassengers"),
      basePriceAud: formData.get("basePriceAud"),
      holidayPriceAud: formData.get("holidayPriceAud"),
      imageUrl: formData.get("imageUrl") || undefined,
      tagsText: formData.get("tagsText") || undefined,
      addons,
      requiresQuote: formData.get("requiresQuote") === "on",
      isActive: formData.get("isActive") === "on",
      sortOrder: formData.get("sortOrder") || 0,
    });
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid tour data." };
    }

    await adminUpsertTour(session.user.id, parsed.data);
    updateTag("tours");
    revalidatePath("/admin/tours");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: safeError(err) };
  }
}

export async function updateTourAddonsAction(input: unknown): Promise<ActionResult> {
  try {
    const session = await requireRole(["staff", "admin"]);
    const parsed = adminUpdateTourAddonsSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid add-ons data." };
    }

    const updated = await adminUpdateTourAddons(
      session.user.id,
      parsed.data.tourId,
      parsed.data.addons,
    );
    updateTag("tours");
    updateTag(`tour:${updated.slug}`);
    revalidatePath("/admin/tours");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: safeError(err) };
  }
}

export async function upsertTransferZoneAction(formData: FormData): Promise<ActionResult> {
  try {
    const session = await requireRole(["staff", "admin"]);
    const parsed = adminTransferZoneInputSchema.safeParse({
      id: formData.get("id") || undefined,
      slug: formData.get("slug"),
      name: formData.get("name"),
      kind: formData.get("kind"),
      airportCode: formData.get("airportCode") || undefined,
      isActive: formData.get("isActive") === "on",
      sortOrder: formData.get("sortOrder") || 0,
    });
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid transfer zone." };
    }

    await adminUpsertTransferZone(session.user.id, parsed.data);
    updateTag("transfers");
    revalidatePath("/admin/transfers");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: safeError(err) };
  }
}

export async function toggleTransferZoneAction(
  zoneId: string,
  isActive: boolean,
): Promise<ActionResult> {
  try {
    const session = await requireRole(["staff", "admin"]);
    await adminToggleTransferZone(session.user.id, zoneId, isActive);
    updateTag("transfers");
    revalidatePath("/admin/transfers");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: safeError(err) };
  }
}

export async function upsertTransferRateAction(formData: FormData): Promise<ActionResult> {
  try {
    const session = await requireRole("admin");
    const parsed = adminTransferRateInputSchema.safeParse({
      airportZoneId: formData.get("airportZoneId"),
      destinationZoneId: formData.get("destinationZoneId"),
      vehicleCategory: formData.get("vehicleCategory"),
      priceAud: formData.get("priceAud"),
      holidayPriceAud: formData.get("holidayPriceAud"),
      estimatedDurationMinutes: formData.get("estimatedDurationMinutes"),
      isActive: formData.get("isActive") === "on",
    });
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid transfer rate." };
    }

    await adminUpsertTransferRate(session.user.id, parsed.data);
    updateTag("transfers");
    revalidatePath("/admin/transfers");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: safeError(err) };
  }
}

export async function deleteTransferRateAction(rateId: string): Promise<ActionResult> {
  try {
    const session = await requireRole("admin");
    await adminDeleteTransferRate(session.user.id, rateId);
    updateTag("transfers");
    revalidatePath("/admin/transfers");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: safeError(err) };
  }
}

export async function createPricingRuleAction(formData: FormData): Promise<ActionResult> {
  try {
    const session = await requireRole("admin");
    if (!PRICING_RULES_ENABLED) {
      return { ok: false, error: "Pricing rules are not available yet." };
    }
    const parsed = adminPricingRuleInputSchema.safeParse({
      id: formData.get("id") || undefined,
      name: formData.get("name"),
      scope: formData.get("scope"),
      serviceType: formData.get("serviceType") || undefined,
      vehicleCategory: formData.get("vehicleCategory") || undefined,
      startsOn: formData.get("startsOn"),
      endsOn: formData.get("endsOn"),
      adjustmentType: formData.get("adjustmentType"),
      adjustmentAmount: formData.get("adjustmentAmount"),
      priority: formData.get("priority") || 10,
    });
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid pricing rule." };
    }

    await adminCreatePricingRule(session.user.id, parsed.data);
    revalidatePath("/admin/pricing");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: safeError(err) };
  }
}

export async function deletePricingRuleAction(ruleId: string): Promise<ActionResult> {
  try {
    const session = await requireRole("admin");
    await adminDeletePricingRule(session.user.id, ruleId);
    revalidatePath("/admin/pricing");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: safeError(err) };
  }
}

export async function saveCouponAction(formData: FormData): Promise<ActionResult> {
  try {
    const session = await requireRole("admin");
    const parsed = adminCouponInputSchema.safeParse({
      id: formData.get("id") || undefined,
      code: formData.get("code"),
      description: formData.get("description"),
      discountType: formData.get("discountType"),
      discountValue: formData.get("discountValue"),
      startsOn: formData.get("startsOn"),
      endsOn: formData.get("endsOn"),
      minSpend: formData.get("minSpend"),
      maxUses: formData.get("maxUses"),
      appliesTo: formData.getAll("appliesTo"),
    });
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid coupon." };
    }

    await adminUpsertCoupon(session.user.id, parsed.data);
    revalidatePath("/admin/coupons");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: safeError(err) };
  }
}

export async function setCouponActiveAction(input: unknown): Promise<ActionResult> {
  try {
    const session = await requireRole("admin");
    const parsed = adminSetCouponActiveSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Invalid coupon update." };

    await adminSetCouponActive(session.user.id, parsed.data.couponId, parsed.data.isActive);
    revalidatePath("/admin/coupons");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: safeError(err) };
  }
}

export async function saveHolidayAction(formData: FormData): Promise<ActionResult> {
  try {
    const session = await requireRole("admin");
    const parsed = adminHolidayInputSchema.safeParse({
      id: formData.get("id") || undefined,
      name: formData.get("name"),
      kind: formData.get("kind"),
      startsOn: formData.get("startsOn"),
      endsOn: formData.get("endsOn"),
    });
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid dates." };
    }

    await adminUpsertHoliday(session.user.id, parsed.data);
    revalidatePath("/admin/holidays");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: safeError(err) };
  }
}

export async function setHolidayActiveAction(input: unknown): Promise<ActionResult> {
  try {
    const session = await requireRole("admin");
    const parsed = adminSetHolidayActiveSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Invalid holiday update." };

    await adminSetHolidayActive(session.user.id, parsed.data.holidayId, parsed.data.isActive);
    revalidatePath("/admin/holidays");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: safeError(err) };
  }
}

export async function deleteHolidayAction(input: unknown): Promise<ActionResult> {
  try {
    const session = await requireRole("admin");
    const parsed = adminDeleteHolidaySchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Invalid holiday." };

    await adminDeleteHoliday(session.user.id, parsed.data.holidayId);
    revalidatePath("/admin/holidays");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: safeError(err) };
  }
}

function parseJsonField(value: FormDataEntryValue | null): unknown {
  try {
    return JSON.parse(String(value));
  } catch {
    return undefined;
  }
}

export async function saveHotelAddonAction(formData: FormData): Promise<ActionResult> {
  try {
    const session = await requireRole(["staff", "admin"]);
    const parsed = adminHotelAddonInputSchema.safeParse({
      id: formData.get("id") || undefined,
      zoneIds: formData.getAll("zoneIds"),
      roomTypes: parseJsonField(formData.get("roomTypesJson")),
      extras: parseJsonField(formData.get("extrasJson")),
    });
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid hotel add-on." };
    }

    await adminUpsertHotelAddon(session.user.id, parsed.data);
    updateTag("hotel-addons");
    revalidatePath("/admin/transfers");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: safeError(err) };
  }
}

export async function setHotelAddonActiveAction(input: unknown): Promise<ActionResult> {
  try {
    const session = await requireRole(["staff", "admin"]);
    const parsed = adminSetHotelAddonActiveSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Invalid hotel add-on update." };

    await adminSetHotelAddonActive(session.user.id, parsed.data.hotelId, parsed.data.isActive);
    updateTag("hotel-addons");
    revalidatePath("/admin/transfers");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: safeError(err) };
  }
}

export async function updateInquiryStatusAction(input: unknown): Promise<ActionResult> {
  try {
    const session = await requireRole(["staff", "admin"]);
    const parsed = adminInquiryStatusSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Invalid inquiry update." };

    await adminUpdateInquiryStatus(
      session.user.id,
      parsed.data.inquiryId,
      parsed.data.status,
      parsed.data.adminNotes,
    );
    revalidatePath("/admin");
    revalidatePath("/admin/inquiries");
    revalidatePath("/admin/quotations");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: safeError(err) };
  }
}

export async function updateInquiryNotesAction(input: unknown): Promise<ActionResult> {
  try {
    const session = await requireRole(["staff", "admin"]);
    const parsed = adminInquiryNotesSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid follow-up notes." };
    }

    await adminUpdateInquiryNotes(
      session.user.id,
      parsed.data.inquiryId,
      parsed.data.adminNotes,
    );
    revalidatePath("/admin/inquiries");
    revalidatePath("/admin/quotations");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: safeError(err) };
  }
}

export async function resendBookingLinkAction(
  input: unknown,
): Promise<ActionResult<{ sentTo: string }>> {
  try {
    const session = await requireRole(["staff", "admin"]);
    const parsed = z.object({ bookingId: z.string().uuid() }).safeParse(input);
    if (!parsed.success) return { ok: false, error: "Invalid booking." };
    const result = await adminResendBookingLink(session.user.id, parsed.data.bookingId);
    return { ok: true, data: result };
  } catch (err) {
    return { ok: false, error: safeError(err) };
  }
}

export async function sendInquiryQuotationAction(
  input: unknown,
): Promise<
  ActionResult<{ quotationUrl: string; inquiryId: string; quotation: InquiryQuotation }>
> {
  try {
    const session = await requireRole(["staff", "admin"]);
    const parsed = adminCreateQuotePaymentLinkSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid quotation details." };
    }

    const result = await adminSendInquiryQuotation(session.user.id, parsed.data);
    revalidatePath("/admin/inquiries");
    revalidatePath("/admin/quotations");
    revalidatePath("/account/inquiries");
    revalidatePath(`/account/inquiries/${result.inquiryId}`);
    return { ok: true, data: result };
  } catch (err) {
    return { ok: false, error: safeError(err) };
  }
}

export async function createDirectQuotationAction(
  input: unknown,
): Promise<
  ActionResult<{
    inquiryId: string;
    quotationUrl: string;
    quotation: InquiryQuotation;
    emailSent: boolean;
    createdAt: string;
  }>
> {
  try {
    const session = await requireRole(["staff", "admin"]);
    const parsed = adminCreateDirectQuotationSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message ?? "Invalid quotation details.",
      };
    }

    const result = await adminCreateDirectQuotation(session.user.id, parsed.data);
    revalidatePath("/admin/quotations");
    revalidatePath("/admin/inquiries");
    revalidatePath("/account/inquiries");
    return { ok: true, data: result };
  } catch (err) {
    return { ok: false, error: safeError(err) };
  }
}

export async function createQuotePaymentLinkAction(
  input: unknown,
): Promise<ActionResult<{ checkoutUrl: string; reference: string }>> {
  try {
    const session = await requireRole(["staff", "admin"]);
    const parsed = adminCreateQuotePaymentLinkSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid quote details." };
    }

    const result = await adminCreateQuotePaymentLink(session.user.id, parsed.data);
    revalidatePath("/admin/inquiries");
    revalidatePath("/admin/bookings");
    return { ok: true, data: result };
  } catch (err) {
    return { ok: false, error: safeError(err) };
  }
}

export async function upsertFaqAction(formData: FormData): Promise<ActionResult> {
  try {
    const session = await requireRole(["staff", "admin"]);
    const parsed = adminFaqInputSchema.safeParse({
      id: formData.get("id") || undefined,
      question: formData.get("question"),
      answer: formData.get("answer"),
      category: formData.get("category") || "general",
      sortOrder: formData.get("sortOrder") || 0,
      isPublished: formData.get("isPublished") === "on",
    });
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid FAQ entry." };
    }

    await adminUpsertFaq(session.user.id, parsed.data);
    updateTag("faqs");
    revalidatePath("/admin/cms");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: safeError(err) };
  }
}

export async function upsertGuideAction(formData: FormData): Promise<ActionResult> {
  try {
    const session = await requireRole(["staff", "admin"]);
    const parsed = adminGuideInputSchema.safeParse({
      id: formData.get("id") || undefined,
      slug: formData.get("slug"),
      title: formData.get("title"),
      excerpt: formData.get("excerpt"),
      body: formData.get("body"),
      tagsText: formData.get("tagsText") || undefined,
      status: formData.get("status") || "draft",
      coverImageUrl: formData.get("coverImageUrl") || undefined,
      coverImageAlt: formData.get("coverImageAlt") || undefined,
    });
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid guide article." };
    }

    await adminUpsertGuide(session.user.id, parsed.data);
    updateTag("guides");
    revalidatePath("/admin/cms");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: safeError(err) };
  }
}

export async function upsertCarouselSlideAction(formData: FormData): Promise<ActionResult> {
  try {
    const session = await requireRole(["staff", "admin"]);
    const parsed = adminCarouselSlideInputSchema.safeParse({
      id: formData.get("id") || undefined,
      vehicleId: formData.get("vehicleId"),
      imageUrl: formData.get("imageUrl") || undefined,
      imageAlt: formData.get("imageAlt") || undefined,
      title: formData.get("title") || undefined,
      shortName: formData.get("shortName") || undefined,
      description: formData.get("description") || undefined,
      highlightsText: formData.get("highlightsText") || undefined,
      priceNote: formData.get("priceNote") || undefined,
      sortOrder: formData.get("sortOrder") || 0,
      isPublished: formData.get("isPublished") === "on",
    });
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid carousel slide." };
    }

    await adminUpsertCarouselSlide(session.user.id, parsed.data);
    updateTag("carousel");
    revalidatePath("/admin/carousel");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: safeError(err) };
  }
}

export async function deleteCarouselSlideAction(input: unknown): Promise<ActionResult> {
  try {
    const session = await requireRole(["staff", "admin"]);
    const parsed = adminDeleteCarouselSlideSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Invalid carousel slide." };

    await adminDeleteCarouselSlide(session.user.id, parsed.data.id);
    updateTag("carousel");
    revalidatePath("/admin/carousel");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: safeError(err) };
  }
}

export async function saveSiteContentAction(key: string, value: unknown): Promise<ActionResult> {
  try {
    const session = await requireRole(["staff", "admin"]);
    if (!isSiteContentKey(key)) return { ok: false, error: "Unknown content section." };

    await adminSaveSiteSection(session.user.id, key, value);
    updateTag(SITE_CONTENT_TAG);
    revalidatePath("/admin/content");
    revalidatePath(`/admin/content/${key}`);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: safeError(err) };
  }
}

export async function resetSiteContentAction(key: string): Promise<ActionResult> {
  try {
    const session = await requireRole(["staff", "admin"]);
    if (!isSiteContentKey(key)) return { ok: false, error: "Unknown content section." };

    await adminResetSiteSection(session.user.id, key);
    updateTag(SITE_CONTENT_TAG);
    revalidatePath("/admin/content");
    revalidatePath(`/admin/content/${key}`);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: safeError(err) };
  }
}

export async function updateUserRoleAction(input: unknown): Promise<ActionResult> {
  try {
    const session = await requireRole("admin");
    const parsed = adminUpdateUserRoleSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Invalid role change." };

    await adminUpdateUserRole(session.user.id, parsed.data.userId, parsed.data.role);
    revalidatePath("/admin/customers");
    revalidatePath("/admin/audit-log");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: safeError(err) };
  }
}

export async function updateSiteSettingsAction(formData: FormData): Promise<ActionResult> {
  try {
    const session = await requireRole("admin");
    const parsed = adminSiteSettingsSchema.safeParse({
      paymentMode: formData.get("paymentMode"),
      depositPercent: formData.get("depositPercent"),
      freeCancellationHours: formData.get("freeCancellationHours"),
      holdMinutes: formData.get("holdMinutes"),
      outsideValleySurchargePercent: formData.get("outsideValleySurchargePercent"),
      roundTripDiscountPercent: formData.get("roundTripDiscountPercent"),
      contactEmail: formData.get("contactEmail"),
      contactPhone: formData.get("contactPhone"),
      whatsappNumber: formData.get("whatsappNumber"),
      businessAddress: formData.get("businessAddress"),
    });
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid settings." };
    }

    await adminUpdateSiteSettings(session.user.id, parsed.data);
    updateTag("site-settings");
    revalidatePath("/admin/settings");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: safeError(err) };
  }
}

export async function markNotificationReadAction(notificationId: string): Promise<ActionResult> {
  try {
    await requireRole(["staff", "admin"]);
    await markAdminNotificationRead(notificationId);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: safeError(err) };
  }
}

export async function markAllNotificationsReadAction(): Promise<ActionResult> {
  try {
    await requireRole(["staff", "admin"]);
    await markAllAdminNotificationsRead();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: safeError(err) };
  }
}
