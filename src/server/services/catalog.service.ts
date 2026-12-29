import "server-only";
import { and, asc, desc, eq, gte, ilike, inArray, or, type SQL } from "drizzle-orm";
import { db, schema } from "@/server/db";
import type { TourFilterInput, VehicleFilterInput } from "@/server/validators/catalog";

export type VehicleRecord = typeof schema.vehicle.$inferSelect;
export type TourRecord = typeof schema.tour.$inferSelect;
export type TransferZoneRecord = typeof schema.transferZone.$inferSelect;

export type TransferRateWithZones = {
  id: string;
  airportCode: string;
  airportName: string;
  airportSlug: string;
  destinationName: string;
  destinationSlug: string;
  vehicleCategory: (typeof schema.transferRate.$inferSelect)["vehicleCategory"];
  priceCents: number;
  estimatedDurationMinutes: number;
};

export async function listVehicles(filters?: Partial<VehicleFilterInput>): Promise<VehicleRecord[]> {
  const conditions: SQL[] = [eq(schema.vehicle.isActive, true)];

  if (filters?.category) {
    conditions.push(eq(schema.vehicle.category, filters.category));
  }

  if (filters?.transmission && filters.transmission !== "any") {
    conditions.push(
      or(
        eq(schema.vehicle.transmission, filters.transmission),
        eq(schema.vehicle.transmission, "both"),
      )!,
    );
  }

  if (filters?.passengers) {
    conditions.push(gte(schema.vehicle.seatsMax, filters.passengers));
  }

  if (filters?.driverMode === "self_drive") {
    conditions.push(inArray(schema.vehicle.driverMode, ["self_drive", "both"]));
  } else if (filters?.driverMode === "with_driver") {
    conditions.push(inArray(schema.vehicle.driverMode, ["with_driver", "both"]));
  } else if (filters?.driverMode === "both") {
    conditions.push(eq(schema.vehicle.driverMode, "both"));
  } else if (filters?.selfDrive) {
    conditions.push(inArray(schema.vehicle.driverMode, ["self_drive", "both"]));
  }

  if (filters?.q) {
    const pattern = `%${filters.q}%`;
    conditions.push(
      or(ilike(schema.vehicle.name, pattern), ilike(schema.vehicle.description, pattern))!,
    );
  }

  const orderBy =
    filters?.sort === "price_asc"
      ? [asc(schema.vehicle.dailyPriceCents), asc(schema.vehicle.sortOrder)]
      : filters?.sort === "price_desc"
        ? [desc(schema.vehicle.dailyPriceCents), asc(schema.vehicle.sortOrder)]
        : filters?.sort === "seats_desc"
          ? [desc(schema.vehicle.seatsMax), asc(schema.vehicle.sortOrder)]
          : [asc(schema.vehicle.sortOrder), asc(schema.vehicle.dailyPriceCents)];

  return db
    .select()
    .from(schema.vehicle)
    .where(and(...conditions))
    .orderBy(...orderBy);
}

export async function getVehicleBySlug(slug: string): Promise<VehicleRecord | null> {
  const rows = await db
    .select()
    .from(schema.vehicle)
    .where(and(eq(schema.vehicle.slug, slug), eq(schema.vehicle.isActive, true)))
    .limit(1);
  return rows[0] ?? null;
}

export async function listTours(filters?: Partial<TourFilterInput>): Promise<TourRecord[]> {
  const conditions: SQL[] = [eq(schema.tour.isActive, true)];

  if (filters?.vehicleType) {
    conditions.push(eq(schema.tour.vehicleType, filters.vehicleType));
  }

  const rows = await db
    .select()
    .from(schema.tour)
    .where(and(...conditions))
    .orderBy(asc(schema.tour.sortOrder), asc(schema.tour.durationDays));

  if (filters?.tag) {
    const tagLower = filters.tag.toLowerCase();
    return rows.filter((t) => t.tags.some((tag) => tag.toLowerCase() === tagLower));
  }

  return rows;
}

export async function getTourBySlug(slug: string): Promise<TourRecord | null> {
  const rows = await db
    .select()
    .from(schema.tour)
    .where(and(eq(schema.tour.slug, slug), eq(schema.tour.isActive, true)))
    .limit(1);
  return rows[0] ?? null;
}

export async function listTransferCatalog(): Promise<{
  airports: TransferZoneRecord[];
  areas: TransferZoneRecord[];
  rates: TransferRateWithZones[];
}> {
  const [zones, rawRates] = await Promise.all([
    db
      .select()
      .from(schema.transferZone)
      .where(eq(schema.transferZone.isActive, true))
      .orderBy(asc(schema.transferZone.sortOrder), asc(schema.transferZone.name)),
    db
      .select()
      .from(schema.transferRate)
      .where(eq(schema.transferRate.isActive, true))
      .orderBy(asc(schema.transferRate.priceCents)),
  ]);

  const zoneMap = new Map(zones.map((z) => [z.id, z]));
  const airports = zones.filter((z) => z.kind === "airport");
  const areas = zones.filter((z) => z.kind === "area");

  const rates: TransferRateWithZones[] = [];
  for (const rate of rawRates) {
    const airport = zoneMap.get(rate.airportZoneId);
    const destination = zoneMap.get(rate.destinationZoneId);
    if (!airport || !destination || !airport.airportCode) continue;

    rates.push({
      id: rate.id,
      airportCode: airport.airportCode,
      airportName: airport.name,
      airportSlug: airport.slug,
      destinationName: destination.name,
      destinationSlug: destination.slug,
      vehicleCategory: rate.vehicleCategory,
      priceCents: rate.priceCents,
      estimatedDurationMinutes: rate.estimatedDurationMinutes,
    });
  }

  return { airports, areas, rates };
}

export async function listSitemapEntries(): Promise<{
  vehicles: Array<{ slug: string; updatedAt: Date }>;
  tours: Array<{ slug: string; updatedAt: Date }>;
  guides: Array<{ slug: string; updatedAt: Date }>;
}> {
  const [vehicles, tours, guides] = await Promise.all([
    db
      .select({ slug: schema.vehicle.slug, updatedAt: schema.vehicle.updatedAt })
      .from(schema.vehicle)
      .where(eq(schema.vehicle.isActive, true)),
    db
      .select({ slug: schema.tour.slug, updatedAt: schema.tour.updatedAt })
      .from(schema.tour)
      .where(eq(schema.tour.isActive, true)),
    db
      .select({ slug: schema.guidePost.slug, updatedAt: schema.guidePost.updatedAt })
      .from(schema.guidePost)
      .where(eq(schema.guidePost.status, "published")),
  ]);

  return { vehicles, tours, guides };
}
