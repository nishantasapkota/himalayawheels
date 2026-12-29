import { z } from "zod";
import {
  BOOKING_STATUSES,
  FUEL_TYPES,
  GUIDE_POST_STATUSES,
  INQUIRY_STATUSES,
  INQUIRY_TYPES,
  PAYMENT_MODES,
  PRICING_ADJUSTMENT_TYPES,
  PRICING_RULE_SCOPES,
  SERVICE_TYPES,
  TRANSMISSIONS,
  USER_ROLES,
  VEHICLE_CATEGORIES,
  VEHICLE_DRIVER_MODES,
} from "@/lib/constants";
import { COUPON_CODE_PATTERN, COUPON_TARGETS, normalizeCouponCode } from "@/lib/coupons";
import { HOLIDAY_KINDS } from "@/lib/holidays";
import { sitePathImageSchema } from "@/lib/site-content/schema";
import type { InquiryQuotationItem } from "@/server/db/schema/inquiry";

const slugSchema = z
  .string()
  .trim()
  .min(2)
  .max(120)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug must be lowercase letters, numbers, and hyphens");

const uuidSchema = z.string().uuid();

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

/** Dollars typed by an admin, stored as whole cents. */
const dollarsToCents = (dollars: number) => Math.round(dollars * 100);

/**
 * A price typed in AUD. Blank or missing is an error, never zero: `z.coerce` alone would turn
 * an empty field into a free vehicle or tour.
 */
const audPrice = (maxAud: number) =>
  z.preprocess(
    (v) => (v === null || (typeof v === "string" && v.trim() === "") ? undefined : v),
    z.coerce
      .number("Enter a price in AUD.")
      .min(0, "Price can't be negative.")
      .max(maxAud, `Price can't be more than AUD $${maxAud.toLocaleString("en-AU")}.`),
  );

const blankToNull = (v: unknown) =>
  v === undefined || (typeof v === "string" && v.trim() === "") ? null : v;

/** An optional AUD price. Blank is null ("same as the normal price"), never zero. */
const optionalAudPrice = (maxAud: number) =>
  z.preprocess(
    blankToNull,
    z.coerce
      .number("Enter the holiday price in AUD, or leave it blank.")
      .min(0, "Price can't be negative.")
      .max(maxAud, `Price can't be more than AUD $${maxAud.toLocaleString("en-AU")}.`)
      .nullable(),
  );

const holidayPriceToCents = (aud: number | null) => (aud === null ? null : dollarsToCents(aud));

const HOLIDAY_PRICE_TOO_LOW = {
  path: ["holidayPriceAud"],
  message: "The holiday price can't be lower than the normal price.",
};

export const adminBookingFilterSchema = z.object({
  status: z.enum(BOOKING_STATUSES).optional(),
  q: z.string().trim().max(100).optional(),
});

export const adminUpdateBookingStatusSchema = z.object({
  bookingId: uuidSchema,
  status: z.enum(["confirmed", "completed", "cancelled"]),
  reason: z.string().trim().max(300).optional(),
});

export const adminRefundBookingSchema = z.object({
  bookingId: uuidSchema,
  /** One id per refund form, so a repeated submit can't refund twice. */
  requestId: uuidSchema,
  amountCents: z.coerce.number().int().min(1).optional(),
  reason: z.string().trim().min(3, "Provide a short refund reason").max(300),
});

export const adminCreateBalanceLinkSchema = z.object({
  bookingId: uuidSchema,
});

