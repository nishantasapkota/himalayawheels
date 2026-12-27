import "server-only";
import { and, arrayOverlaps, asc, eq, inArray, ne } from "drizzle-orm";
import type { z } from "zod";
import { type HotelStay, priceHotelStay } from "@/lib/hotel-addons";
import { db, schema } from "@/server/db";
import { recordAuditLog } from "@/server/services/audit.service";
import type { adminHotelAddonInputSchema } from "@/server/validators/admin";

export async function listActiveHotelAddons() {
  return db
    .select()
    .from(schema.hotelAddon)
    .where(eq(schema.hotelAddon.isActive, true))
    .orderBy(asc(schema.hotelAddon.createdAt), asc(schema.hotelAddon.id));
}

/**
 * Prices a stay from the current rates. `zoneId` is the destination area when known;
 * enquiries for custom routes don't have one.
 */
export async function quoteHotelStay(stay: HotelStay, zoneId?: string) {
  const [hotel] = await db
    .select()
    .from(schema.hotelAddon)
    .where(and(eq(schema.hotelAddon.id, stay.hotelId), eq(schema.hotelAddon.isActive, true)))
    .limit(1);
  if (!hotel || (zoneId && !hotel.zoneIds.includes(zoneId))) {
    throw new Error("Hotel stays are no longer available here. Please remove it and try again.");
  }
  const priced = priceHotelStay(hotel, stay);
  if (!priced.ok) throw new Error(priced.error);
  return priced;
}

export async function listAdminHotelAddons() {
  const [hotels, areas] = await Promise.all([
    db
      .select()
      .from(schema.hotelAddon)
      .orderBy(asc(schema.hotelAddon.createdAt), asc(schema.hotelAddon.id)),
    db
      .select({
        id: schema.transferZone.id,
        name: schema.transferZone.name,
        isActive: schema.transferZone.isActive,
      })
      .from(schema.transferZone)
      .where(eq(schema.transferZone.kind, "area"))
      .orderBy(asc(schema.transferZone.sortOrder), asc(schema.transferZone.name)),
  ]);
  return { hotels, areas };
}

export async function adminUpsertHotelAddon(
  actorUserId: string,
  input: z.infer<typeof adminHotelAddonInputSchema>,
): Promise<void> {
  const { id, ...values } = input;

  // Customers choose a room type, not a hotel, so an area can only have one set of rooms.
  const [clash] = await db
    .select({ zoneIds: schema.hotelAddon.zoneIds })
    .from(schema.hotelAddon)
    .where(
      and(
        arrayOverlaps(schema.hotelAddon.zoneIds, values.zoneIds),
        id ? ne(schema.hotelAddon.id, id) : undefined,
      ),
    )
    .limit(1);
  if (clash) {
    const taken = await db
      .select({ name: schema.transferZone.name })
      .from(schema.transferZone)
      .where(
        inArray(
          schema.transferZone.id,
          clash.zoneIds.filter((zoneId) => values.zoneIds.includes(zoneId)),
        ),
      );
    throw new Error(
      `${taken.map((zone) => zone.name).join(" and ")} already has hotel rooms. Edit those instead.`,
    );
  }

  const [row] = id
    ? await db
        .update(schema.hotelAddon)
        .set(values)
        .where(eq(schema.hotelAddon.id, id))
        .returning({ id: schema.hotelAddon.id })
    : await db.insert(schema.hotelAddon).values(values).returning({ id: schema.hotelAddon.id });
  if (!row) throw new Error("Hotel add-on not found.");

  await recordAuditLog({
    actorUserId,
    action: id ? "hotel_addon.update" : "hotel_addon.create",
    entity: "hotel_addon",
    entityId: row.id,
    metadata: values,
  });
}

export async function adminSetHotelAddonActive(
  actorUserId: string,
  hotelId: string,
  isActive: boolean,
): Promise<void> {
  const [row] = await db
    .update(schema.hotelAddon)
    .set({ isActive })
    .where(eq(schema.hotelAddon.id, hotelId))
    .returning({ id: schema.hotelAddon.id });
  if (!row) throw new Error("Hotel add-on not found.");

  await recordAuditLog({
    actorUserId,
    action: isActive ? "hotel_addon.activate" : "hotel_addon.deactivate",
    entity: "hotel_addon",
    entityId: hotelId,
  });
}
