import { z } from "zod";
import {
  CUSTOM_ADDRESS_OPTION,
  DRIVER_OPTIONS,
  DRIVING_AREAS,
  TRANSMISSION_PREFERENCES,
  VEHICLE_CATEGORIES,
} from "@/lib/constants";
import { parseNepalDateTime, toNepalDateString } from "@/lib/nepal-time";
import { hotelStayField, validateHotelStay } from "@/server/validators/hotel-stay";

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;
const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
const MAX_ADVANCE_DAYS = 365;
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

export const contactInquirySchema = z.object({
  name: z.string().trim().min(2, "Please enter your name").max(120),
  email: z.email("Please enter a valid email address").max(180),
  phone: z.string().trim().max(30).optional(),
  message: z.string().trim().min(10, "Please share a few details (min 10 characters)").max(2000),
  website: z.string().max(0, "Invalid submission").optional(),
});

export type ContactInquiryInput = z.infer<typeof contactInquirySchema>;

export const flightInquirySchema = z.object({
  tripType: z.enum(["one_way", "return", "multi_city"]),
  from: locationField("Enter departure airport or city", 120),
  to: locationField("Enter destination airport or city", 120),
  departureDate: isoDateField,
  returnDate: z
    .string()
    .trim()
    .refine((v) => v === "" || isValidCalendarDate(v), "Use YYYY-MM-DD format")
    .optional(),
  adults: z.coerce.number().int().min(1).max(20),
  children: z.coerce.number().int().min(0).max(20).default(0),
  infants: z.coerce.number().int().min(0).max(10).default(0),
  cabinClass: z.enum(["economy", "premium_economy", "business", "first"]).default("economy"),
  preferredAirline: z.string().trim().max(80).optional(),
  name: z.string().trim().min(2, "Please enter your name").max(120),
  email: z.email("Please enter a valid email address").max(180),
  phone: z.string().trim().min(6, "Enter a phone or WhatsApp number").max(30),
  notes: z.string().trim().max(1000).optional(),
  website: z.string().max(0, "Invalid submission").optional(),
});

export type FlightInquiryInput = z.infer<typeof flightInquirySchema>;

export const vehicleRentalInquirySchema = z
  .object({
    vehicleSlug: z.string().trim().min(1, "Please choose a vehicle").max(120),
    vehicleName: z.string().trim().max(160).optional(),
    pickupLocation: locationField("Enter a pick-up location or custom address"),
    dropoffLocation: locationField("Enter a drop-off location or custom address"),
    startDate: isoDateField,
    startTime: timeField.default("09:00"),
    endDate: isoDateField,
    endTime: timeField.default("17:00"),
    passengers: z.coerce.number().int().min(1).max(60),
    drivingArea: z.enum(DRIVING_AREAS).default("within_valley"),
    driverOption: z.enum(DRIVER_OPTIONS).default("with_driver"),
    transmissionPreference: z.enum(TRANSMISSION_PREFERENCES).default("any"),
    customerName: z.string().trim().min(2, "Please enter your full name").max(120),
    customerEmail: z.email("Please enter a valid email address").max(180),
    customerPhone: z
      .string()
      .trim()
      .min(6, "Please enter a valid phone or WhatsApp number")
      .max(30),
    notes: z.string().trim().max(1000).optional(),
    website: z.string().max(0, "Invalid submission").optional(),
  })
  .superRefine((data, ctx) => {
    const now = new Date();
    const todayNpt = toNepalDateString(now);
    const maxDateNpt = toNepalDateString(new Date(now.getTime() + MAX_ADVANCE_DAYS * DAY_MS));

    if (data.startDate < todayNpt) {
      ctx.addIssue({
        code: "custom",
        path: ["startDate"],
        message: "Pick-up date cannot be in the past (Nepal Time).",
      });
      return;
    }
    if (data.startDate > maxDateNpt) {
      ctx.addIssue({
        code: "custom",
        path: ["startDate"],
        message: `Enquiries can be submitted up to ${MAX_ADVANCE_DAYS} days in advance.`,
      });
      return;
    }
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
    }
  });

