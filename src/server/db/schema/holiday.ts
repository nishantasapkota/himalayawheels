import { sql } from "drizzle-orm";
import { boolean, check, date, index, pgTable, text, uuid } from "drizzle-orm/pg-core";
import type { HolidayKind } from "@/lib/holidays";
import { createdAt, updatedAt } from "./_shared";

/**
 * Holidays and peak seasons. Travel on these dates uses a service's holiday price when it has
 * one (`vehicle`, `tour` and `transfer_rate`). Entries may overlap and can be any time ahead.
 */
export const holiday = pgTable(
  "holiday",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Shown to customers next to the holiday price. */
    name: text("name").notNull(),
    kind: text("kind").$type<HolidayKind>().notNull(),
    /** Inclusive Nepal calendar dates. */
    startsOn: date("starts_on", { mode: "string" }).notNull(),
    endsOn: date("ends_on", { mode: "string" }).notNull(),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("holiday_dates_idx").on(t.startsOn, t.endsOn),
    check("holiday_kind_valid", sql`${t.kind} IN ('holiday', 'peak_season')`),
    check("holiday_date_order", sql`${t.endsOn} >= ${t.startsOn}`),
  ],
);
