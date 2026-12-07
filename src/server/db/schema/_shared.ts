import { sql } from "drizzle-orm";
import { char, timestamp } from "drizzle-orm/pg-core";

/** All money is stored as integer cents in AUD. Enforced per table with a CHECK. */
export const currencyColumn = () => char("currency", { length: 3 }).notNull().default("AUD");

export const createdAt = () =>
  timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow();

/** Updated by the ORM on every update. */
export const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

export const audOnly = sql`currency = 'AUD'`;

/** Shape of an image reference stored in jsonb (the storage key is never a user-supplied file name). */
export type StoredImage = {
  url: string;
  alt: string;
  width?: number;
  height?: number;
};