export const adminVehicleInputSchema = z
  .object({
    id: uuidSchema.optional(),
    slug: slugSchema,
    name: z.string().trim().min(2).max(120),
    category: z.enum(VEHICLE_CATEGORIES),
    description: z.string().trim().max(1000).optional(),
    seatsMin: z.coerce.number().int().min(1).max(60),
    seatsMax: z.coerce.number().int().min(1).max(60),
    bags: z.coerce.number().int().min(0).max(60),
    transmission: z.enum(TRANSMISSIONS),
    fuelType: z.enum(FUEL_TYPES),
    dailyPriceAud: audPrice(100_000),
    holidayPriceAud: optionalAudPrice(100_000),
    imageUrl: z.string().trim().max(300).optional(),
    featuresText: z.string().trim().max(1000).optional(),
    driverMode: z.enum(VEHICLE_DRIVER_MODES).default("with_driver"),
    isActive: z.boolean().default(true),
    sortOrder: z.coerce.number().int().min(0).max(999).default(0),
  })
  .refine((d) => d.holidayPriceAud === null || d.holidayPriceAud >= d.dailyPriceAud, HOLIDAY_PRICE_TOO_LOW)
  .transform(({ dailyPriceAud, holidayPriceAud, ...data }) => ({
    ...data,
    dailyPriceCents: dollarsToCents(dailyPriceAud),
    holidayPriceCents: holidayPriceToCents(holidayPriceAud),
  }));

export const tourAddonSchema = z.object({
  name: z.string().trim().min(1, "Add-on name is required").max(120),
  priceCents: z.coerce.number().int().min(0, "Add-on price must be 0 or more").max(50_000_000),
});

export const tourAddonsListSchema = z
  .array(tourAddonSchema)
  .max(30, "Maximum 30 add-ons per tour")
  .superRefine((addons, ctx) => {
    const seen = new Set<string>();
    for (let i = 0; i < addons.length; i++) {
      const key = addons[i].name.toLowerCase();
      if (seen.has(key)) {
        ctx.addIssue({
          code: "custom",
          path: [i, "name"],
          message: `Duplicate add-on name "${addons[i].name}"`,
        });
      }
      seen.add(key);
    }
  });

export const adminTourInputSchema = z
  .object({
    id: uuidSchema.optional(),
    slug: slugSchema,
    title: z.string().trim().min(3).max(160),
    summary: z.string().trim().min(10).max(400),
    description: z.string().trim().min(10).max(3000),
    durationDays: z.coerce.number().int().min(1).max(60),
    vehicleType: z.enum(VEHICLE_CATEGORIES),
    maxPassengers: z.coerce.number().int().min(1).max(60),
    basePriceAud: audPrice(500_000),
    holidayPriceAud: optionalAudPrice(500_000),
    imageUrl: z.string().trim().max(300).optional(),
    tagsText: z.string().trim().max(300).optional(),
    addons: tourAddonsListSchema.default([]),
    requiresQuote: z.boolean().default(false),
    isActive: z.boolean().default(true),
    sortOrder: z.coerce.number().int().min(0).max(999).default(0),
  })
  .refine((d) => d.holidayPriceAud === null || d.holidayPriceAud >= d.basePriceAud, HOLIDAY_PRICE_TOO_LOW)
  .transform(({ basePriceAud, holidayPriceAud, ...data }) => ({
    ...data,
    basePriceCents: dollarsToCents(basePriceAud),
    holidayPriceCents: holidayPriceToCents(holidayPriceAud),
  }));

export const adminUpdateTourAddonsSchema = z.object({
  tourId: uuidSchema,
  addons: tourAddonsListSchema,
});

export const adminTransferZoneInputSchema = z
  .object({
    id: uuidSchema.optional(),
    slug: slugSchema,
    name: z.string().trim().min(2, "Zone name is required").max(120),
    kind: z.enum(["airport", "area"]),
    airportCode: z
      .string()
      .trim()
      .toUpperCase()
      .optional()
      .transform((v) => (v === "" ? undefined : v)),
    isActive: z.boolean().default(true),
    sortOrder: z.coerce.number().int().min(0).max(999).default(0),
  })
  .superRefine((data, ctx) => {
    if (data.kind === "airport") {
      if (!data.airportCode || !/^[A-Z]{3}$/.test(data.airportCode)) {
        ctx.addIssue({
          code: "custom",
          path: ["airportCode"],
          message: "Airports require a 3-letter IATA code (e.g. KTM, PKR, BWA).",
        });
      }
    } else if (data.airportCode) {
      ctx.addIssue({
        code: "custom",
        path: ["airportCode"],
        message: "Destination areas must not have an IATA airport code.",
      });
    }
  });

