import { count, inArray, sql } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { DEFAULT_CAROUSEL_SLIDES, MAX_CAROUSEL_SLIDES } from "@/lib/fleet-carousel";
import * as schema from "./schema";

export type CarouselSeedResult = { added: string[]; skipped: string[] };

/**
 * Adds the original static carousel slides. Safe to re-run: a slide whose image is already
 * in the carousel is skipped, edits made in the CMS are never overwritten, and the carousel
 * is never filled past MAX_CAROUSEL_SLIDES.
 */
export async function seedDefaultCarouselSlides(
  db: PostgresJsDatabase<typeof schema>,
): Promise<CarouselSeedResult> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('fleet_carousel_slide'))`);

    const vehicles = await tx
      .select({ id: schema.vehicle.id, slug: schema.vehicle.slug })
      .from(schema.vehicle)
      .where(
        inArray(
          schema.vehicle.slug,
          DEFAULT_CAROUSEL_SLIDES.map((slide) => slide.vehicleSlug),
        ),
      );
    const vehicleIdBySlug = new Map(vehicles.map((v) => [v.slug, v.id]));

    const existing = await tx
      .select({ image: schema.fleetCarouselSlide.image })
      .from(schema.fleetCarouselSlide);
    const usedImages = new Set(existing.map((row) => row.image?.url).filter(Boolean));
    const [{ total }] = await tx.select({ total: count() }).from(schema.fleetCarouselSlide);
    let slots = MAX_CAROUSEL_SLIDES - total;

    const result: CarouselSeedResult = { added: [], skipped: [] };
    for (const slide of DEFAULT_CAROUSEL_SLIDES) {
      const vehicleId = vehicleIdBySlug.get(slide.vehicleSlug);
      if (!vehicleId) {
        result.skipped.push(`${slide.shortName} (vehicle "${slide.vehicleSlug}" not found)`);
      } else if (usedImages.has(slide.image.url)) {
        result.skipped.push(`${slide.shortName} (already in the carousel)`);
      } else if (slots <= 0) {
        result.skipped.push(`${slide.shortName} (carousel full at ${MAX_CAROUSEL_SLIDES})`);
      } else {
        await tx.insert(schema.fleetCarouselSlide).values({
          vehicleId,
          image: { ...slide.image },
          title: slide.title,
          shortName: slide.shortName,
          description: slide.description,
          highlights: [...slide.highlights],
          priceNote: null,
          sortOrder: slide.sortOrder,
          isPublished: true,
        });
        slots -= 1;
        result.added.push(slide.shortName);
      }
    }
    return result;
  });
}
