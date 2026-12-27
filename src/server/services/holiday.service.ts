import "server-only";
import { and, asc, desc, eq, gte, lt, lte, sql } from "drizzle-orm";
import type { z } from "zod";
import { toNepalDateString } from "@/lib/nepal-time";
import { db, schema } from "@/server/db";
import { recordAuditLog } from "@/server/services/audit.service";
import type { adminHolidayInputSchema } from "@/server/validators/admin";

export type HolidayRecord = typeof schema.holiday.$inferSelect;

/** Switched-on holidays touching the given Nepal dates (inclusive), earliest first. */
export async function listActiveHolidaysBetween(from: string, to: string): Promise<HolidayRecord[]> {
  return db
    .select()
    .from(schema.holiday)
    .where(
      and(
        eq(schema.holiday.isActive, true),
        lte(schema.holiday.startsOn, to),
        gte(schema.holiday.endsOn, from),
      ),
    )
    .orderBy(asc(schema.holiday.startsOn), asc(schema.holiday.name));
}

/** The admin list: entries still to finish, soonest first, or past ones, latest first. */
export async function listAdminHolidaysPaginated(
  filters: { past?: boolean; page?: number; pageSize?: number } = {},
) {
  const pageSize = Math.min(Math.max(filters.pageSize ?? 20, 10), 50);
  const today = toNepalDateString(new Date());
  const where = filters.past
    ? lt(schema.holiday.endsOn, today)
    : gte(schema.holiday.endsOn, today);

  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.holiday)
    .where(where);
  const totalCount = countRow?.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const page = Math.min(Math.max(filters.page ?? 1, 1), totalPages);

  const items = await db
    .select()
    .from(schema.holiday)
    .where(where)
    .orderBy(
      filters.past ? desc(schema.holiday.startsOn) : asc(schema.holiday.startsOn),
      asc(schema.holiday.id),
    )
    .limit(pageSize)
    .offset((page - 1) * pageSize);

  return { items, totalCount, page, pageSize, totalPages };
}

export async function adminUpsertHoliday(
  actorUserId: string,
  input: z.infer<typeof adminHolidayInputSchema>,
): Promise<void> {
  const { id, ...values } = input;
  const [row] = id
    ? await db
        .update(schema.holiday)
        .set(values)
        .where(eq(schema.holiday.id, id))
        .returning({ id: schema.holiday.id })
    : await db.insert(schema.holiday).values(values).returning({ id: schema.holiday.id });
  if (!row) throw new Error("This holiday no longer exists.");

  await recordAuditLog({
    actorUserId,
    action: id ? "holiday.update" : "holiday.create",
    entity: "holiday",
    entityId: row.id,
    metadata: values,
  });
}

export async function adminSetHolidayActive(
  actorUserId: string,
  holidayId: string,
  isActive: boolean,
): Promise<void> {
  const [row] = await db
    .update(schema.holiday)
    .set({ isActive })
    .where(eq(schema.holiday.id, holidayId))
    .returning({ name: schema.holiday.name });
  if (!row) throw new Error("This holiday no longer exists.");

  await recordAuditLog({
    actorUserId,
    action: isActive ? "holiday.activate" : "holiday.deactivate",
    entity: "holiday",
    entityId: holidayId,
    metadata: { name: row.name },
  });
}

export async function adminDeleteHoliday(actorUserId: string, holidayId: string): Promise<void> {
  const [row] = await db
    .delete(schema.holiday)
    .where(eq(schema.holiday.id, holidayId))
    .returning({
      name: schema.holiday.name,
      startsOn: schema.holiday.startsOn,
      endsOn: schema.holiday.endsOn,
    });
  if (!row) throw new Error("This holiday no longer exists.");

  await recordAuditLog({
    actorUserId,
    action: "holiday.delete",
    entity: "holiday",
    entityId: holidayId,
    metadata: row,
  });
}
