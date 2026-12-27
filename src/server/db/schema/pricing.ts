import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { vehicle, tour } from "./catalog";
import { audOnly, createdAt, currencyColumn, updatedAt } from "./_shared";
import {
  paymentModeEnum,
  pricingAdjustmentTypeEnum,
  pricingRuleScopeEnum,
  serviceTypeEnum,
  transferZoneKindEnum,
  vehicleCategoryEnum,
} from "./enums";

/** Airports and destination areas used by airport-transfer pricing. */
export const transferZone = pgTable(
  "transfer_zone",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    kind: transferZoneKindEnum("kind").notNull(),
    /** IATA code for airports (KTM, PKR, BWA), null for areas. */
    airportCode: text("airport_code"),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("transfer_zone_slug_idx").on(t.slug),
    check(
      "transfer_zone_airport_code",
      sql`(${t.kind} = 'airport' AND ${t.airportCode} ~ '^[A-Z]{3}$') OR (${t.kind} = 'area' AND ${t.airportCode} IS NULL)`,
    ),
  ],
);

/**
 * Flat, per-vehicle one-way price between an airport and an area for a vehicle
 * category. Tolls and parking included; the same price applies in both
 * directions and at any hour. Round trips are priced by the pricing service.
 */
export const transferRate = pgTable(
  "transfer_rate",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    airportZoneId: uuid("airport_zone_id")
      .notNull()
      .references(() => transferZone.id, { onDelete: "cascade" }),
    destinationZoneId: uuid("destination_zone_id")
      .notNull()
      .references(() => transferZone.id, { onDelete: "cascade" }),
    vehicleCategory: vehicleCategoryEnum("vehicle_category").notNull(),
    priceCents: integer("price_cents").notNull(),
    /** One-way price on dates in the `holiday` table. Null means the normal price. */
    holidayPriceCents: integer("holiday_price_cents"),
    currency: currencyColumn(),
    estimatedDurationMinutes: integer("estimated_duration_minutes").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("transfer_rate_route_category_idx").on(t.airportZoneId, t.destinationZoneId, t.vehicleCategory),
    check("transfer_rate_distinct_zones", sql`${t.airportZoneId} <> ${t.destinationZoneId}`),
    check("transfer_rate_price_non_negative", sql`${t.priceCents} >= 0`),
    check("transfer_rate_holiday_price_non_negative", sql`${t.holidayPriceCents} >= 0`),
    check("transfer_rate_duration_positive", sql`${t.estimatedDurationMinutes} > 0`),
    check("transfer_rate_currency_aud", audOnly),
  ],
);

/**
 * Seasonal / promotional price adjustments over an inclusive range of Nepal
 * calendar dates. `adjustment_value` is basis points for percent rules
 * (1500 = +15%, -1000 = -10%) and AUD cents for fixed rules.
 * How overlapping rules combine is decided by the pricing service (Phase 3).
 */
export const pricingRule = pgTable(
  "pricing_rule",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    scope: pricingRuleScopeEnum("scope").notNull(),
    serviceType: serviceTypeEnum("service_type"),
    vehicleCategory: vehicleCategoryEnum("vehicle_category"),
    vehicleId: uuid("vehicle_id").references(() => vehicle.id, { onDelete: "cascade" }),
    tourId: uuid("tour_id").references(() => tour.id, { onDelete: "cascade" }),
    startsOn: date("starts_on", { mode: "string" }).notNull(),
    endsOn: date("ends_on", { mode: "string" }).notNull(),
    adjustmentType: pricingAdjustmentTypeEnum("adjustment_type").notNull(),
    adjustmentValue: integer("adjustment_value").notNull(),
    priority: integer("priority").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("pricing_rule_active_dates_idx").on(t.isActive, t.startsOn, t.endsOn),
    check("pricing_rule_date_order", sql`${t.endsOn} >= ${t.startsOn}`),
    // A percent rule can never reduce a price to zero or below.
    check(
      "pricing_rule_percent_bounds",
      sql`${t.adjustmentType} <> 'percent' OR ${t.adjustmentValue} BETWEEN -9900 AND 100000`,
    ),
    // Exactly the target column matching the scope is set.
    check(
      "pricing_rule_scope_target",
      sql`(
        (${t.scope} = 'all' AND num_nonnulls(${t.serviceType}, ${t.vehicleCategory}, ${t.vehicleId}, ${t.tourId}) = 0)
        OR (${t.scope} = 'service_type' AND ${t.serviceType} IS NOT NULL AND num_nonnulls(${t.vehicleCategory}, ${t.vehicleId}, ${t.tourId}) = 0)
        OR (${t.scope} = 'vehicle_category' AND ${t.vehicleCategory} IS NOT NULL AND num_nonnulls(${t.serviceType}, ${t.vehicleId}, ${t.tourId}) = 0)
        OR (${t.scope} = 'vehicle' AND ${t.vehicleId} IS NOT NULL AND num_nonnulls(${t.serviceType}, ${t.vehicleCategory}, ${t.tourId}) = 0)
        OR (${t.scope} = 'tour' AND ${t.tourId} IS NOT NULL AND num_nonnulls(${t.serviceType}, ${t.vehicleCategory}, ${t.vehicleId}) = 0)
      )`,
    ),
  ],
);

/** Singleton row (id = 1) of admin-editable business settings. */
export const siteSetting = pgTable(
  "site_setting",
  {
    id: integer("id").primaryKey().default(1),
    paymentMode: paymentModeEnum("payment_mode").notNull().default("full"),
    /** Used only when payment_mode = 'deposit'. */
    depositPercent: integer("deposit_percent").notNull().default(30),
    freeCancellationHours: integer("free_cancellation_hours").notNull().default(24),
    /** Minutes an unpaid checkout stays open before it expires. Matches the Checkout Session expiry. */
    holdMinutes: integer("hold_minutes").notNull().default(30),
    /** Extra percentage applied to rental days driven outside the Kathmandu Valley. */
    outsideValleySurchargePercent: integer("outside_valley_surcharge_percent").notNull().default(0),
    /** Discount on a round-trip transfer versus two one-way transfers. */
    roundTripDiscountPercent: integer("round_trip_discount_percent").notNull().default(0),
    /** How long an airport transfer blocks the vehicle on the calendar. */
    transferBlockMinutes: integer("transfer_block_minutes").notNull().default(180),
    currency: currencyColumn(),
    contactEmail: text("contact_email").notNull(),
    contactPhone: text("contact_phone").notNull(),
    whatsappNumber: text("whatsapp_number").notNull(),
    businessAddress: text("business_address").notNull(),
    updatedByUserId: text("updated_by_user_id").references(() => user.id, { onDelete: "set null" }),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    check("site_setting_singleton", sql`${t.id} = 1`),
    check("site_setting_deposit_percent", sql`${t.depositPercent} BETWEEN 1 AND 100`),
    check("site_setting_cancellation_hours", sql`${t.freeCancellationHours} BETWEEN 0 AND 720`),
    // Stripe Checkout Sessions must expire between 30 minutes and 24 hours after creation.
    check("site_setting_hold_minutes", sql`${t.holdMinutes} BETWEEN 30 AND 1440`),
    check("site_setting_outside_valley", sql`${t.outsideValleySurchargePercent} BETWEEN 0 AND 200`),
    check("site_setting_round_trip", sql`${t.roundTripDiscountPercent} BETWEEN 0 AND 50`),
    check("site_setting_transfer_block", sql`${t.transferBlockMinutes} BETWEEN 30 AND 1440`),
    check("site_setting_currency_aud", audOnly),
  ],
);
