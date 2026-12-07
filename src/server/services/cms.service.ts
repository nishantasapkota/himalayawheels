import "server-only";
import { and, asc, desc, eq } from "drizzle-orm";
import { db, schema } from "@/server/db";

export type SiteSettingsPublic = {
  paymentMode: "full" | "deposit";
  depositPercent: number;
  freeCancellationHours: number;
  holdMinutes: number;
  outsideValleySurchargePercent: number;
  roundTripDiscountPercent: number;
  contactEmail: string;
  contactPhone: string;
  whatsappNumber: string;
  businessAddress: string;
};

const DEFAULT_SETTINGS: SiteSettingsPublic = {
  paymentMode: "full",
  depositPercent: 30,
  freeCancellationHours: 24,
  holdMinutes: 30,
  outsideValleySurchargePercent: 15,
  roundTripDiscountPercent: 10,
  contactEmail: "bookings@example.com",
  contactPhone: "+61 400 000 000",
  whatsappNumber: "+61400000000",
  businessAddress: "Perth, WA, Australia & Kathmandu, Nepal",
};

export async function getSiteSettings(): Promise<SiteSettingsPublic> {
  const rows = await db
    .select()
    .from(schema.siteSetting)
    .where(eq(schema.siteSetting.id, 1))
    .limit(1);

  const row = rows[0];
  if (!row) return DEFAULT_SETTINGS;

  return {
    paymentMode: row.paymentMode,
    depositPercent: row.depositPercent,
    freeCancellationHours: row.freeCancellationHours,
    holdMinutes: row.holdMinutes,
    outsideValleySurchargePercent: row.outsideValleySurchargePercent,
    roundTripDiscountPercent: row.roundTripDiscountPercent,
    contactEmail: row.contactEmail,
    contactPhone: row.contactPhone,
    whatsappNumber: row.whatsappNumber,
    businessAddress: row.businessAddress,
  };
}

export type FaqRecord = typeof schema.faq.$inferSelect;
export type GuidePostRecord = typeof schema.guidePost.$inferSelect;

export async function listPublishedFaqs(): Promise<FaqRecord[]> {
  return db
    .select()
    .from(schema.faq)
    .where(eq(schema.faq.isPublished, true))
    .orderBy(asc(schema.faq.sortOrder), asc(schema.faq.category));
}

export async function listPublishedGuides(): Promise<GuidePostRecord[]> {
  return db
    .select()
    .from(schema.guidePost)
    .where(eq(schema.guidePost.status, "published"))
    .orderBy(desc(schema.guidePost.publishedAt), desc(schema.guidePost.createdAt));
}

export async function getPublishedGuideBySlug(slug: string): Promise<GuidePostRecord | null> {
  const rows = await db
    .select()
    .from(schema.guidePost)
    .where(and(eq(schema.guidePost.slug, slug), eq(schema.guidePost.status, "published")))
    .limit(1);
  return rows[0] ?? null;
}
