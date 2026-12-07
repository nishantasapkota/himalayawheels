import { boolean, index, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { createdAt } from "./_shared";

export type AdminNotificationType =
  | "booking_created"
  | "booking_confirmed"
  | "booking_cancelled"
  | "inquiry_created"
  | "payment_needs_review";

export const adminNotification = pgTable(
  "admin_notification",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    type: text("type").$type<AdminNotificationType>().notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    href: text("href").notNull(),
    isRead: boolean("is_read").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [
    index("admin_notification_unread_created_idx").on(t.isRead, t.createdAt),
    index("admin_notification_created_idx").on(t.createdAt),
  ],
);
