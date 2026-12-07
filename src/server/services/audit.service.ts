import "server-only";
import { and, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/server/db";

export async function recordAuditLog(params: {
  actorUserId: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  await db.insert(schema.auditLog).values({
    actorUserId: params.actorUserId,
    action: params.action,
    entity: params.entity,
    entityId: params.entityId ?? null,
    metadata: params.metadata ?? {},
  });
}

export async function listAuditLogs(limit = 100) {
  return db.query.auditLog.findMany({
    orderBy: [desc(schema.auditLog.createdAt)],
    limit,
    with: {
      actor: {
        columns: { id: true, name: true, email: true, role: true },
      },
    },
  });
}

export async function listAuditLogsPaginated(filters: {
  q?: string;
  entity?: string;
  page?: number;
  pageSize?: number;
} = {}) {
  const pageSize = Math.min(Math.max(filters.pageSize ?? 25, 10), 50);
  const requestedPage = Math.max(filters.page ?? 1, 1);

  const conditions: SQL[] = [];
  if (filters.entity) {
    conditions.push(eq(schema.auditLog.entity, filters.entity));
  }
  if (filters.q) {
    const pattern = `%${filters.q}%`;
    conditions.push(
      or(
        ilike(schema.auditLog.action, pattern),
        ilike(schema.auditLog.entity, pattern),
        ilike(schema.auditLog.entityId, pattern),
      )!,
    );
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined;
  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.auditLog)
    .where(where);

  const totalCount = Number(countRow?.count ?? 0);
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const page = Math.min(requestedPage, totalPages);
  const offset = (page - 1) * pageSize;

  const items = await db.query.auditLog.findMany({
    where,
    orderBy: [desc(schema.auditLog.createdAt)],
    limit: pageSize,
    offset,
    with: {
      actor: {
        columns: { id: true, name: true, email: true, role: true },
      },
    },
  });

  return { items, totalCount, page, pageSize, totalPages };
}
