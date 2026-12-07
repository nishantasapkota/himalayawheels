import {
  ArrowUpRight,
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  Compass,
  FileText,
  Inbox,
  MapPin,
  MessageSquare,
  Plane,
  TrendingUp,
} from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { INQUIRY_TYPE_LABELS, type InquiryType } from "@/lib/constants";
import { formatAud, formatNepalDateTime } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import { requirePageRole } from "@/server/auth/session";
import type { InquiryDetails } from "@/server/db/schema/inquiry";
import { getAdminDashboardStats, listInquiriesAdmin } from "@/server/services/admin.service";

function InquiryTypeBadgeIcon({ type }: { type: InquiryType }) {
  switch (type) {
    case "vehicle_rental":
      return (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-700">
          <Car className="h-4 w-4" aria-hidden="true" />
        </span>
      );
    case "flight_inquiry":
      return (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-700">
          <Plane className="h-4 w-4" aria-hidden="true" />
        </span>
      );
    case "custom_trip":
      return (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-violet-500/10 text-violet-700">
          <Compass className="h-4 w-4" aria-hidden="true" />
        </span>
      );
    case "quote":
      return (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-700">
          <FileText className="h-4 w-4" aria-hidden="true" />
        </span>
      );
    default:
      return (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-500/10 text-slate-600">
          <MessageSquare className="h-4 w-4" aria-hidden="true" />
        </span>
      );
  }
}

function summarizeInquiry(meta: InquiryDetails | null, fallbackMessage: string): string {
  if (!meta) return fallbackMessage;
  if (meta.kind === "vehicle_rental") {
    return `${meta.vehicleName} · ${meta.startDate} → ${meta.endDate} · ${meta.pickupLocation}`;
  }
  if (meta.kind === "flight_inquiry") {
    return `${meta.from} → ${meta.to} · ${meta.departureDate}`;
  }
  if (meta.kind === "custom_trip") {
    const stops = meta.destinations?.length ? ` → ${meta.destinations.join(" → ")}` : "";
    return `${meta.startLocation}${stops} · ${meta.days}d`;
  }
  return fallbackMessage;
}

