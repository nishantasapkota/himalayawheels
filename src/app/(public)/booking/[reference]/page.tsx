import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  BookingStatusBadge,
  formatServiceTypeLabel,
} from "@/components/account/booking-status-badge";
import { CancelBookingButton } from "@/components/public/cancel-booking-button";
import { Button } from "@/components/ui/button";
import { formatAud, formatNepalDateTime } from "@/lib/formatters";
import { getSession } from "@/server/auth/session";
import { getBookingForViewer } from "@/server/services/booking.service";
import { reconcilePendingBookingWithStripe } from "@/server/services/payment.service";

export const metadata: Metadata = {
  title: "Booking Receipt",
  robots: { index: false, follow: false },
};

type Props = {
  params: Promise<{ reference: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function BookingDetailContent({ params, searchParams }: Props) {
  const [{ reference }, rawSearch, session] = await Promise.all([
    params,
    searchParams,
    getSession(),
  ]);

  const token = Array.isArray(rawSearch.token) ? rawSearch.token[0] : rawSearch.token;
  let booking = await getBookingForViewer({
    reference,
    token,
    userId: session?.user.id,
    userEmail: session?.user.email,
  });

  if (booking && booking.status === "pending_payment") {
    const confirmedNow = await reconcilePendingBookingWithStripe(booking.id);
    if (confirmedNow) {
      booking = await getBookingForViewer({
        reference,
        token,
        userId: session?.user.id,
        userEmail: session?.user.email,
      });
    }
  }

  if (!booking) notFound();

  const balanceCents = Math.max(0, booking.totalCents - booking.amountPaidCents);

  return (
    <div className="space-y-6">
      <Link
        href={session ? "/account/bookings" : "/"}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-[#1f2b4d]"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        {session ? "Back to My Bookings" : "Back to Home"}
      </Link>

      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border bg-secondary/35 px-6 py-6 sm:px-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#3d8fce]">
              Booking Receipt
            </p>
            <h1 className="mt-1 font-mono text-2xl font-semibold tracking-tight text-[#1f2b4d] sm:text-3xl">
              {booking.reference}
            </h1>
          </div>
          <BookingStatusBadge status={booking.status} />
        </div>

        <div className="space-y-8 p-6 sm:p-8">
          <dl className="grid gap-5 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Service
              </dt>
              <dd className="mt-1 font-medium text-[#1f2b4d]">
                {formatServiceTypeLabel(booking.serviceType)}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Passengers
              </dt>
              <dd className="mt-1 font-medium text-[#1f2b4d] tabular-nums">{booking.passengers}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Pick-up
              </dt>
              <dd className="mt-1 text-foreground">{booking.pickupLocation}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Drop-off
              </dt>
              <dd className="mt-1 text-foreground">{booking.dropoffLocation}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Start (Nepal Time)
              </dt>
              <dd className="mt-1 text-foreground tabular-nums">
                {formatNepalDateTime(booking.startAt)}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                End (Nepal Time)
              </dt>
              <dd className="mt-1 text-foreground tabular-nums">
                {formatNepalDateTime(booking.endAt)}
              </dd>
            </div>
            {booking.vehicle ? (
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  Vehicle
                </dt>
                <dd className="mt-1 font-medium text-[#1f2b4d]">
                  {booking.vehicle.name} (driver included)
                </dd>
              </div>
            ) : null}
            {booking.tour ? (
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  Tour
                </dt>
                <dd className="mt-1 font-medium text-[#1f2b4d]">{booking.tour.title}</dd>
              </div>
            ) : null}
          </dl>

          <div className="space-y-3 border-t border-border pt-6 text-sm">
            <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#1f2b4d]">
              Price breakdown (AUD)
            </h2>
            <div className="space-y-2 pt-1">
              {booking.pricingSnapshot.lines.map((line, i) => (
                <div key={i} className="flex justify-between gap-4">
                  <span className="text-muted-foreground">
                    {line.label} × {line.quantity}
                  </span>
                  <span className="font-medium text-[#1f2b4d] tabular-nums">
                    {formatAud(line.totalCents)}
                  </span>
                </div>
              ))}
              {booking.pricingSnapshot.adjustments.map((adj, i) => (
                <div key={i} className="flex justify-between gap-4 text-xs">
                  <span className="text-muted-foreground">{adj.label}</span>
                  <span className="font-medium text-[#1f2b4d] tabular-nums">
                    {adj.amountCents >= 0 ? "+" : ""}
                    {formatAud(adj.amountCents)}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-2 border-t border-border pt-4">
              <div className="flex justify-between text-base font-semibold text-[#1f2b4d] tabular-nums">
                <span>Total</span>
                <span>{formatAud(booking.totalCents)}</span>
              </div>
              <div className="flex justify-between text-muted-foreground tabular-nums">
                <span>Amount paid</span>
                <span>{formatAud(booking.amountPaidCents)}</span>
              </div>
              {balanceCents > 0 ? (
                <div className="flex justify-between font-medium text-amber-800 tabular-nums">
                  <span>Remaining balance</span>
                  <span>{formatAud(balanceCents)}</span>
                </div>
              ) : null}
              {booking.amountRefundedCents > 0 ? (
                <div className="flex justify-between font-medium text-[#3d8fce] tabular-nums">
                  <span>Refunded</span>
                  <span>{formatAud(booking.amountRefundedCents)}</span>
                </div>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-border pt-6">
            {booking.status === "confirmed" || booking.status === "pending_payment" ? (
              <CancelBookingButton reference={booking.reference} guestToken={token} />
            ) : null}
            <Button asChild variant="outline" className="min-h-[40px] rounded-xl">
              <Link href="/contact">Contact dispatch</Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function BookingReferencePage(props: Props) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <Suspense
        fallback={
          <div className="h-96 animate-pulse rounded-2xl border border-border bg-card" />
        }
      >
        <BookingDetailContent {...props} />
      </Suspense>
    </div>
  );
}
