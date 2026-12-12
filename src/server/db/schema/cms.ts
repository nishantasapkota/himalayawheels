import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { vehicle } from "./catalog";
import { createdAt, type StoredImage, updatedAt } from "./_shared";
import { guidePostStatusEnum } from "./enums";

/**
 * A slide in the homepage fleet carousel. Each slide points at a vehicle: price, seats and
 * links always come live from that vehicle. The text fields are optional overrides; when
 * null the vehicle's own name, description and features are shown.
 */
export const fleetCarouselSlide = pgTable(
  "fleet_carousel_slide",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    vehicleId: uuid("vehicle_id")
      .notNull()
      .references(() => vehicle.id, { onDelete: "cascade" }),
    /** Null means "use the vehicle's first image". */
    image: jsonb("image").$type<StoredImage>(),
    title: text("title"),
    shortName: text("short_name"),
    description: text("description"),
    /** Empty means "use the vehicle's first features". */
    highlights: text("highlights").array().notNull().default(sql`'{}'::text[]`),
    priceNote: text("price_note"),
    sortOrder: integer("sort_order").notNull().default(0),
    isPublished: boolean("is_published").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("fleet_carousel_slide_published_sort_idx").on(t.isPublished, t.sortOrder),
    index("fleet_carousel_slide_vehicle_idx").on(t.vehicleId),
  ],
);

/** `answer` is Markdown and must be rendered through the sanitising renderer, never as raw HTML. */
export const faq = pgTable(
  "faq",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    question: text("question").notNull(),
    answer: text("answer").notNull(),
    category: text("category").notNull().default("general"),
    sortOrder: integer("sort_order").notNull().default(0),
    isPublished: boolean("is_published").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("faq_published_sort_idx").on(t.isPublished, t.category, t.sortOrder)],
);

/** `body` is Markdown and must be rendered through the sanitising renderer, never as raw HTML. */
export const guidePost = pgTable(
  "guide_post",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    excerpt: text("excerpt").notNull(),
    body: text("body").notNull(),
    coverImage: jsonb("cover_image").$type<StoredImage>(),
    tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
    status: guidePostStatusEnum("status").notNull().default("draft"),
    publishedAt: timestamp("published_at", { withTimezone: true, mode: "date" }),
    authorUserId: text("author_user_id").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("guide_post_slug_idx").on(t.slug),
    index("guide_post_status_published_idx").on(t.status, t.publishedAt),
    check("guide_post_slug_format", sql`${t.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
    check("guide_post_published_at", sql`${t.status} <> 'published' OR ${t.publishedAt} IS NOT NULL`),
  ],
);

/**
 * CMS-managed copy for one section of the public site (see `src/lib/site-content`). A missing
 * row means the section shows its built-in defaults.
 */
export const siteContent = pgTable("site_content", {
  key: text("key").primaryKey(),
  data: jsonb("data").$type<Record<string, unknown>>().notNull(),
  updatedByUserId: text("updated_by_user_id").references(() => user.id, { onDelete: "set null" }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});
