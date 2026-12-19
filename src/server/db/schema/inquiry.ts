import { sql } from "drizzle-orm";
import { check, index, jsonb, pgTable, text, uuid } from "drizzle-orm/pg-core";
import type {
  DriverOption,
  DrivingArea,
  TransmissionPreference,
  VehicleCategory,
} from "../../../lib/constants";
import { user } from "./auth";
import { createdAt, updatedAt } from "./_shared";
import { inquiryStatusEnum, inquiryTypeEnum } from "./enums";

export type FlightInquiryDetails = {
  kind: "flight_inquiry";
  tripType: "one_way" | "return" | "multi_city";
  from: string;
  to: string;
  departureDate: string;
  returnDate?: string;
  adults: number;
  children: number;
  infants: number;
  cabinClass: "economy" | "premium_economy" | "business" | "first";
  preferredAirline?: string;
};

export type CustomTripDetails = {
  kind: "custom_trip";
  startLocation: string;
  dropoffLocation?: string;
  destinations?: string[];
  startDate: string;
  placesToVisit: string;
  days: number;
  passengers: number;
  tourSlug?: string;
  notes?: string;
};

export type VehicleRentalInquiryDetails = {
  kind: "vehicle_rental";
  vehicleSlug: string;
  vehicleName: string;
  vehicleCategory?: VehicleCategory;
  pickupLocation: string;
  dropoffLocation: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  passengers: number;
  drivingArea: DrivingArea;
  driverOption?: DriverOption;
  transmissionPreference: TransmissionPreference;
  notes?: string;
};

/**
 * Type-specific inquiry fields. Always validated with a discriminated Zod schema
 * before insert; contact/quote inquiries carry no extra details.
 */
export type InquiryDetails =
  | FlightInquiryDetails
  | CustomTripDetails
  | VehicleRentalInquiryDetails;

export type InquiryQuotationItem = {
  name: string;
  priceCents: number;
};

export type InquiryQuotation = {
  amountCents: number;
  currency: "AUD";
  summaryLabel: string;
  items?: InquiryQuotationItem[];
  pickupLocation: string;
  dropoffLocation: string;
  startDate: string;
  endDate: string;
  passengers: number;
  notes?: string;
  quotedAt: string;
  quotedByUserId: string;
};

export const inquiry = pgTable(
  "inquiry",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    type: inquiryTypeEnum("type").notNull(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    phone: text("phone"),
    message: text("message").notNull(),
    metadata: jsonb("metadata").$type<InquiryDetails>(),
    quotation: jsonb("quotation").$type<InquiryQuotation>(),
    status: inquiryStatusEnum("status").notNull().default("new"),
    adminNotes: text("admin_notes"),
    assignedToUserId: text("assigned_to_user_id").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("inquiry_status_created_idx").on(t.status, t.createdAt),
    index("inquiry_type_idx").on(t.type),
    // Customer account pages look inquiries up by email, case-insensitively (migration 0008).
    index("inquiry_email_lower_idx").on(sql`lower(${t.email})`),
    // Unfiltered admin lists order by newest first (migration 0008).
    index("inquiry_created_at_idx").on(t.createdAt),
    check(
      "inquiry_metadata_matches_type",
      sql`(${t.type} NOT IN ('contact', 'quote')) = (${t.metadata} IS NOT NULL)`,
    ),
  ],
);
