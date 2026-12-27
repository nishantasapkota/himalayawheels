import Link from "next/link";
import { Suspense } from "react";
import { AdminPaginationBar } from "@/components/admin/admin-pagination-bar";
import {
  ADMIN_BUTTON_TACTILE_CLASS,
  ADMIN_FILTER_BAR_CLASS,
  ADMIN_INPUT_CLASS,
  ADMIN_SELECT_CLASS,
  ADMIN_TABLE_BODY_CLASS,
  ADMIN_TABLE_HEAD_CLASS,
  ADMIN_TABLE_ROW_CLASS,
  ADMIN_TABLE_SURFACE_CLASS,
  AdminPageHeader,
  AdminPageSkeleton,
} from "@/components/admin/admin-ui";
import { AuditLogDetailButton } from "@/components/admin/detail-inspectors";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { auditMetadataForDisplay } from "@/lib/audit-metadata";
import { formatNepalDateTime } from "@/lib/formatters";
import { requirePageRole } from "@/server/auth/session";
import { listAuditLogsPaginated } from "@/server/services/audit.service";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function str(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

const AUDIT_ENTITIES = [
  "booking",
  "inquiry",
  "vehicle",
  "tour",
  "transfer_zone",
  "transfer_rate",
  "pricing_rule",
  "coupon",
  "hotel_addon",
  "faq",
  "guide_post",
  "user",
  "site_setting",
] as const;

function buildHref(params: { q?: string; entity?: string; page?: number }) {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.entity) sp.set("entity", params.entity);
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `/admin/audit-log?${qs}` : "/admin/audit-log";
}

async function AuditLogContent({ searchParams }: { searchParams: SearchParams }) {
  const [, raw] = await Promise.all([requirePageRole("admin"), searchParams]);
  const q = str(raw.q)?.trim() || undefined;
  const entity = str(raw.entity)?.trim() || undefined;
  const page = Math.max(1, Number.parseInt(str(raw.page) ?? "1", 10) || 1);

  const result = await listAuditLogsPaginated({ q, entity, page, pageSize: 25 });

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Administration · Admin Only"
        title="Audit Log"
        description="Append-only ledger of staff and admin mutations (prices, bookings, refunds, settings, and roles)."
        actions={
          <div className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-xs text-muted-foreground shadow-[0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-black/[0.06] tabular-nums">
            <strong className="font-semibold text-foreground">{result.totalCount}</strong> entries
          </div>
        }
      />

      <form method="GET" action="/admin/audit-log" className={ADMIN_FILTER_BAR_CLASS}>
        <input
          name="q"
          defaultValue={q ?? ""}
          placeholder="Search action or entity ID..."
          className={`${ADMIN_INPUT_CLASS} min-w-[220px] flex-1 sm:max-w-xs`}
        />
        <select
          name="entity"
          aria-label="Filter by entity"
          defaultValue={entity ?? ""}
          className={ADMIN_SELECT_CLASS}
        >
          <option value="">All entities</option>
          {AUDIT_ENTITIES.map((e) => (
            <option key={e} value={e}>
              {e}
            </option>
          ))}
        </select>
        <Button type="submit" size="sm" className={`h-9 px-4 shadow-xs ${ADMIN_BUTTON_TACTILE_CLASS}`}>
          Filter
        </Button>
        {q || entity ? (
          <Button
            asChild
            size="sm"
            variant="outline"
            className={`h-9 bg-white ${ADMIN_BUTTON_TACTILE_CLASS}`}
          >
            <Link href="/admin/audit-log">Reset</Link>
          </Button>
        ) : null}
      </form>

      <div className={ADMIN_TABLE_SURFACE_CLASS}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className={ADMIN_TABLE_HEAD_CLASS}>
              <tr>
                <th className="px-5 py-3.5 font-semibold">Timestamp (NPT)</th>
                <th className="px-5 py-3.5 font-semibold">Actor</th>
                <th className="px-5 py-3.5 font-semibold">Action</th>
                <th className="px-5 py-3.5 font-semibold">Entity</th>
                <th className="px-5 py-3.5 font-semibold">Metadata</th>
                <th className="px-5 py-3.5 text-right font-semibold">Details</th>
              </tr>
            </thead>
            <tbody className={ADMIN_TABLE_BODY_CLASS}>
              {result.items.map((entry) => (
                <tr key={entry.id} className={`align-top ${ADMIN_TABLE_ROW_CLASS}`}>
                  <td className="px-5 py-3.5 font-mono text-xs text-muted-foreground tabular-nums">
                    {formatNepalDateTime(entry.createdAt)}
                  </td>
                  <td className="px-5 py-3.5 text-xs">
                    {entry.actor ? (
                      <>
                        <p className="font-medium text-foreground">{entry.actor.name}</p>
                        <p className="text-muted-foreground">{entry.actor.email}</p>
                      </>
                    ) : (
                      <span className="text-muted-foreground">System</span>
                    )}
                  </td>
                  <td className="px-5 py-3.5">
                    <Badge variant="outline" className="font-mono text-xs">
                      {entry.action}
                    </Badge>
                  </td>
                  <td className="px-5 py-3.5 font-mono text-xs text-muted-foreground">
                    {entry.entity}
                    {entry.entityId ? `:${entry.entityId.slice(0, 8)}` : ""}
                  </td>
                  <td className="max-w-xs truncate px-5 py-3.5 font-mono text-xs text-muted-foreground">
                    {JSON.stringify(auditMetadataForDisplay(entry.metadata ?? {}))}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <AuditLogDetailButton
                      entry={{
                        id: entry.id,
                        action: entry.action,
                        entity: entry.entity,
                        entityId: entry.entityId,
                        metadata: auditMetadataForDisplay(entry.metadata ?? {}),
                        createdAt: entry.createdAt.toISOString(),
                        actorName: entry.actor?.name ?? null,
                        actorEmail: entry.actor?.email ?? null,
                      }}
                    />
                  </td>
                </tr>
              ))}
              {result.items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-muted-foreground">
                    No audit entries match the current filter.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <AdminPaginationBar
          totalCount={result.totalCount}
          page={result.page}
          pageSize={result.pageSize}
          totalPages={result.totalPages}
          prevHref={result.page > 1 ? buildHref({ q, entity, page: result.page - 1 }) : null}
          nextHref={
            result.page < result.totalPages ? buildHref({ q, entity, page: result.page + 1 }) : null
          }
          itemLabel="entries"
        />
      </div>
    </div>
  );
}

export default function AdminAuditLogPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <AuditLogContent searchParams={searchParams} />
    </Suspense>
  );
}