export const adminTransferRateInputSchema = z
  .object({
    airportZoneId: uuidSchema,
    destinationZoneId: uuidSchema,
    vehicleCategory: z.enum(VEHICLE_CATEGORIES),
    priceAud: z.coerce.number().positive("Price must be greater than 0").max(500_000),
    holidayPriceAud: optionalAudPrice(500_000),
    estimatedDurationMinutes: z.coerce.number().int().min(5, "Duration must be at least 5 mins").max(1440),
    isActive: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    if (data.airportZoneId === data.destinationZoneId) {
      ctx.addIssue({
        code: "custom",
        path: ["destinationZoneId"],
        message: "Airport and destination area must be different.",
      });
    }
  })
  .refine((d) => d.holidayPriceAud === null || d.holidayPriceAud >= d.priceAud, HOLIDAY_PRICE_TOO_LOW);

const holidayDate = (message: string) => z.iso.date(message);

/** There is deliberately no limit on how far ahead a holiday can be. */
export const adminHolidayInputSchema = z
  .object({
    id: uuidSchema.optional(),
    name: z.string().trim().min(2, "Enter a name of at least 2 characters.").max(80),
    kind: z.enum(HOLIDAY_KINDS, "Choose holiday or peak season."),
    startsOn: holidayDate("Enter the first day."),
    endsOn: holidayDate("Enter the last day."),
  })
  .refine((d) => d.endsOn >= d.startsOn, {
    path: ["endsOn"],
    message: "The last day can't be before the first day.",
  });

export const adminSetHolidayActiveSchema = z.object({
  holidayId: uuidSchema,
  isActive: z.boolean(),
});

export const adminDeleteHolidaySchema = z.object({ holidayId: uuidSchema });

export const adminPricingRuleInputSchema = z
  .object({
    id: uuidSchema.optional(),
    name: z.string().trim().min(2).max(120),
    scope: z.enum(PRICING_RULE_SCOPES),
    serviceType: z.enum(SERVICE_TYPES).optional(),
    vehicleCategory: z.enum(VEHICLE_CATEGORIES).optional(),
    vehicleId: uuidSchema.optional(),
    tourId: uuidSchema.optional(),
    startsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    endsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    adjustmentType: z.enum(PRICING_ADJUSTMENT_TYPES),
    /** Percent, or AUD for a fixed amount. Negative values are discounts. */
    adjustmentAmount: z.preprocess(
      (v) => (v === null || (typeof v === "string" && v.trim() === "") ? undefined : v),
      z.coerce.number("Enter an adjustment.").min(-500_000).max(500_000),
    ),
    priority: z.coerce.number().int().min(0).max(1000).default(10),
  })
  .transform(({ adjustmentAmount, ...data }) => ({
    ...data,
    // Stored as basis points for percent rules and cents for fixed ones: both are 100x.
    adjustmentValue: Math.round(adjustmentAmount * 100),
  }));

const optionalDate = z.preprocess(blankToNull, z.iso.date("Enter a valid date.").nullable());

