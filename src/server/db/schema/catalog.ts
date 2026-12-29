import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { audOnly, createdAt, currencyColumn, type StoredImage, updatedAt } from "./_shared";
import { fuelTypeEnum, transmissionEnum, vehicleCategoryEnum } from "./enums";
import type { VehicleDriverMode } from "../../../lib/constants";

/**
 * A bookable vehicle (driver included, self-drive only, or both). Bookings may overlap on the
 * same row: extra vehicles of the same class are sourced from partner rental services.
 */
export const vehicle = pgTable(
  "vehicle",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    category: vehicleCategoryEnum("category").notNull(),
    description: text("description"),
    seatsMin: integer("seats_min").notNull(),
    seatsMax: integer("seats_max").notNull(),
    bags: integer("bags").notNull(),
    transmission: transmissionEnum("transmission").notNull(),
    fuelType: fuelTypeEnum("fuel_type").notNull(),
    /** Price per 24-hour rental block. */
    dailyPriceCents: integer("daily_price_cents").notNull(),
    /** Daily price on dates in the `holiday` table. Null means the normal price. */
    holidayPriceCents: integer("holiday_price_cents"),
    currency: currencyColumn(),
    images: jsonb("images").$type<StoredImage[]>().notNull().default([]),
    features: text("features").array().notNull().default(sql`'{}'::text[]`),
    driverMode: text("driver_mode").$type<VehicleDriverMode>().notNull().default("with_driver"),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    // Unique index: enforces unique slugs and serves slug lookups.
    uniqueIndex("vehicle_slug_idx").on(t.slug),
    index("vehicle_active_sort_idx").on(t.isActive, t.sortOrder),
    check("vehicle_slug_format", sql`${t.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
    check("vehicle_seats_valid", sql`${t.seatsMin} >= 1 AND ${t.seatsMax} >= ${t.seatsMin}`),
    check("vehicle_bags_non_negative", sql`${t.bags} >= 0`),
    check("vehicle_price_non_negative", sql`${t.dailyPriceCents} >= 0`),
    check("vehicle_holiday_price_non_negative", sql`${t.holidayPriceCents} >= 0`),
    check("vehicle_driver_mode_valid", sql`${t.driverMode} IN ('with_driver', 'self_drive', 'both')`),
    check("vehicle_currency_aud", audOnly),
  ],
);

export type TourItineraryDay = {
  day: number;
  title: string;
  description: string;
  distanceKm?: number;
  overnight?: string;
};

export type TourAddon = {
  name: string;
  priceCents: number;
};

export const tour = pgTable(
  "tour",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    description: text("description").notNull(),
    durationDays: integer("duration_days").notNull(),
    /** Vehicle category the tour runs with; a specific vehicle is assigned per booking. */
    vehicleType: vehicleCategoryEnum("vehicle_type").notNull(),
    /** Group size the flat price covers (one private vehicle). */
    maxPassengers: integer("max_passengers").notNull(),
    /** Flat price per booking (private vehicle/group), not per person. */
    basePriceCents: integer("base_price_cents").notNull(),
    /** Flat price when the tour starts on a `holiday` date. Null means the normal price. */
    holidayPriceCents: integer("holiday_price_cents"),
    currency: currencyColumn(),
    itinerary: jsonb("itinerary").$type<TourItineraryDay[]>().notNull().default([]),
    addons: jsonb("addons").$type<TourAddon[]>().notNull().default([]),
    inclusions: text("inclusions").array().notNull().default(sql`'{}'::text[]`),
    exclusions: text("exclusions").array().notNull().default(sql`'{}'::text[]`),
    images: jsonb("images").$type<StoredImage[]>().notNull().default([]),
    tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
    /** Permit-heavy tours can skip instant checkout and go through the quote flow. */
    requiresQuote: boolean("requires_quote").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("tour_slug_idx").on(t.slug),
    index("tour_active_sort_idx").on(t.isActive, t.sortOrder),
    check("tour_slug_format", sql`${t.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
    check("tour_duration_positive", sql`${t.durationDays} >= 1`),
    check("tour_max_passengers_positive", sql`${t.maxPassengers} >= 1`),
    check("tour_price_non_negative", sql`${t.basePriceCents} >= 0`),
    check("tour_holiday_price_non_negative", sql`${t.holidayPriceCents} >= 0`),
    check("tour_currency_aud", audOnly),
  ],
);
