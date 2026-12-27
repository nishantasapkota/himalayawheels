import { z } from "zod";
import {
  CUSTOM_ADDRESS_OPTION,
  DRIVER_OPTIONS,
  DRIVING_AREAS,
  getCityTransferRoute,
  TRANSFER_DIRECTIONS,
  TRANSMISSION_PREFERENCES,
  VEHICLE_CATEGORIES,
} from "@/lib/constants";
import { parseNepalDateTime, toNepalDateString } from "@/lib/nepal-time";
import { hotelStayField, validateHotelStay } from "@/server/validators/hotel-stay";

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;
const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
const MAX_ADVANCE_DAYS = 365;
const MAX_RENTAL_DAYS = 60;
const DAY_MS = 24 * 60 * 60 * 1000;

function isValidCalendarDate(dateStr: string): boolean {
  if (!isoDateRegex.test(dateStr)) return false;
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

const isoDateField = z
  .string()
  .regex(isoDateRegex, "Use YYYY-MM-DD format")
  .refine(isValidCalendarDate, "Enter a valid calendar date");

const timeField = z.string().regex(timeRegex, "Use HH:mm format (00:00–23:59)");

function locationField(emptyMessage: string, max = 200) {
  return z
    .string()
    .trim()
    .min(2, emptyMessage)
    .max(max)
    .refine((v) => v !== CUSTOM_ADDRESS_OPTION, "Please enter a custom address.");
}

function validateStartDateBounds(
  startDate: string,
  startTime: string | undefined,
  ctx: z.RefinementCtx,
  requireFutureTime = true,
) {
  const now = new Date();
  const todayNpt = toNepalDateString(now);
  const maxDateNpt = toNepalDateString(new Date(now.getTime() + MAX_ADVANCE_DAYS * DAY_MS));

  if (startDate < todayNpt) {
    ctx.addIssue({
      code: "custom",
      path: ["startDate"],
      message: "Pick-up date cannot be in the past (Nepal Time).",
    });
    return;
  }
  if (startDate > maxDateNpt) {
    ctx.addIssue({
      code: "custom",
      path: ["startDate"],
      message: `Bookings can be made up to ${MAX_ADVANCE_DAYS} days in advance.`,
    });
    return;
  }
  if (requireFutureTime && startTime) {
    const startAt = parseNepalDateTime(startDate, startTime);
    if (startAt.getTime() <= now.getTime()) {
      ctx.addIssue({
        code: "custom",
        path: ["startTime"],
        message: "Pick-up date and time must be in the future (Nepal Time).",
      });
    }
  }
}

function validateRentalRange(
  data: { startDate: string; startTime: string; endDate: string; endTime: string },
  ctx: z.RefinementCtx,
) {
  validateStartDateBounds(data.startDate, data.startTime, ctx, true);

  if (data.endDate < data.startDate) {
    ctx.addIssue({
      code: "custom",
      path: ["endDate"],
      message: "Return date cannot be before pick-up date.",
    });
    return;
  }

  const startAt = parseNepalDateTime(data.startDate, data.startTime);
  const endAt = parseNepalDateTime(data.endDate, data.endTime);

  if (endAt.getTime() <= startAt.getTime()) {
    ctx.addIssue({
      code: "custom",
      path: ["endDate"],
      message: "Return date and time must be after pick-up date and time.",
    });
    return;
  }

  if (endAt.getTime() - startAt.getTime() > MAX_RENTAL_DAYS * DAY_MS) {
    ctx.addIssue({
      code: "custom",
      path: ["endDate"],
      message: `Online vehicle rentals are limited to ${MAX_RENTAL_DAYS} days. Use Custom Quote for longer trips.`,
    });
  }
}

const contactFields = {
  customerName: z.string().trim().min(2, "Please enter your full name").max(120),
  customerEmail: z.email("Please enter a valid email address").max(180),
  customerPhone: z
    .string()
    .trim()
    .min(6, "Please enter a valid phone or WhatsApp number")
    .max(30),
  notes: z.string().trim().max(1000).optional(),
  // Honeypot field: real users never see or fill this.
  website: z.string().max(0, "Invalid submission").optional(),
};

/** Optional discount code; checked again on the server when checkout starts. */
export const couponCodeField = z.string().trim().max(40, "This coupon code isn't valid.").optional();

export const rentalBookingInputSchema = z
  .object({
    serviceType: z.literal("rental"),
    vehicleSlug: z.string().min(1, "Please choose a vehicle"),
    pickupLocation: locationField("Enter a pick-up location"),
    dropoffLocation: locationField("Enter a drop-off location"),
    startDate: isoDateField,
    startTime: timeField.default("09:00"),
    endDate: isoDateField,
    endTime: timeField.default("17:00"),
    passengers: z.coerce.number().int().min(1).max(60),
    transmissionPreference: z.enum(TRANSMISSION_PREFERENCES).default("any"),
    drivingArea: z.enum(DRIVING_AREAS).default("within_valley"),
    driverOption: z.enum(DRIVER_OPTIONS).default("with_driver"),
    ...contactFields,
  })
  .superRefine(validateRentalRange);

export const airportTransferBookingInputSchema = z
  .object({
    serviceType: z.literal("airport_transfer"),
    transferDirection: z.enum(TRANSFER_DIRECTIONS),
    airportSlug: z.string().min(1, "Choose an airport"),
    destinationSlug: z.string().min(1, "Choose a destination area"),
    vehicleCategory: z.enum(VEHICLE_CATEGORIES),
    hotelAddress: locationField("Enter hotel or street address"),
    startDate: isoDateField,
    startTime: timeField.default("10:00"),
    passengers: z.coerce.number().int().min(1).max(60),
    luggageCount: z.coerce.number().int().min(0).max(40).default(2),
    flightNumber: z.string().trim().max(24).optional(),
    trackFlight: z.boolean().default(true),
    hotelStay: hotelStayField,
    couponCode: couponCodeField,
    ...contactFields,
  })
  .superRefine((data, ctx) => {
    validateStartDateBounds(data.startDate, data.startTime, ctx, true);
    validateHotelStay({ ...data, direction: data.transferDirection }, ctx);
  });

export const cityTransferBookingInputSchema = z
  .object({
    serviceType: z.literal("city_transfer"),
    routeSlug: z
      .string()
      .min(1, "Choose a city transfer route")
      .refine((slug) => Boolean(getCityTransferRoute(slug)), "Selected transfer route is not available"),
    vehicleCategory: z.enum(VEHICLE_CATEGORIES),
    pickupLocation: locationField("Enter a pick-up address"),
    dropoffLocation: locationField("Enter a drop-off address"),
    startDate: isoDateField,
    startTime: timeField.default("09:00"),
    passengers: z.coerce.number().int().min(1).max(60),
    luggageCount: z.coerce.number().int().min(0).max(40).default(2),
    couponCode: couponCodeField,
    ...contactFields,
  })
  .superRefine((data, ctx) => {
    validateStartDateBounds(data.startDate, data.startTime, ctx, true);
  });

export const tourBookingInputSchema = z
  .object({
    serviceType: z.literal("tour"),
    tourSlug: z.string().min(1, "Choose a tour package"),
    startDate: isoDateField,
    startTime: timeField.default("08:00"),
    pickupLocation: locationField("Enter hotel or pickup address"),
    passengers: z.coerce.number().int().min(1).max(40),
    selectedAddons: z.array(z.string().trim().min(1).max(120)).max(30).default([]),
    couponCode: couponCodeField,
    ...contactFields,
  })
  .superRefine((data, ctx) => {
    validateStartDateBounds(data.startDate, data.startTime, ctx, false);
  });

/**
 * Only fixed-price services are eligible for direct Stripe Checkout:
 * - airport_transfer (arrival, departure, round_trip)
 * - city_transfer (one-way / point-to-point city transfer)
 * - tour (fixed-price tour packages)
 * Vehicle rentals and airplane tickets are enquiry-only.
 */
export const checkoutBookingInputSchema = z.discriminatedUnion("serviceType", [
  airportTransferBookingInputSchema,
  cityTransferBookingInputSchema,
  tourBookingInputSchema,
]);

export type CheckoutBookingInput = z.infer<typeof checkoutBookingInputSchema>;

export const customTripQuoteInputSchema = z
  .object({
    tourSlug: z.string().trim().max(120).optional(),
    startLocation: locationField("Enter a starting city or custom address"),
    dropoffLocation: z
      .union([locationField("Enter a drop-off location or custom address"), z.literal("")])
      .optional()
      .transform((v) => (v === "" ? undefined : v)),
    destinations: z
      .array(locationField("Enter a destination or custom address"))
      .min(1, "Add at least one destination")
      .max(15, "You can add up to 15 destinations")
      .optional(),
    startDate: isoDateField,
    placesToVisit: z.string().trim().max(500).optional().default(""),
    days: z.coerce.number().int().min(1).max(60),
    passengers: z.coerce.number().int().min(1).max(60),
    ...contactFields,
  })
  .superRefine((data, ctx) => {
    validateStartDateBounds(data.startDate, undefined, ctx, false);
    const hasDestinations = Boolean(data.destinations && data.destinations.length > 0);
    const hasPlaces = Boolean(data.placesToVisit && data.placesToVisit.trim().length >= 3);
    if (!hasDestinations && !hasPlaces) {
      ctx.addIssue({
        code: "custom",
        path: ["destinations"],
        message: "Please add at least one destination for your custom trip.",
      });
    }
  });

export type CustomTripQuoteInput = z.infer<typeof customTripQuoteInputSchema>;

export const pricePreviewInputSchema = z.discriminatedUnion("serviceType", [
  z
    .object({
      serviceType: z.literal("rental"),
      vehicleSlug: z.string().min(1),
      startDate: isoDateField,
      startTime: timeField.default("09:00"),
      endDate: isoDateField,
      endTime: timeField.default("17:00"),
      drivingArea: z.enum(DRIVING_AREAS).default("within_valley"),
      driverOption: z.enum(DRIVER_OPTIONS).default("with_driver"),
    })
    .superRefine(validateRentalRange),
  z
    .object({
      serviceType: z.literal("airport_transfer"),
      transferDirection: z.enum(TRANSFER_DIRECTIONS),
      airportSlug: z.string().min(1),
      destinationSlug: z.string().min(1),
      vehicleCategory: z.enum(VEHICLE_CATEGORIES),
      startDate: isoDateField,
      startTime: timeField.default("10:00"),
      hotelStay: hotelStayField,
    })
    .superRefine((data, ctx) => {
      validateStartDateBounds(data.startDate, data.startTime, ctx, true);
      validateHotelStay({ hotelStay: data.hotelStay, direction: data.transferDirection }, ctx);
    }),
  z
    .object({
      serviceType: z.literal("city_transfer"),
      routeSlug: z
        .string()
        .min(1)
        .refine((slug) => Boolean(getCityTransferRoute(slug)), "Selected transfer route is not available"),
      vehicleCategory: z.enum(VEHICLE_CATEGORIES),
      startDate: isoDateField,
      startTime: timeField.default("09:00"),
    })
    .superRefine((data, ctx) => {
      validateStartDateBounds(data.startDate, data.startTime, ctx, true);
    }),
  z
    .object({
      serviceType: z.literal("tour"),
      tourSlug: z.string().min(1),
      startDate: isoDateField,
      startTime: timeField.default("08:00"),
      selectedAddons: z.array(z.string().trim().min(1).max(120)).max(30).default([]),
    })
    .superRefine((data, ctx) => {
      validateStartDateBounds(data.startDate, data.startTime, ctx, false);
    }),
]);

export type PricePreviewInput = z.infer<typeof pricePreviewInputSchema>;

export const bookingReferenceSchema = z
  .string()
  .trim()
  .regex(/^HW-[0-9A-HJKMNP-TV-Z]{8}$/, "Invalid booking reference");
