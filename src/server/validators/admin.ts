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
} from "@/lib/constants";
import { sitePathImageSchema } from "@/lib/site-content/schema";

const slugSchema = z
  .string()
  .trim()
  .min(2)
  .max(120)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug must be lowercase letters, numbers, and hyphens");

const uuidSchema = z.string().uuid();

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
  amountCents: z.coerce.number().int().min(1).optional(),
  reason: z.string().trim().min(3, "Provide a short refund reason").max(300),
});

export const adminCreateBalanceLinkSchema = z.object({
  bookingId: uuidSchema,
});

export const adminVehicleInputSchema = z.object({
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
  dailyPriceCents: z.coerce.number().int().min(0).max(10_000_000),
  imageUrl: z.string().trim().max(300).optional(),
  featuresText: z.string().trim().max(1000).optional(),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
});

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

export const adminTourInputSchema = z.object({
  id: uuidSchema.optional(),
  slug: slugSchema,
  title: z.string().trim().min(3).max(160),
  summary: z.string().trim().min(10).max(400),
  description: z.string().trim().min(10).max(3000),
  durationDays: z.coerce.number().int().min(1).max(60),
  vehicleType: z.enum(VEHICLE_CATEGORIES),
  maxPassengers: z.coerce.number().int().min(1).max(60),
  basePriceCents: z.coerce.number().int().min(0).max(50_000_000),
  imageUrl: z.string().trim().max(300).optional(),
  tagsText: z.string().trim().max(300).optional(),
  addons: tourAddonsListSchema.default([]),
  requiresQuote: z.boolean().default(false),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
});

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
  });

export const adminPricingRuleInputSchema = z.object({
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
  adjustmentValue: z.coerce.number().int(),
  priority: z.coerce.number().int().min(0).max(1000).default(10),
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

export const adminCreateQuotePaymentLinkSchema = z.object({
  inquiryId: uuidSchema,
  amountCents: z.coerce.number().int().min(100).max(50_000_000),
  pickupLocation: z.string().trim().min(2).max(180),
  dropoffLocation: z.string().trim().min(2).max(180),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  passengers: z.coerce.number().int().min(1).max(60),
  summaryLabel: z.string().trim().min(3).max(160),
  notes: z.string().trim().max(1500).optional(),
});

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

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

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
