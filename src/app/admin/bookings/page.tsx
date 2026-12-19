import { Calendar, MapPin } from "lucide-react";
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
import {
  BookingDetailButton,
  CustomerAccessBadge,
} from "@/components/admin/booking-detail-button";
import { BookingRowActions } from "@/components/admin/booking-row-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  BOOKING_STATUSES,
  SERVICE_TYPES,
  type BookingStatus,
  type ServiceType,
} from "@/lib/constants";
import { formatAud, formatNepalDateTime } from "@/lib/formatters";
import { requirePageRole } from "@/server/auth/session";
import { listAdminBookingsPaginated } from "@/server/services/admin.service";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function str(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

function buildHref(params: {
  q?: string;
  status?: BookingStatus;
  serviceType?: ServiceType;
  page?: number;
}) {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.status) sp.set("status", params.status);
  if (params.serviceType) sp.set("serviceType", params.serviceType);
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `/admin/bookings?${qs}` : "/admin/bookings";
}

async function BookingsContent({ searchParams }: { searchParams: SearchParams }) {
  const [session, raw] = await Promise.all([requirePageRole(["staff", "admin"]), searchParams]);
  const q = str(raw.q)?.trim() || undefined;
  const rawStatus = str(raw.status);
  const status = BOOKING_STATUSES.includes(rawStatus as BookingStatus)
    ? (rawStatus as BookingStatus)
    : undefined;
  const rawService = str(raw.serviceType);
  const serviceType = SERVICE_TYPES.includes(rawService as ServiceType)
    ? (rawService as ServiceType)
    : undefined;
  const page = Math.max(1, Number.parseInt(str(raw.page) ?? "1", 10) || 1);

  const result = await listAdminBookingsPaginated({ q, status, serviceType, page, pageSize: 20 });

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Operations"
        title="Bookings"
        description="Manage fixed-price reservations, status updates, balance payment links, and admin-only Stripe refunds."
        actions={
          <Button
            asChild
            variant="outline"
            size="sm"
            className={`h-9 bg-white shadow-2xs ${ADMIN_BUTTON_TACTILE_CLASS}`}
          >
            <Link href="/admin/calendar">
              <Calendar className="mr-1.5 h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              Fleet Calendar
            </Link>
          </Button>
        }
      />

      <form method="GET" action="/admin/bookings" className={ADMIN_FILTER_BAR_CLASS}>
        <input
          name="q"
          defaultValue={q ?? ""}
          placeholder="Reference, name, email, address..."
          className={`${ADMIN_INPUT_CLASS} min-w-[220px] flex-1 sm:max-w-xs`}
        />
        <select
          name="status"
          aria-label="Filter by status"
          defaultValue={status ?? ""}
          className={ADMIN_SELECT_CLASS}
        >
          <option value="">All statuses</option>
          {BOOKING_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replaceAll("_", " ")}
            </option>
          ))}
        </select>
        <select
          name="serviceType"
          aria-label="Filter by service type"
          defaultValue={serviceType ?? ""}
          className={ADMIN_SELECT_CLASS}
        >
          <option value="">All services</option>
          {SERVICE_TYPES.map((s) => (
            <option key={s} value={s}>
              {s.replaceAll("_", " ")}
            </option>
          ))}
        </select>
        <Button type="submit" size="sm" className={`h-9 px-4 shadow-xs ${ADMIN_BUTTON_TACTILE_CLASS}`}>
          Filter
        </Button>
        {q || status || serviceType ? (
          <Button
            asChild
            size="sm"
            variant="outline"
            className={`h-9 bg-white ${ADMIN_BUTTON_TACTILE_CLASS}`}
          >
            <Link href="/admin/bookings">Reset</Link>
          </Button>
        ) : null}
      </form>

      <div className={ADMIN_TABLE_SURFACE_CLASS}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead className={ADMIN_TABLE_HEAD_CLASS}>
              <tr>
                <th className="px-5 py-3.5 font-semibold">Reference</th>
                <th className="px-5 py-3.5 font-semibold">Customer</th>
                <th className="px-5 py-3.5 font-semibold">Service / Schedule (NPT)</th>
                <th className="px-5 py-3.5 font-semibold">AUD Totals</th>
                <th className="px-5 py-3.5 font-semibold">Status</th>
                <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className={ADMIN_TABLE_BODY_CLASS}>
              {result.items.map((b) => {
                const balance = Math.max(0, b.totalCents - b.amountPaidCents);
                const canRefund =
                  Boolean(b.stripePaymentIntentId) && b.amountPaidCents > b.amountRefundedCents;
                const serviceLabel = b.serviceType.replaceAll("_", " ");

                return (
                  <tr key={b.id} className={`align-top ${ADMIN_TABLE_ROW_CLASS}`}>
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-primary">
                      {b.reference}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="font-medium text-foreground">{b.customerName}</p>
                        <CustomerAccessBadge hasAccount={b.hasAccount} />
                      </div>
                      <p className="text-xs text-muted-foreground">{b.customerEmail}</p>
                      <p className="text-xs text-muted-foreground">{b.customerPhone}</p>
                    </td>
                    <td className="max-w-sm px-5 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="font-medium capitalize text-foreground">
                          {b.vehicle?.name ?? b.tour?.title ?? serviceLabel}
                        </p>
                        {b.vehicle?.name || b.tour?.title ? (
                          <Badge variant="secondary" className="text-[11px] capitalize">
                            {serviceLabel}
                          </Badge>
                        ) : null}
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                        {formatNepalDateTime(b.startAt)}
                      </p>
                      <p className="mt-1 flex items-center gap-1 truncate text-xs text-muted-foreground">
                        <MapPin className="h-3 w-3 shrink-0 text-primary" aria-hidden="true" />
                        <span className="truncate">
                          {b.pickupLocation} → {b.dropoffLocation}
                        </span>
                      </p>
                    </td>
                    <td className="px-5 py-3.5 tabular-nums">
                      <p className="font-semibold text-foreground">{formatAud(b.totalCents)}</p>
                      <p className="text-xs text-muted-foreground">
                        Paid: {formatAud(b.amountPaidCents)}
                      </p>
                      {balance > 0 ? (
                        <p className="text-xs font-medium text-amber-700">Due: {formatAud(balance)}</p>
                      ) : null}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge
                        variant={
                          b.status === "confirmed" || b.status === "completed"
                            ? "default"
                            : "secondary"
                        }
                        className="capitalize"
                      >
                        {b.status.replaceAll("_", " ")}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="flex flex-col items-end gap-1.5">
                        <BookingDetailButton
                          booking={{
                            id: b.id,
                            reference: b.reference,
                            serviceType: b.serviceType,
                            status: b.status,
                            customerName: b.customerName,
                            customerEmail: b.customerEmail,
                            customerPhone: b.customerPhone,
                            hasAccount: b.hasAccount,
                            pickupLocation: b.pickupLocation,
                            dropoffLocation: b.dropoffLocation,
                            startAt: b.startAt.toISOString(),
                            endAt: b.endAt.toISOString(),
                            passengers: b.passengers,
                            luggageCount: b.luggageCount,
                            flightNumber: b.flightNumber,
                            notes: b.notes,
                            paymentMode: b.paymentMode,
                            totalCents: b.totalCents,
                            depositCents: b.depositCents,
                            amountPaidCents: b.amountPaidCents,
                            amountRefundedCents: b.amountRefundedCents,
                            vehicleName: b.vehicle?.name ?? null,
                            tourTitle: b.tour?.title ?? null,
                            pricingSnapshot: b.pricingSnapshot,
                            payments: b.payments.map((p) => ({
                              id: p.id,
                              type: p.type,
                              amountCents: p.amountCents,
                              status: p.status,
                              createdAt: p.createdAt.toISOString(),
                            })),
                          }}
                        />
                        <BookingRowActions
                          bookingId={b.id}
                          reference={b.reference}
                          status={b.status}
                          hasBalance={balance > 0 && b.status === "confirmed"}
                          canRefund={canRefund}
                          refundableCents={Math.max(0, b.amountPaidCents - b.amountRefundedCents)}
                          canResendLink={b.status !== "expired"}
                          userRole={session.user.role}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
              {result.items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                    No bookings match the current filter.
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
          prevHref={
            result.page > 1 ? buildHref({ q, status, serviceType, page: result.page - 1 }) : null
          }
          nextHref={
            result.page < result.totalPages
              ? buildHref({ q, status, serviceType, page: result.page + 1 })
              : null
          }
          itemLabel="bookings"
        />
      </div>
    </div>
  );
}

export default function AdminBookingsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <BookingsContent searchParams={searchParams} />
    </Suspense>
  );
}
