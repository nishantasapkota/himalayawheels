import type { Metadata } from "next";
import Link from "next/link";
import {
  BookingsLedger,
  type SerializedBookingItem,
} from "@/components/account/bookings-ledger";
import { formatServiceTypeLabel } from "@/components/account/booking-status-badge";
import { Button } from "@/components/ui/button";
import { formatNepalDateTime } from "@/lib/formatters";
import { requirePageUser } from "@/server/auth/session";
import { listCustomerBookings } from "@/server/services/customer.service";

export const metadata: Metadata = {
  title: "My Bookings",
  robots: { index: false, follow: false },
};

export default async function AccountBookingsPage() {
  const session = await requirePageUser("/sign-in?next=/account/bookings");
  const bookings = await listCustomerBookings(session.user.id, session.user.email);
  const nowMs = Date.now();

  const serialized: SerializedBookingItem[] = bookings.map((b) => ({
    id: b.id,
    reference: b.reference,
    status: b.status,
    serviceType: b.serviceType,
    title: b.vehicle?.name ?? b.tour?.title ?? formatServiceTypeLabel(b.serviceType),
    imageUrl: b.vehicle?.images?.[0]?.url ?? b.tour?.images?.[0]?.url ?? null,
    pickupLocation: b.pickupLocation,
    dropoffLocation: b.dropoffLocation,
    startFormatted: formatNepalDateTime(b.startAt),
    endFormatted: formatNepalDateTime(b.endAt),
    isUpcoming: b.startAt.getTime() >= nowMs,
    passengers: b.passengers,
    flightNumber: b.flightNumber,
    totalCents: b.totalCents,
    amountPaidCents: b.amountPaidCents,
    amountRefundedCents: b.amountRefundedCents,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-border bg-card p-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#3d8fce]">
            Trips &amp; Receipts
          </p>
          <h1 className="mt-1 font-display text-3xl font-normal tracking-tight text-[#1f2b4d]">
            My Bookings
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Every vehicle rental, airport transfer, and overland tour linked to {session.user.email}.
          </p>
        </div>
        <Button asChild className="min-h-[44px] rounded-xl bg-[#3d8fce] hover:bg-[#337db8]">
          <Link href="/book">New booking</Link>
        </Button>
      </div>

      <BookingsLedger bookings={serialized} />
    </div>
  );
}
