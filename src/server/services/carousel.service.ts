import "server-only";
import { and, asc, count, eq, sql } from "drizzle-orm";
import type { z } from "zod";
import {
  type FleetCarouselItem,
  MAX_CAROUSEL_SLIDES,
  toFleetCarouselItem,
} from "@/lib/fleet-carousel";
import { db, schema } from "@/server/db";
import { isMissingTableError } from "@/server/db/errors";
import { recordAuditLog } from "@/server/services/audit.service";
import type { adminCarouselSlideInputSchema } from "@/server/validators/admin";

const slideColumns = {
  id: schema.fleetCarouselSlide.id,
  vehicleId: schema.fleetCarouselSlide.vehicleId,
  image: schema.fleetCarouselSlide.image,
  title: schema.fleetCarouselSlide.title,
  shortName: schema.fleetCarouselSlide.shortName,
  description: schema.fleetCarouselSlide.description,
  highlights: schema.fleetCarouselSlide.highlights,
  priceNote: schema.fleetCarouselSlide.priceNote,
  sortOrder: schema.fleetCarouselSlide.sortOrder,
  isPublished: schema.fleetCarouselSlide.isPublished,
};

const vehicleColumns = {
  id: schema.vehicle.id,
  slug: schema.vehicle.slug,
  name: schema.vehicle.name,
  category: schema.vehicle.category,
  description: schema.vehicle.description,
  seatsMin: schema.vehicle.seatsMin,
  seatsMax: schema.vehicle.seatsMax,
  bags: schema.vehicle.bags,
  transmission: schema.vehicle.transmission,
  fuelType: schema.vehicle.fuelType,
  dailyPriceCents: schema.vehicle.dailyPriceCents,
  driverMode: schema.vehicle.driverMode,
  images: schema.vehicle.images,
  features: schema.vehicle.features,
  isActive: schema.vehicle.isActive,
};

/**
 * Published slides whose vehicle is active, ready for the homepage carousel. Returns an
 * empty list (so the homepage falls back to its built-in classes) if migration 0010 has not
 * been applied, instead of taking the homepage down.
 */
export async function listPublishedCarouselItems(): Promise<FleetCarouselItem[]> {
  try {
    const rows = await db
      .select({ slide: slideColumns, vehicle: vehicleColumns })
      .from(schema.fleetCarouselSlide)
      .innerJoin(schema.vehicle, eq(schema.fleetCarouselSlide.vehicleId, schema.vehicle.id))
      .where(
        and(eq(schema.fleetCarouselSlide.isPublished, true), eq(schema.vehicle.isActive, true)),
      )
      .orderBy(asc(schema.fleetCarouselSlide.sortOrder), asc(schema.fleetCarouselSlide.createdAt))
      .limit(MAX_CAROUSEL_SLIDES);

    return rows.map((row, idx) => toFleetCarouselItem(row.slide, row.vehicle, idx));
  } catch (err) {
    if (!isMissingTableError(err)) throw err;
    console.warn("[carousel] fleet_carousel_slide table missing; run pnpm db:migrate.");
    return [];
  }
}

export type AdminCarouselSlideRow = {
  slide: typeof schema.fleetCarouselSlide.$inferSelect;
  vehicle: {
    id: string;
    slug: string;
    name: string;
    dailyPriceCents: number;
    images: { url: string; alt: string }[];
    isActive: boolean;
  };
};

export async function listCarouselSlidesAdmin(): Promise<AdminCarouselSlideRow[]> {
  return db
    .select({
      slide: schema.fleetCarouselSlide,
      vehicle: {
        id: schema.vehicle.id,
        slug: schema.vehicle.slug,
        name: schema.vehicle.name,
        dailyPriceCents: schema.vehicle.dailyPriceCents,
        images: schema.vehicle.images,
        isActive: schema.vehicle.isActive,
      },
    })
    .from(schema.fleetCarouselSlide)
    .innerJoin(schema.vehicle, eq(schema.fleetCarouselSlide.vehicleId, schema.vehicle.id))
    .orderBy(asc(schema.fleetCarouselSlide.sortOrder), asc(schema.fleetCarouselSlide.createdAt));
}

/** Every vehicle (active or not) with the fields the slide editor previews. */
export async function listCarouselVehicleOptions() {
  return db
    .select(vehicleColumns)
    .from(schema.vehicle)
    .orderBy(asc(schema.vehicle.sortOrder), asc(schema.vehicle.name));
}

export async function adminUpsertCarouselSlide(
  actorUserId: string,
  input: z.infer<typeof adminCarouselSlideInputSchema>,
) {
  const [vehicle] = await db
    .select({ id: schema.vehicle.id, name: schema.vehicle.name })
    .from(schema.vehicle)
    .where(eq(schema.vehicle.id, input.vehicleId))
    .limit(1);
  if (!vehicle) throw new Error("The selected vehicle no longer exists.");

  const values = {
    vehicleId: input.vehicleId,
    image: input.imageUrl ? { url: input.imageUrl, alt: input.imageAlt ?? vehicle.name } : null,
    title: input.title ?? null,
    shortName: input.shortName ?? null,
    description: input.description ?? null,
    highlights: input.highlightsText,
    priceNote: input.priceNote ?? null,
    sortOrder: input.sortOrder,
    isPublished: input.isPublished,
  };

  if (input.id) {
    const updated = await db
      .update(schema.fleetCarouselSlide)
      .set(values)
      .where(eq(schema.fleetCarouselSlide.id, input.id))
      .returning({ id: schema.fleetCarouselSlide.id });
    if (updated.length === 0) throw new Error("Carousel slide not found.");

    await recordAuditLog({
      actorUserId,
      action: "carousel_slide.update",
      entity: "fleet_carousel_slide",
      entityId: input.id,
      metadata: { vehicleId: input.vehicleId, isPublished: input.isPublished },
    });
    return;
  }

  const created = await db.transaction(async (tx) => {
    // Serialise creates so two staff adding at once cannot both pass the limit.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('fleet_carousel_slide'))`);
    const [{ total }] = await tx.select({ total: count() }).from(schema.fleetCarouselSlide);
    if (total >= MAX_CAROUSEL_SLIDES) {
      throw new Error(
        `The carousel holds at most ${MAX_CAROUSEL_SLIDES} slides. Delete one before adding another.`,
      );
    }
    const [row] = await tx
      .insert(schema.fleetCarouselSlide)
      .values(values)
      .returning({ id: schema.fleetCarouselSlide.id });
    return row;
  });

  await recordAuditLog({
    actorUserId,
    action: "carousel_slide.create",
    entity: "fleet_carousel_slide",
    entityId: created.id,
    metadata: { vehicleId: input.vehicleId, isPublished: input.isPublished },
  });
}

export async function adminDeleteCarouselSlide(actorUserId: string, id: string) {
  const deleted = await db
    .delete(schema.fleetCarouselSlide)
    .where(eq(schema.fleetCarouselSlide.id, id))
    .returning({ id: schema.fleetCarouselSlide.id, vehicleId: schema.fleetCarouselSlide.vehicleId });
  if (deleted.length === 0) throw new Error("Carousel slide not found.");

  await recordAuditLog({
    actorUserId,
    action: "carousel_slide.delete",
    entity: "fleet_carousel_slide",
    entityId: id,
    metadata: { vehicleId: deleted[0].vehicleId },
  });
}