export const adminCouponInputSchema = z
  .object({
    id: uuidSchema.optional(),
    code: z
      .string()
      .transform(normalizeCouponCode)
      .pipe(
        z
          .string()
          .regex(
            COUPON_CODE_PATTERN,
            "Use 3 to 30 letters, numbers, hyphens or underscores for the code.",
          ),
      ),
    description: z.preprocess(blankToNull, z.string().trim().max(200).nullable()),
    discountType: z.enum(PRICING_ADJUSTMENT_TYPES),
    /** Whole percent, or AUD dollars for a fixed amount. */
    discountValue: z.preprocess(
      blankToNull,
      z.coerce
        .number("Enter a discount.")
        .positive("Enter a discount above zero.")
        .max(100_000, "That discount is too large."),
    ),
    startsOn: optionalDate,
    endsOn: optionalDate,
    minSpend: z.preprocess(
      blankToNull,
      z.coerce.number().min(0.01, "Minimum spend must be above zero.").max(500_000).nullable(),
    ),
    maxUses: z.preprocess(
      blankToNull,
      z.coerce.number().int().min(1, "Total uses must be at least 1.").max(1_000_000).nullable(),
    ),
    appliesTo: z.array(z.enum(COUPON_TARGETS)).min(1, "Choose at least one service."),
  })
  .superRefine((data, ctx) => {
    if (
      data.discountType === "percent" &&
      (!Number.isInteger(data.discountValue) || data.discountValue > 99)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["discountValue"],
        message: "Percentage discounts must be a whole number from 1 to 99.",
      });
    }
    if (data.discountType === "fixed" && dollarsToCents(data.discountValue) < 1) {
      ctx.addIssue({
        code: "custom",
        path: ["discountValue"],
        message: "Enter a discount of at least one cent.",
      });
    }
    if (data.startsOn && data.endsOn && data.endsOn < data.startsOn) {
      ctx.addIssue({
        code: "custom",
        path: ["endsOn"],
        message: "The last day can't be before the first day.",
      });
    }
  })
  .transform(({ minSpend, ...data }) => ({
    ...data,
    discountValue:
      data.discountType === "fixed" ? dollarsToCents(data.discountValue) : data.discountValue,
    minSpendCents: minSpend === null ? null : dollarsToCents(minSpend),
  }));

const uniqueNames = (rows: readonly { name: string }[]) =>
  new Set(rows.map((r) => r.name.toLowerCase())).size === rows.length;

export const adminHotelAddonInputSchema = z.object({
  id: uuidSchema.optional(),
  zoneIds: z.array(uuidSchema).min(1, "Choose at least one destination area."),
  roomTypes: z
    .array(
      z.object({
        name: z.string().trim().min(1, "Enter a name for every room type.").max(80),
        priceCents: z
          .number()
          .int()
          .min(1, "Enter a price above zero for every room type.")
          .max(1_000_000, "Room prices can't be above $10,000 a night."),
      }),
    )
    .min(1, "Add at least one room type.")
    .max(20, "Add up to 20 room types.")
    .refine(uniqueNames, "Each room type needs a different name."),
  extras: z
    .array(
      z.object({
        name: z.string().trim().min(1, "Enter a name for every extra.").max(80),
        priceCents: z
          .number()
          .int()
          .min(0, "Enter a price for every extra. Use 0 if it's free.")
          .max(1_000_000, "Extras can't be above $10,000."),
        group: z.preprocess(blankToNull, z.string().trim().max(60).nullable()),
      }),
    )
    .max(30, "Add up to 30 extras.")
    .refine(uniqueNames, "Each extra needs a different name.")
    // "Meals" and "meals" are one group; the first spelling wins.
    .transform((extras) => {
      const spelling = new Map<string, string>();
      return extras.map((extra) => {
        if (extra.group === null) return extra;
        const key = extra.group.toLowerCase();
        if (!spelling.has(key)) spelling.set(key, extra.group);
        return { ...extra, group: spelling.get(key)! };
      });
    }),
});

export const adminSetHotelAddonActiveSchema = z.object({
  hotelId: uuidSchema,
  isActive: z.boolean(),
});

export const adminSetCouponActiveSchema = z.object({
  couponId: uuidSchema,
  isActive: z.boolean(),
});

export const adminInquiryFilterSchema = z.object({
  status: z.enum(INQUIRY_STATUSES).optional(),
  type: z.enum(INQUIRY_TYPES).optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
});

export const adminInquiryStatusSchema = z.object({
  inquiryId: uuidSchema,
  status: z.enum(INQUIRY_STATUSES),
  adminNotes: z.string().trim().max(2000).optional(),
});

export const adminInquiryNotesSchema = z.object({
  inquiryId: uuidSchema,
  adminNotes: z.string().trim().max(2000),
});

const QUOTATION_MIN_TOTAL_CENTS = 100;
const QUOTATION_MAX_TOTAL_CENTS = 50_000_000;

export function calculateQuotationTotalCents(
  items: readonly InquiryQuotationItem[],
): number {
  return items.reduce((sum, item) => sum + item.priceCents, 0);
}

