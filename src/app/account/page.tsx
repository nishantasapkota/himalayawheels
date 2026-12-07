import type { Metadata } from "next";
import {
  ArrowRight,
  CalendarRange,
  Car,
  CheckCircle2,
  Compass,
  MapPin,
  Plane,
  Receipt,
  Users,
} from "lucide-react";
import Link from "next/link";
import {
  BookingStatusBadge,
  formatInquiryTypeLabel,
  formatServiceTypeLabel,
  InquiryStatusBadge,
} from "@/components/account/booking-status-badge";
import { CancelBookingButton } from "@/components/public/cancel-booking-button";
import { Button } from "@/components/ui/button";
import { formatAud, formatNepalDateTime } from "@/lib/formatters";
import { requirePageUser } from "@/server/auth/session";
import {
  getCustomerProfile,
  listCustomerBookings,
  listCustomerInquiries,
} from "@/server/services/customer.service";

export const metadata: Metadata = {
  title: "Overview",
  robots: { index: false, follow: false },
};

export default async function AccountOverviewPage() {
  const session = await requirePageUser("/sign-in?next=/account");
  const [profile, bookings, inquiries] = await Promise.all([
    getCustomerProfile(session.user.id),
    listCustomerBookings(session.user.id, session.user.email),
    listCustomerInquiries(session.user.email),
  ]);

  const now = new Date();
  const displayName = profile?.name ?? session.user.name;
  const firstName = displayName.trim().split(/\s+/)[0] || displayName;

  const upcomingBookings = bookings
    .filter(
      (b) =>
        (b.status === "confirmed" || b.status === "pending_payment") &&
        b.startAt.getTime() >= now.getTime(),
    )
    .sort((a, b) => a.startAt.getTime() - b.startAt.getTime());

  const nextTrip = upcomingBookings[0] ?? null;
  const openInquiriesCount = inquiries.filter((i) => i.status !== "closed").length;
  const netPaidCents = bookings.reduce(
    (sum, b) => sum + Math.max(0, b.amountPaidCents - b.amountRefundedCents),
    0,
  );

  const recentBookings = bookings.slice(0, 3);
  const recentInquiries = inquiries.slice(0, 3);

  const nextTripImage =
    nextTrip?.vehicle?.images?.[0]?.url ?? nextTrip?.tour?.images?.[0]?.url ?? null;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-border bg-card p-6 sm:p-7">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#3d8fce]">
              Traveler Dashboard
            </p>
            <h1 className="mt-1.5 font-display text-3xl font-normal tracking-tight text-[#1f2b4d] sm:text-[34px]">
              Welcome back, {firstName}
            </h1>
            <p className="mt-1.5 max-w-xl text-sm text-muted-foreground">
              Manage your Nepal vehicle rentals, airport transfers, flight inquiries, and receipts
              — all scheduled in Nepal Time (UTC+05:45) and billed in AUD.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Button asChild variant="outline" className="min-h-[44px] rounded-xl">
              <Link href="/airport-transfer">Airport transfer</Link>
            </Button>
            <Button asChild className="min-h-[44px] rounded-xl bg-[#3d8fce] hover:bg-[#337db8]">
              <Link href="/book">Book a vehicle</Link>
            </Button>
          </div>
        </div>
      </section>

      <section aria-label="Account summary" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-border bg-card p-5">
          <p className="text-xs font-medium text-muted-foreground">Upcoming trips</p>
          <p className="mt-2 font-display text-3xl font-normal text-[#1f2b4d] tabular-nums">
            {upcomingBookings.length}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Confirmed or pending</p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5">
          <p className="text-xs font-medium text-muted-foreground">Total bookings</p>
          <p className="mt-2 font-display text-3xl font-normal text-[#1f2b4d] tabular-nums">
            {bookings.length}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Linked to your email</p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5">
          <p className="text-xs font-medium text-muted-foreground">Open inquiries</p>
          <p className="mt-2 font-display text-3xl font-normal text-[#1f2b4d] tabular-nums">
            {openInquiriesCount}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Flights &amp; custom quotes</p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5">
          <p className="text-xs font-medium text-muted-foreground">Total paid</p>
          <p className="mt-2 font-display text-3xl font-normal text-[#1f2b4d] tabular-nums">
            {formatAud(netPaidCents)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Net AUD via Stripe</p>
        </div>
      </section>

      {nextTrip ? (
        <section
          aria-labelledby="next-trip-heading"
          className="overflow-hidden rounded-2xl border border-border bg-card"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-secondary/40 px-6 py-4">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
              <h2 id="next-trip-heading" className="text-sm font-semibold text-[#1f2b4d]">
                Next upcoming trip
              </h2>
              <span className="font-mono text-xs font-semibold text-muted-foreground">
                {nextTrip.reference}
              </span>
            </div>
            <BookingStatusBadge status={nextTrip.status} />
          </div>

          <div className="flex flex-col gap-6 p-6 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-4">
              {nextTripImage ? (
                <img
                  src={nextTripImage}
                  alt={nextTrip.vehicle?.name ?? nextTrip.tour?.title ?? "Booked vehicle"}
                  className="hidden h-20 w-28 shrink-0 rounded-xl border border-border object-cover sm:block"
                />
              ) : (
                <div className="hidden h-20 w-24 shrink-0 items-center justify-center rounded-xl border border-border bg-secondary/60 text-[#1f2b4d] sm:flex">
                  <Car className="h-7 w-7" aria-hidden="true" />
                </div>
              )}

              <div className="space-y-1.5">
                <p className="text-xs font-medium uppercase tracking-wider text-[#3d8fce]">
                  {formatServiceTypeLabel(nextTrip.serviceType)}
                </p>
                <h3 className="text-lg font-semibold text-[#1f2b4d]">
                  {nextTrip.vehicle?.name ??
                    nextTrip.tour?.title ??
                    formatServiceTypeLabel(nextTrip.serviceType)}
                </h3>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarRange className="h-3.5 w-3.5" aria-hidden="true" />
                    {formatNepalDateTime(nextTrip.startAt)}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    {nextTrip.pickupLocation} → {nextTrip.dropoffLocation}
                  </span>
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    {nextTrip.passengers} {nextTrip.passengers === 1 ? "passenger" : "passengers"}
                  </span>
                </div>
                <p className="pt-0.5 text-xs font-medium text-[#1f2b4d] tabular-nums">
                  Total {formatAud(nextTrip.totalCents)} · Paid {formatAud(nextTrip.amountPaidCents)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 md:shrink-0">
              <Button asChild variant="outline" size="sm" className="min-h-[40px] rounded-xl">
                <Link href={`/booking/${encodeURIComponent(nextTrip.reference)}`}>
                  <Receipt className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  View receipt
                </Link>
              </Button>
              {nextTrip.status === "confirmed" || nextTrip.status === "pending_payment" ? (
                <CancelBookingButton reference={nextTrip.reference} />
              ) : null}
            </div>
          </div>
        </section>
      ) : (
        <section
          aria-labelledby="plan-trip-heading"
          className="rounded-2xl border border-border bg-card p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 id="plan-trip-heading" className="text-base font-semibold text-[#1f2b4d]">
                Plan your next Nepal leg
              </h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                No upcoming trips on file yet. Choose a service to lock in a driver and fixed AUD
                rate.
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <Link
              href="/vehicles"
              className="group flex flex-col justify-between rounded-xl border border-border bg-background/60 p-4 transition-all duration-150 hover:-translate-y-0.5 hover:border-[#3d8fce]/50 hover:bg-card"
            >
              <Car className="h-5 w-5 text-[#3d8fce]" aria-hidden="true" />
              <div className="mt-4">
                <p className="text-sm font-semibold text-[#1f2b4d]">Hire a private vehicle</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Sedans, EVs, and mountain 4WDs with driver.
                </p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#3d8fce]">
                Browse fleet
                <ArrowRight className="hover-arrow-shift h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </Link>

            <Link
              href="/airport-transfer"
              className="group flex flex-col justify-between rounded-xl border border-border bg-background/60 p-4 transition-all duration-150 hover:-translate-y-0.5 hover:border-[#3d8fce]/50 hover:bg-card"
            >
              <Compass className="h-5 w-5 text-[#3d8fce]" aria-hidden="true" />
              <div className="mt-4">
                <p className="text-sm font-semibold text-[#1f2b4d]">Book an airport transfer</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Fixed KTM, PKR, and BWA pickups with flight tracking.
                </p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#3d8fce]">
                Compare routes
                <ArrowRight className="hover-arrow-shift h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </Link>

            <Link
              href="/flight-inquiry"
              className="group flex flex-col justify-between rounded-xl border border-border bg-background/60 p-4 transition-all duration-150 hover:-translate-y-0.5 hover:border-[#3d8fce]/50 hover:bg-card"
            >
              <Plane className="h-5 w-5 text-[#3d8fce]" aria-hidden="true" />
              <div className="mt-4">
                <p className="text-sm font-semibold text-[#1f2b4d]">Request a flight quote</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Domestic Nepal flights paired with road transfers.
                </p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#3d8fce]">
                Start inquiry
                <ArrowRight className="hover-arrow-shift h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </Link>
          </div>
        </section>
      )}

      <div className="grid gap-6 xl:grid-cols-[1.35fr_1fr]">
        <section
          aria-labelledby="recent-bookings-heading"
          className="rounded-2xl border border-border bg-card"
        >
          <div className="flex items-center justify-between border-b border-border px-6 py-4">
            <h2 id="recent-bookings-heading" className="text-sm font-semibold text-[#1f2b4d]">
              Recent bookings
            </h2>
            <Link
              href="/account/bookings"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#3d8fce] hover:underline"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {recentBookings.length === 0 ? (
            <div className="p-6 text-sm text-muted-foreground">
              Bookings made with <span className="font-medium text-foreground">{session.user.email}</span>{" "}
              appear here automatically, including guest checkouts.
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {recentBookings.map((b) => (
                <li
                  key={b.id}
                  className="flex flex-col justify-between gap-3 px-6 py-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#1f2b4d]">
                        {b.reference}
                      </span>
                      <BookingStatusBadge status={b.status} />
                    </div>
                    <p className="truncate text-sm font-medium text-[#1f2b4d]">
                      {b.vehicle?.name ?? b.tour?.title ?? formatServiceTypeLabel(b.serviceType)}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {formatNepalDateTime(b.startAt)} · {b.pickupLocation} → {b.dropoffLocation}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end sm:gap-1.5">
                    <span className="text-sm font-semibold text-[#1f2b4d] tabular-nums">
                      {formatAud(b.totalCents)}
                    </span>
                    <Link
                      href={`/booking/${encodeURIComponent(b.reference)}`}
                      className="text-xs font-medium text-[#3d8fce] hover:underline"
                    >
                      Receipt →
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-6">
          <section
            aria-labelledby="recent-inquiries-heading"
            className="rounded-2xl border border-border bg-card"
          >
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <h2 id="recent-inquiries-heading" className="text-sm font-semibold text-[#1f2b4d]">
                Recent inquiries
              </h2>
              <Link
                href="/account/inquiries"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#3d8fce] hover:underline"
              >
                View all
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            {recentInquiries.length === 0 ? (
              <div className="p-6 text-sm text-muted-foreground">
                No flight or custom trip inquiries yet.{" "}
                <Link href="/flight-inquiry" className="font-medium text-[#3d8fce] hover:underline">
                  Request a Nepal flight quote
                </Link>
                .
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {recentInquiries.map((inq) => (
                  <li key={inq.id} className="px-6 py-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#1f2b4d]">
                        {formatInquiryTypeLabel(inq.type)}
                      </span>
                      <InquiryStatusBadge status={inq.status} />
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                      {inq.message}
                    </p>
                    <p className="mt-1.5 text-[11px] text-muted-foreground tabular-nums">
                      {formatNepalDateTime(inq.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section
            aria-labelledby="profile-check-heading"
            className="rounded-2xl border border-border bg-card p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="profile-check-heading" className="text-sm font-semibold text-[#1f2b4d]">
                  Profile &amp; security
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Keep your traveler name and password up to date for dispatch and receipts.
                </p>
              </div>
              {session.user.emailVerified ? (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
              ) : null}
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-border/80 pt-3.5 text-xs">
              <span className="truncate text-muted-foreground">{session.user.email}</span>
              <Link
                href="/account/profile"
                className="shrink-0 font-medium text-[#3d8fce] hover:underline"
              >
                Manage profile →
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
