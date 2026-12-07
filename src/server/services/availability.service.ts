import "server-only";
import { and, asc, eq, gte } from "drizzle-orm";
import type { VehicleCategory } from "@/lib/constants";
import { db, schema } from "@/server/db";

/**
 * Half-open interval overlap check: [aStart, aEnd) intersects [bStart, bEnd).
 * Used by the admin fleet calendar to place bookings on days.
 */
export function rangesOverlap(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart.getTime() < bEnd.getTime() && bStart.getTime() < aEnd.getTime();
}

/**
 * Picks the representative vehicle record for a transfer booking: the first active
 * vehicle of the requested category that seats the party.
 *
 * Fleet size is NOT a limit: when our own vehicles are busy the business sources one from
 * partner rental services. So this never checks existing bookings, and any number of
 * bookings may share a vehicle record and time window. The record only fixes the vehicle
 * class and seat capacity for dispatch. Returns null only when no active vehicle in the
 * class can seat that many passengers.
 */
export async function pickVehicleForCategory(params: {
  category: VehicleCategory;
  passengers: number;
}): Promise<{ id: string; name: string; seatsMax: number } | null> {
  const [vehicle] = await db
    .select({
      id: schema.vehicle.id,
      name: schema.vehicle.name,
      seatsMax: schema.vehicle.seatsMax,
    })
    .from(schema.vehicle)
    .where(
      and(
        eq(schema.vehicle.category, params.category),
        eq(schema.vehicle.isActive, true),
        gte(schema.vehicle.seatsMax, params.passengers),
      ),
    )
    .orderBy(asc(schema.vehicle.sortOrder), asc(schema.vehicle.dailyPriceCents))
    .limit(1);

  return vehicle ?? null;
}
