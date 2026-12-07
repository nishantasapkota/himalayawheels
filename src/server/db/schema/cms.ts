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
import { createdAt, type StoredImage, updatedAt } from "./_shared";
import { guidePostStatusEnum } from "./enums";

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