async function DashboardContent() {
  const session = await requirePageRole(["staff", "admin"]);
  const [stats, newInquiries] = await Promise.all([
    getAdminDashboardStats(),
    listInquiriesAdmin({ status: "new" }, { limit: 6 }),
  ]);

  const recentNewInquiries = newInquiries;
  const firstName = session.user.name.split(/\s+/)[0] || "Admin";

  return (
    <div className="space-y-8">
      {/* Header + Quick Actions */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-medium text-muted-foreground shadow-[0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-black/[0.06]">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <span>Nepal Time</span>
            <span className="font-semibold text-foreground tabular-nums">{stats.todayNepal}</span>
          </div>
          <h1 className="mt-3 text-2xl font-semibold tracking-[-0.025em] text-foreground sm:text-[28px]">
            Welcome back, {firstName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Here&apos;s what needs your attention across bookings, fleet dispatch, and enquiries.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-9 rounded-xl bg-white shadow-2xs active:scale-[0.98] motion-reduce:active:scale-100"
          >
            <Link href="/admin/calendar">
              <Calendar className="mr-1.5 h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              Fleet Calendar
            </Link>
          </Button>
          <Button
            asChild
            size="sm"
            className="h-9 rounded-xl shadow-xs active:scale-[0.98] motion-reduce:active:scale-100"
          >
            <Link href="/admin/inquiries">
              <Inbox className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              Open Inbox
            </Link>
          </Button>
        </div>
      </div>

      {/* 4 Tactile KPI Metric Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Link
          href="/admin/calendar"
          className="group rounded-2xl bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-black/[0.06] transition-[transform,box-shadow,border-color] duration-150 ease-out hover:shadow-[0_6px_20px_rgba(15,23,42,0.06)] active:scale-[0.985] motion-reduce:active:scale-100"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600">
              <Calendar className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <ArrowUpRight
              className="h-4 w-4 text-muted-foreground/50 transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground"
              aria-hidden="true"
            />
          </div>
          <p className="mt-4 text-xs font-medium text-muted-foreground">Today&apos;s Pickups</p>
          <p className="mt-1 text-[28px] font-semibold leading-none tracking-[-0.03em] text-foreground tabular-nums">
            {stats.todaysPickups.length}
          </p>
        </Link>

        <Link
          href="/admin/bookings"
          className="group rounded-2xl bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-black/[0.06] transition-[transform,box-shadow] duration-150 ease-out hover:shadow-[0_6px_20px_rgba(15,23,42,0.06)] active:scale-[0.985] motion-reduce:active:scale-100"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
              <TrendingUp className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <ArrowUpRight
              className="h-4 w-4 text-muted-foreground/50 transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground"
              aria-hidden="true"
            />
          </div>
          <p className="mt-4 text-xs font-medium text-muted-foreground">30-Day Net Revenue</p>
          <p className="mt-1 text-[28px] font-semibold leading-none tracking-[-0.03em] text-foreground tabular-nums">
            {formatAud(stats.netRevenue30dCents)}
          </p>
        </Link>

        <Link
          href="/admin/inquiries?status=new"
          className={cn(
            "group rounded-2xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] ring-1 transition-[transform,box-shadow] duration-150 ease-out hover:shadow-[0_6px_20px_rgba(15,23,42,0.06)] active:scale-[0.985] motion-reduce:active:scale-100",
            stats.openInquiriesCount > 0
              ? "bg-primary/[0.04] ring-primary/25"
              : "bg-white ring-black/[0.06]",
          )}
        >
          <div className="flex items-center justify-between">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/12 text-primary">
              <Inbox className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <ArrowUpRight
              className="h-4 w-4 text-primary/60 transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary"
              aria-hidden="true"
            />
          </div>
          <p className="mt-4 text-xs font-medium text-muted-foreground">Open Enquiries</p>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <p className="text-[28px] font-semibold leading-none tracking-[-0.03em] text-foreground tabular-nums">
              {stats.openInquiriesCount}
            </p>
            {stats.openInquiriesCount > 0 ? (
              <span className="text-xs font-medium text-primary">Follow up</span>
            ) : null}
          </div>
        </Link>

        <Link
          href="/admin/bookings?status=pending_payment"
          className="group rounded-2xl bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-black/[0.06] transition-[transform,box-shadow] duration-150 ease-out hover:shadow-[0_6px_20px_rgba(15,23,42,0.06)] active:scale-[0.985] motion-reduce:active:scale-100"
        >
          <div className="flex items-center justify-between">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/12 text-amber-600">
              <Clock className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <ArrowUpRight
              className="h-4 w-4 text-muted-foreground/50 transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground"
              aria-hidden="true"
            />
          </div>
          <p className="mt-4 text-xs font-medium text-muted-foreground">Unpaid Checkouts</p>
          <p className="mt-1 text-[28px] font-semibold leading-none tracking-[-0.03em] text-foreground tabular-nums">
            {stats.unpaidCheckoutsCount}
          </p>
        </Link>
      </div>

      {/* Priority Queue: New Enquiries Awaiting Response */}
      <section className="overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-black/[0.06]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.05] px-6 py-4">
          <div>
            <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-foreground">
              New Enquiries Awaiting Follow-up
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Vehicle rentals, airplane tickets, custom trips, and transfer quotes needing response.
            </p>
          </div>
          <Link
            href="/admin/inquiries"
            className="inline-flex items-center gap-1 text-xs font-medium text-primary transition-opacity hover:opacity-80"
          >
            View all in inbox
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {recentNewInquiries.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <p className="mt-3 text-sm font-medium text-foreground">Inbox is all caught up</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              No unanswered enquiries waiting for initial follow-up.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-black/[0.05]">
            {recentNewInquiries.map((inq) => (
              <li key={inq.id}>
                <Link
                  href={`/admin/inquiries?type=${inq.type}`}
                  className="group flex items-center justify-between gap-4 px-6 py-3.5 transition-colors hover:bg-black/[0.02]"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3.5">
                    <InquiryTypeBadgeIcon type={inq.type} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-semibold tracking-[-0.01em] text-foreground">
                          {inq.name}
                        </span>
                        <Badge variant="outline" className="text-[11px] font-normal">
                          {INQUIRY_TYPE_LABELS[inq.type]}
                        </Badge>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {summarizeInquiry(inq.metadata, inq.message)}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="hidden text-xs text-muted-foreground tabular-nums sm:inline">
                      {formatNepalDateTime(inq.createdAt)}
                    </span>
                    <ArrowUpRight
                      className="h-4 w-4 text-muted-foreground/50 transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Two-Column Operations Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Today's Pickups */}
        <section className="overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-black/[0.06]">
          <div className="flex items-center justify-between border-b border-black/[0.05] px-6 py-4">
            <div>
              <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-foreground">
                Today&apos;s Pickups
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">Scheduled in Nepal Time</p>
            </div>
            <Link
              href="/admin/bookings"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:opacity-80"
            >
              All bookings
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {stats.todaysPickups.length === 0 ? (
            <p className="px-6 py-10 text-center text-sm text-muted-foreground">
              No pickups scheduled for today.
            </p>
          ) : (
            <ul className="divide-y divide-black/[0.05]">
              {stats.todaysPickups.map((b) => (
                <li key={b.id}>
                  <Link
                    href={`/admin/bookings?q=${encodeURIComponent(b.reference)}`}
                    className="flex items-start justify-between gap-3 px-6 py-3.5 transition-colors hover:bg-black/[0.02]"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground">
                        <span className="font-mono text-xs font-semibold text-primary">
                          {b.reference}
                        </span>{" "}
                        · {b.customerName}
                      </p>
                      <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                        <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          {b.pickupLocation} → {b.dropoffLocation}
                        </span>
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground/80 tabular-nums">
                        {formatNepalDateTime(b.startAt)}
                      </p>
                    </div>
                    <Badge
                      variant={b.status === "confirmed" ? "default" : "warm"}
                      className="shrink-0 capitalize"
                    >
                      {b.status.replaceAll("_", " ")}
                    </Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Recent Bookings */}
        <section className="overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] ring-1 ring-black/[0.06]">
          <div className="flex items-center justify-between border-b border-black/[0.05] px-6 py-4">
            <div>
              <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-foreground">
                Recent Bookings
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">Latest confirmed &amp; pending</p>
            </div>
            <Link
              href="/admin/calendar"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:opacity-80"
            >
              Fleet calendar
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {stats.recentBookings.length === 0 ? (
            <p className="px-6 py-10 text-center text-sm text-muted-foreground">No bookings yet.</p>
          ) : (
            <ul className="divide-y divide-black/[0.05]">
              {stats.recentBookings.map((b) => (
                <li key={b.id}>
                  <Link
                    href={`/admin/bookings?q=${encodeURIComponent(b.reference)}`}
                    className="flex items-center justify-between gap-3 px-6 py-3.5 transition-colors hover:bg-black/[0.02]"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">
                        <span className="font-mono text-xs font-semibold text-primary">
                          {b.reference}
                        </span>{" "}
                        · {b.customerName}
                      </p>
                      <p className="mt-0.5 truncate text-xs capitalize text-muted-foreground">
                        {b.vehicle?.name ?? b.serviceType.replaceAll("_", " ")}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2.5">
                      <span className="text-xs font-semibold text-foreground tabular-nums">
                        {formatAud(b.totalCents)}
                      </span>
                      <Badge variant="outline" className="capitalize">
                        {b.status.replaceAll("_", " ")}
                      </Badge>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <div className="h-20 animate-pulse rounded-2xl bg-secondary/50" />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="h-32 animate-pulse rounded-2xl bg-secondary/50" />
            <div className="h-32 animate-pulse rounded-2xl bg-secondary/50" />
            <div className="h-32 animate-pulse rounded-2xl bg-secondary/50" />
            <div className="h-32 animate-pulse rounded-2xl bg-secondary/50" />
          </div>
          <div className="h-64 animate-pulse rounded-2xl bg-secondary/50" />
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