export function buildQuotationPricingLines(quotation: {
  summaryLabel: string;
  amountCents: number;
  items?: readonly InquiryQuotationItem[];
}): Array<{ label: string; quantity: number; unitCents: number; totalCents: number }> {
  if (quotation.items && quotation.items.length > 0) {
    return quotation.items.map((item) => ({
      label: item.name,
      quantity: 1,
      unitCents: item.priceCents,
      totalCents: item.priceCents,
    }));
  }
  return [
    {
      label: quotation.summaryLabel,
      quantity: 1,
      unitCents: quotation.amountCents,
      totalCents: quotation.amountCents,
    },
  ];
}

export const quotationItemInputSchema = z.object({
  name: z.string().trim().min(1, "Item name is required").max(160),
  priceCents: z.coerce
    .number()
    .int("Price must be a whole number of cents")
    .min(0, "Item price must be $0 or more")
    .max(QUOTATION_MAX_TOTAL_CENTS),
});

export const quotationItemsListSchema = z
  .array(quotationItemInputSchema)
  .min(1, "Add at least one invoice line item")
  .max(30, "Maximum 30 line items per quotation");

const legacyQuotationAmountCentsSchema = z.coerce
  .number()
  .int("Amount must be a whole number of cents")
  .min(QUOTATION_MIN_TOTAL_CENTS, "Total invoice amount must be at least $1.00 AUD")
  .max(QUOTATION_MAX_TOTAL_CENTS, "Total invoice amount cannot exceed $500,000.00 AUD");

export const adminCreateQuotePaymentLinkSchema = z
  .object({
    inquiryId: uuidSchema,
    items: quotationItemsListSchema.optional(),
    amountCents: z.unknown().optional(),
    pickupLocation: z.string().trim().min(2).max(180),
    dropoffLocation: z.string().trim().min(2).max(180),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    passengers: z.coerce.number().int().min(1).max(60),
    summaryLabel: z.string().trim().min(3).max(160),
    notes: z.string().trim().max(1500).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.items !== undefined) {
      const totalCents = calculateQuotationTotalCents(data.items);
      if (totalCents < QUOTATION_MIN_TOTAL_CENTS) {
        ctx.addIssue({
          code: "custom",
          path: ["items"],
          message: "Total invoice amount must be at least $1.00 AUD",
        });
      } else if (totalCents > QUOTATION_MAX_TOTAL_CENTS) {
        ctx.addIssue({
          code: "custom",
          path: ["items"],
          message: "Total invoice amount cannot exceed $500,000.00 AUD",
        });
      }
      return;
    }

    if (data.amountCents === undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["items"],
        message: "Add at least one invoice line item",
      });
      return;
    }

    const parsedAmount = legacyQuotationAmountCentsSchema.safeParse(data.amountCents);
    if (!parsedAmount.success) {
      for (const issue of parsedAmount.error.issues) {
        ctx.addIssue({
          code: "custom",
          path: ["amountCents"],
          message: issue.message,
        });
      }
    }
  })
  .transform((data) => {
    const amountCents =
      data.items !== undefined
        ? calculateQuotationTotalCents(data.items)
        : legacyQuotationAmountCentsSchema.parse(data.amountCents);
    return {
      ...data,
      amountCents,
    };
  });

export const QUOTATION_ADMIN_STATUSES = ["quoted", "converted", "closed"] as const;
export type QuotationAdminStatus = (typeof QUOTATION_ADMIN_STATUSES)[number];

export const adminQuotationFilterSchema = z.object({
  status: z.enum(QUOTATION_ADMIN_STATUSES).optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
});

