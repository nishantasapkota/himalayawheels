import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  integer,
  pgTable,
  text,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { CouponTarget } from "@/lib/coupons";
import { createdAt, updatedAt } from "./_shared";
import { pricingAdjustmentTypeEnum } from "./enums";

/**
 * Discount codes customers type in before paying online. Uses are counted from the bookings
 * that carry the coupon (see `coupon.service.ts`), so there is no counter to keep in step.
 */
export const coupon = pgTable(
  "coupon",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Always upper case. */
    code: text("code").notNull(),
    /** Internal note for the team; customers never see it. */
    description: text("description"),
    discountType: pricingAdjustmentTypeEnum("discount_type").notNull(),
    /** Whole percent (1-99), or AUD cents for fixed amounts. */
    discountValue: integer("discount_value").notNull(),
    /** Inclusive Nepal calendar dates, checked on the day of checkout. */
    startsOn: date("starts_on", { mode: "string" }),
    endsOn: date("ends_on", { mode: "string" }),
    minSpendCents: integer("min_spend_cents"),
    maxUses: integer("max_uses"),
    appliesTo: text("applies_to").array().$type<CouponTarget[]>().notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("coupon_code_idx").on(t.code),
    check("coupon_code_format", sql`${t.code} ~ '^[A-Z0-9][A-Z0-9_-]{2,29}$'`),
    check(
      "coupon_discount_range",
      sql`(${t.discountType} = 'percent' AND ${t.discountValue} BETWEEN 1 AND 99) OR (${t.discountType} = 'fixed' AND ${t.discountValue} > 0)`,
    ),
    check(
      "coupon_date_order",
      sql`${t.startsOn} IS NULL OR ${t.endsOn} IS NULL OR ${t.endsOn} >= ${t.startsOn}`,
    ),
    check("coupon_min_spend_positive", sql`${t.minSpendCents} IS NULL OR ${t.minSpendCents} > 0`),
    check("coupon_max_uses_positive", sql`${t.maxUses} IS NULL OR ${t.maxUses} > 0`),
    check(
      "coupon_applies_to_valid",
      sql`cardinality(${t.appliesTo}) > 0 AND ${t.appliesTo} <@ ARRAY['tour', 'transfer', 'quotation']::text[]`,
    ),
  ],
);