export type VehicleRentalInquiryInput = z.infer<typeof vehicleRentalInquirySchema>;

export const transferInquirySchema = z
  .object({
    transferKind: z.enum(["airport_transfer", "city_transfer"]),
    tripType: z.enum(["arrival", "departure", "one_way", "round_trip"]),
    fromLocation: locationField("Enter pick-up location or airport"),
    toLocation: locationField("Enter drop-off location or airport"),
    hotelAddress: z
      .string()
      .trim()
      .max(200)
      .refine((v) => v !== CUSTOM_ADDRESS_OPTION, "Please enter a valid address.")
      .optional(),
    vehicleCategory: z.enum(VEHICLE_CATEGORIES),
    startDate: isoDateField,
    startTime: timeField.default("09:00"),
    returnDate: z
      .string()
      .trim()
      .refine((v) => v === "" || isValidCalendarDate(v), "Use YYYY-MM-DD format")
      .optional(),
    returnTime: z
      .string()
      .trim()
      .refine((v) => v === "" || timeRegex.test(v), "Use HH:mm format (00:00–23:59)")
      .optional(),
    passengers: z.coerce.number().int().min(1).max(60),
    luggageCount: z.coerce.number().int().min(0).max(40).default(2),
    flightNumber: z.string().trim().max(24).optional(),
    trackFlight: z.boolean().optional(),
    reason: z.string().trim().max(120).optional(),
    hotelStay: hotelStayField,
    customerName: z.string().trim().min(2, "Please enter your full name").max(120),
    customerEmail: z.email("Please enter a valid email address").max(180),
    customerPhone: z
      .string()
      .trim()
      .min(6, "Please enter a valid phone or WhatsApp number")
      .max(30),
    notes: z.string().trim().max(1000).optional(),
    website: z.string().max(0, "Invalid submission").optional(),
  })
  .superRefine((data, ctx) => {
    validateHotelStay(
      {
        ...data,
        direction: data.transferKind === "airport_transfer" ? data.tripType : data.transferKind,
      },
      ctx,
    );
    const now = new Date();
    const todayNpt = toNepalDateString(now);
    const maxDateNpt = toNepalDateString(new Date(now.getTime() + MAX_ADVANCE_DAYS * DAY_MS));

    if (data.startDate < todayNpt) {
      ctx.addIssue({
        code: "custom",
        path: ["startDate"],
        message: "Travel date cannot be in the past (Nepal Time).",
      });
      return;
    }
    if (data.startDate > maxDateNpt) {
      ctx.addIssue({
        code: "custom",
        path: ["startDate"],
        message: `Enquiries can be submitted up to ${MAX_ADVANCE_DAYS} days in advance.`,
      });
      return;
    }
    const startAt = parseNepalDateTime(data.startDate, data.startTime);
    if (startAt.getTime() <= now.getTime()) {
      ctx.addIssue({
        code: "custom",
        path: ["startTime"],
        message: "Pick-up date and time must be in the future (Nepal Time).",
      });
      return;
    }
    if (data.returnDate && data.returnDate < data.startDate) {
      ctx.addIssue({
        code: "custom",
        path: ["returnDate"],
        message: "Return date cannot be before outbound travel date.",
      });
      return;
    }
    if (data.returnDate && data.returnDate === data.startDate && data.returnTime) {
      const returnAt = parseNepalDateTime(data.returnDate, data.returnTime);
      if (returnAt.getTime() <= startAt.getTime()) {
        ctx.addIssue({
          code: "custom",
          path: ["returnTime"],
          message: "Return time must be after outbound pick-up time on the same day.",
        });
      }
    }
  });

export type TransferInquiryInput = z.infer<typeof transferInquirySchema>;