export const adminCreateDirectQuotationSchema = z
  .object({
    customerName: z.string().trim().min(2, "Customer name is required").max(120),
    customerEmail: z
      .string()
      .trim()
      .pipe(z.email("Enter a valid customer email address"))
      .transform((v) => v.toLowerCase()),
    customerPhone: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? v : undefined))
      .pipe(
        z
          .string()
          .min(6, "Phone number must be at least 6 characters")
          .max(30, "Phone number must be at most 30 characters")
          .optional(),
      ),
    summaryLabel: z
      .string()
      .trim()
      .min(3, "Quotation title must be at least 3 characters")
      .max(160),
    pickupLocation: z.string().trim().min(2, "Pick-up location is required").max(180),
    dropoffLocation: z.string().trim().min(2, "Drop-off location is required").max(180),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Start date must be YYYY-MM-DD"),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "End date must be YYYY-MM-DD"),
    passengers: z.coerce.number().int().min(1).max(60),
    items: quotationItemsListSchema,
    notes: optionalText(1500),
    adminNotes: optionalText(2000),
  })
  .superRefine((data, ctx) => {
    if (data.endDate < data.startDate) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "End date must be on or after the start date",
      });
    }

    const totalCents = calculateQuotationTotalCents(data.items);
    if (totalCents < QUOTATION_MIN_TOTAL_CENTS) {
      ctx.addIssue({
        code: "custom",
        path: ["items"],
        message: "Total invoice amount must be at least $1.00 AUD",
      });
    } else if (totalCents > QUOTATION_MAX_TOTAL_CENTS) {
      ctx.addIssue({
        code: "custom",
        path: ["items"],
        message: "Total invoice amount cannot exceed $500,000.00 AUD",
      });
    }
  })
  .transform((data) => ({
    ...data,
    amountCents: calculateQuotationTotalCents(data.items),
  }));

export const adminFaqInputSchema = z.object({
  id: uuidSchema.optional(),
  question: z.string().trim().min(5).max(240),
  answer: z.string().trim().min(5).max(3000),
  category: z.string().trim().min(2).max(60).default("general"),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
  isPublished: z.boolean().default(true),
});

export const adminGuideInputSchema = z.object({
  id: uuidSchema.optional(),
  slug: slugSchema,
  title: z.string().trim().min(5).max(180),
  excerpt: z.string().trim().min(10).max(400),
  body: z.string().trim().min(20).max(20_000),
  tagsText: z.string().trim().max(300).optional(),
  status: z.enum(GUIDE_POST_STATUSES).default("draft"),
  coverImageUrl: sitePathImageSchema.optional(),
  coverImageAlt: z.string().trim().max(200).optional(),
});

export const CAROUSEL_MAX_HIGHLIGHTS = 4;

export const adminCarouselSlideInputSchema = z.object({
  id: uuidSchema.optional(),
  vehicleId: z.string().uuid("Select a vehicle for this slide."),
  imageUrl: sitePathImageSchema.optional(),
  imageAlt: optionalText(200),
  title: optionalText(120),
  shortName: optionalText(40),
  description: optionalText(400),
  highlightsText: z
    .string()
    .trim()
    .max(600)
    .optional()
    .transform((v) =>
      (v ?? "")
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
    )
    .pipe(
      z
        .array(z.string().max(60, "Keep each highlight under 60 characters."))
        .max(CAROUSEL_MAX_HIGHLIGHTS, `Add at most ${CAROUSEL_MAX_HIGHLIGHTS} highlights.`),
    ),
  priceNote: optionalText(120),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
  isPublished: z.boolean().default(true),
});

export const adminDeleteCarouselSlideSchema = z.object({ id: uuidSchema });

export const adminUpdateUserRoleSchema = z.object({
  userId: z.string().min(1),
  role: z.enum(USER_ROLES),
});

export const adminSiteSettingsSchema = z.object({
  paymentMode: z.enum(PAYMENT_MODES),
  depositPercent: z.coerce.number().int().min(1).max(100),
  freeCancellationHours: z.coerce.number().int().min(0).max(720),
  holdMinutes: z.coerce.number().int().min(30).max(1440),
  outsideValleySurchargePercent: z.coerce.number().int().min(0).max(200),
  roundTripDiscountPercent: z.coerce.number().int().min(0).max(50),
  contactEmail: z.email(),
  contactPhone: z.string().trim().min(5).max(40),
  whatsappNumber: z.string().trim().min(5).max(40),
  businessAddress: z.string().trim().min(5).max(200),
});
