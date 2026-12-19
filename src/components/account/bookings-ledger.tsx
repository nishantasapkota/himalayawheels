"use client";

import { CalendarRange, Car, MapPin, Plane, Receipt, Users } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import {
  BookingStatusBadge,
  formatServiceTypeLabel,
} from "@/components/account/booking-status-badge";
import { CancelBookingButton } from "@/components/public/cancel-booking-button";
import { Button } from "@/components/ui/button";
import { formatAud } from "@/lib/formatters";
import { cn } from "@/lib/utils";

export type SerializedBookingItem = {
  id: string;
  reference: string;
  status: string;
  serviceType: string;
  title: string;
  imageUrl: string | null;
  pickupLocation: string;
  dropoffLocation: string;
  startFormatted: string;
  endFormatted: string;
  isUpcoming: boolean;
  passengers: number;
  flightNumber: string | null;
  totalCents: number;
  amountPaidCents: number;
  amountRefundedCents: number;
};

type FilterKey = "all" | "upcoming" | "pending" | "completed" | "cancelled";

const FILTERS: ReadonlyArray<{ key: FilterKey; label: string }> = [
  { key: "all", label: "All" },
  { key: "upcoming", label: "Upcoming" },
  { key: "pending", label: "Pending" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
];

export function BookingsLedger({ bookings }: { bookings: SerializedBookingItem[] }) {
  const [filter, setFilter] = useState<FilterKey>("all");

  const counts: Record<FilterKey, number> = {
    all: bookings.length,
    upcoming: bookings.filter(
      (b) => (b.status === "confirmed" || b.status === "pending_payment") && b.isUpcoming,
    ).length,
    pending: bookings.filter((b) => b.status === "pending_payment").length,
    completed: bookings.filter((b) => b.status === "completed").length,
    cancelled: bookings.filter((b) => b.status === "cancelled" || b.status === "expired").length,
  };

  const filtered = bookings.filter((b) => {
    switch (filter) {
      case "upcoming":
        return (b.status === "confirmed" || b.status === "pending_payment") && b.isUpcoming;
      case "pending":
        return b.status === "pending_payment";
      case "completed":
        return b.status === "completed";
      case "cancelled":
        return b.status === "cancelled" || b.status === "expired";
      default:
        return true;
    }
  });

  return (
    <div className="space-y-5">
      <div
        role="tablist"
        aria-label="Filter bookings by status"
        className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-border bg-card p-1.5"
      >
        {FILTERS.map(({ key, label }) => {
          const active = filter === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(key)}
              className={cn(
                "inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium transition-colors",
                active
                  ? "bg-[#1f2b4d] text-white"
                  : "text-muted-foreground hover:bg-secondary hover:text-[#1f2b4d]",
              )}
            >
              <span>{label}</span>
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums",
                  active ? "bg-white/15 text-white" : "bg-secondary text-[#1f2b4d]",
                )}
              >
                {counts[key]}
              </span>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card p-10 text-center">
          <p className="text-base font-semibold text-[#1f2b4d]">
            {bookings.length === 0 ? "No bookings yet" : `No ${filter} bookings`}
          </p>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
            {bookings.length === 0
              ? "When you book a private vehicle, airport transfer, or overland tour using your account email, it will appear here with your AUD receipt."
              : "Switch tabs above to view your other trips or start a new booking."}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            {bookings.length > 0 && filter !== "all" ? (
              <Button variant="outline" className="min-h-[44px] rounded-xl" onClick={() => setFilter("all")}>
                Show all bookings
              </Button>
            ) : null}
            <Button asChild className="min-h-[44px] rounded-xl bg-[#3d8fce] hover:bg-[#337db8]">
              <Link href="/vehicles">Browse vehicles</Link>
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((b) => {
            const canCancel =
              (b.status === "confirmed" || b.status === "pending_payment") && b.isUpcoming;
            const balanceCents = Math.max(0, b.totalCents - b.amountPaidCents);
            return (
              <article
                key={b.id}
                className="rounded-2xl border border-border bg-card p-5 transition-colors hover:border-[#3d8fce]/40 sm:p-6"
              >
                <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
                  <div className="flex items-start gap-4">
                    {b.imageUrl ? (
                      <img
                        src={b.imageUrl}
                        alt={b.title}
                        className="hidden h-20 w-28 shrink-0 rounded-xl border border-border object-cover sm:block"
                      />
                    ) : (
                      <div className="hidden h-20 w-24 shrink-0 items-center justify-center rounded-xl border border-border bg-secondary/60 text-[#1f2b4d] sm:flex">
                        <Car className="h-6 w-6" aria-hidden="true" />
                      </div>
                    )}

                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-[#1f2b4d]">
                          {b.reference}
                        </span>
                        <BookingStatusBadge status={b.status} />
                        <span className="text-xs text-muted-foreground">
                          {formatServiceTypeLabel(b.serviceType)}
                        </span>
                      </div>

                      <h2 className="text-base font-semibold text-[#1f2b4d]">{b.title}</h2>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarRange className="h-3.5 w-3.5" aria-hidden="true" />
                          {b.startFormatted}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                          {b.pickupLocation} → {b.dropoffLocation}
                        </span>
                        <span className="inline-flex items-center gap-1.5 tabular-nums">
                          <Users className="h-3.5 w-3.5" aria-hidden="true" />
                          {b.passengers} {b.passengers === 1 ? "passenger" : "passengers"}
                        </span>
                        {b.flightNumber ? (
                          <span className="inline-flex items-center gap-1.5 font-mono">
                            <Plane className="h-3.5 w-3.5" aria-hidden="true" />
                            {b.flightNumber}
                          </span>
                        ) : null}
                      </div>

                      <p className="pt-0.5 text-xs font-medium text-[#1f2b4d] tabular-nums">
                        Total {formatAud(b.totalCents)} · Paid {formatAud(b.amountPaidCents)}
                        {balanceCents > 0 && b.status !== "cancelled" && b.status !== "expired"
                          ? ` · Balance ${formatAud(balanceCents)}`
                          : ""}
                        {b.amountRefundedCents > 0
                          ? ` · Refunded ${formatAud(b.amountRefundedCents)}`
                          : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 md:shrink-0">
                    <Button asChild variant="outline" size="sm" className="min-h-[40px] rounded-xl">
                      <Link href={`/booking/${encodeURIComponent(b.reference)}`}>
                        <Receipt className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                        View receipt
                      </Link>
                    </Button>
                    {canCancel ? <CancelBookingButton reference={b.reference} /> : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
