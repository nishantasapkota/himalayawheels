import { sql } from "drizzle-orm";
import { boolean, check, jsonb, pgTable, text, uuid } from "drizzle-orm/pg-core";
import type { HotelExtra, HotelRoomType } from "@/lib/hotel-addons";
import { createdAt, updatedAt } from "./_shared";

/**
 * Hotel rooms customers can add to an airport transfer, set up once per destination area.
 * Bookings keep the priced lines in their pricing snapshot, so edits never change them.
 */
export const hotelAddon = pgTable(
  "hotel_addon",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Not asked for or shown anywhere; filled in because the column is required. */
    name: text("name").notNull().$defaultFn(() => "Hotel stay"),
    description: text("description"),
    /** `transfer_zone` ids of the destination areas these rooms are offered in. */
    zoneIds: uuid("zone_ids").array().notNull(),
    roomTypes: jsonb("room_types").$type<HotelRoomType[]>().notNull(),
    extras: jsonb("extras").$type<HotelExtra[]>().notNull().default([]),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("hotel_addon_has_zone", sql`cardinality(${t.zoneIds}) > 0`),
    check(
      "hotel_addon_has_room_type",
      sql`jsonb_typeof(${t.roomTypes}) = 'array' AND ${t.roomTypes} <> '[]'::jsonb`,
    ),
  ],
);
