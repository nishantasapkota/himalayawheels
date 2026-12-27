import Link from "next/link";
import { Suspense } from "react";
import { saveCouponAction } from "@/app/admin/actions";
import { AdminActionForm } from "@/components/admin/admin-action-form";
import { AdminPaginationBar } from "@/components/admin/admin-pagination-bar";
import {
  ADMIN_BUTTON_TACTILE_CLASS,
  ADMIN_FILTER_BAR_CLASS,
  ADMIN_INPUT_CLASS,
  ADMIN_TABLE_BODY_CLASS,
  ADMIN_TABLE_HEAD_CLASS,
  ADMIN_TABLE_ROW_CLASS,
  ADMIN_TABLE_SURFACE_CLASS,
  AdminCollapsibleCreate,
  AdminPageHeader,
  AdminPageSkeleton,
} from "@/components/admin/admin-ui";
import { type AdminCouponItem, CouponFormFields } from "@/components/admin/coupon-form-fields";
import { CouponRowActions } from "@/components/admin/coupon-row-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { COUPON_TARGET_LABELS, COUPON_TARGETS, formatCouponDiscount } from "@/lib/coupons";
import { formatAud } from "@/lib/formatters";
import { toNepalDateString } from "@/lib/nepal-time";
import { requirePageRole } from "@/server/auth/session";
import { listAdminCouponsPaginated } from "@/server/services/coupon.service";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function str(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

function buildHref(params: { q?: string; page: number }) {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `/admin/coupons?${qs}` : "/admin/coupons";
}

function couponStatus(coupon: AdminCouponItem, todayNepal: string) {
  if (!coupon.isActive) return { label: "Off", live: false };
  if (coupon.endsOn && todayNepal > coupon.endsOn) return { label: "Expired", live: false };
  if (coupon.maxUses !== null && coupon.useCount >= coupon.maxUses) {
    return { label: "Used up", live: false };
  }
  if (coupon.startsOn && todayNepal < coupon.startsOn) return { label: "Scheduled", live: false };
  return { label: "Active", live: true };
}

function couponDates(coupon: AdminCouponItem): string {
  if (coupon.startsOn && coupon.endsOn) return `${coupon.startsOn} → ${coupon.endsOn}`;
  if (coupon.startsOn) return `From ${coupon.startsOn}`;
  if (coupon.endsOn) return `Until ${coupon.endsOn}`;
  return "Any time";
}

async function CouponsAdminContent({ searchParams }: { searchParams: SearchParams }) {
  const [, raw] = await Promise.all([requirePageRole("admin"), searchParams]);
  const q = str(raw.q)?.trim() || undefined;
  const requestedPage = Math.max(1, Number.parseInt(str(raw.page) ?? "1", 10) || 1);
  const result = await listAdminCouponsPaginated({ q, page: requestedPage, pageSize: 20 });
  const todayNepal = toNepalDateString(new Date());

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Admin only"
        title="Coupons"
        description="Discount codes customers enter when they pay online. Each customer email can use a code once."
      />

      <AdminCollapsibleCreate
        title="Add a coupon"
        description="It works as soon as you save it, unless you set a first day."
        triggerLabel="Add coupon"
      >
        <AdminActionForm
          action={saveCouponAction}
          submitLabel="Create coupon"
          successMessage="Coupon created."
          resetOnSuccess
          className="max-w-2xl"
        >
          <CouponFormFields idPrefix="new-coupon" />
        </AdminActionForm>
      </AdminCollapsibleCreate>

      <form method="GET" action="/admin/coupons" className={ADMIN_FILTER_BAR_CLASS}>
        <input
          name="q"
          aria-label="Search coupons"
          defaultValue={q ?? ""}
          placeholder="Search code or note..."
          className={`${ADMIN_INPUT_CLASS} min-w-[220px] flex-1 sm:max-w-xs`}
        />
        <Button type="submit" size="sm" className={`h-9 px-4 shadow-xs ${ADMIN_BUTTON_TACTILE_CLASS}`}>
          Search
        </Button>
        {q ? (
          <Button
            asChild
            size="sm"
            variant="outline"
            className={`h-9 bg-white ${ADMIN_BUTTON_TACTILE_CLASS}`}
          >
            <Link href="/admin/coupons">Reset</Link>
          </Button>
        ) : null}
      </form>

      <div className={ADMIN_TABLE_SURFACE_CLASS}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className={ADMIN_TABLE_HEAD_CLASS}>
              <tr>
                <th className="px-4 py-3.5 font-semibold">Code</th>
                <th className="px-4 py-3.5 font-semibold">Discount</th>
                <th className="px-4 py-3.5 font-semibold">Dates (NPT)</th>
                <th className="px-4 py-3.5 font-semibold">Uses</th>
                <th className="px-4 py-3.5 font-semibold">Status</th>
                <th className="px-4 py-3.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className={ADMIN_TABLE_BODY_CLASS}>
              {result.items.map((row) => {
                const coupon: AdminCouponItem = {
                  id: row.id,
                  code: row.code,
                  description: row.description,
                  discountType: row.discountType,
                  discountValue: row.discountValue,
                  startsOn: row.startsOn,
                  endsOn: row.endsOn,
                  minSpendCents: row.minSpendCents,
                  maxUses: row.maxUses,
                  appliesTo: row.appliesTo,
                  isActive: row.isActive,
                  useCount: row.useCount,
                };
                const status = couponStatus(coupon, todayNepal);
                return (
                  <tr key={coupon.id} className={ADMIN_TABLE_ROW_CLASS}>
                    <td className="max-w-64 px-4 py-3.5">
                      <span className="font-mono font-semibold text-foreground">{coupon.code}</span>
                      {coupon.description ? (
                        <p className="mt-0.5 break-words text-xs text-muted-foreground">
                          {coupon.description}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3.5 tabular-nums">
                      <span className="font-semibold text-foreground">
                        {formatCouponDiscount(coupon)} off
                      </span>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {coupon.appliesTo.length === COUPON_TARGETS.length
                          ? "Everything"
                          : COUPON_TARGETS.filter((t) => coupon.appliesTo.includes(t))
                              .map((t) => COUPON_TARGET_LABELS[t])
                              .join(", ")}
                      </p>
                      {coupon.minSpendCents !== null ? (
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          Min. {formatAud(coupon.minSpendCents)}
                        </p>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs text-muted-foreground tabular-nums">
                      {couponDates(coupon)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 tabular-nums">
                      {coupon.useCount}
                      {coupon.maxUses !== null ? ` of ${coupon.maxUses}` : ""}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant={status.live ? "default" : "outline"}>{status.label}</Badge>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <CouponRowActions coupon={coupon} />
                    </td>
                  </tr>
                );
              })}
              {result.items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-muted-foreground">
                    {q ? "No coupons match your search." : "No coupons yet. Add your first one above."}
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
          prevHref={result.page > 1 ? buildHref({ q, page: result.page - 1 }) : null}
          nextHref={result.page < result.totalPages ? buildHref({ q, page: result.page + 1 }) : null}
          itemLabel="coupons"
        />
      </div>
    </div>
  );
}

export default function AdminCouponsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <CouponsAdminContent searchParams={searchParams} />
    </Suspense>
  );
}
