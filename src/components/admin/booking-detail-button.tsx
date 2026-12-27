"use client";

import { Eye } from "lucide-react";
import { useState } from "react";
import { AdminDrawer } from "@/components/admin/admin-drawer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { formatAud, formatNepalDateTime } from "@/lib/formatters";
import type { PricingSnapshot } from "@/server/db/schema/booking";

export type AdminBookingDetailItem = {
  id: string;
  reference: string;
  serviceType: string;
  status: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  /** The customer can sign in to manage this booking (else only the emailed guest link). */
  hasAccount: boolean;
  pickupLocation: string;
  dropoffLocation: string;
  startAt: string;
  endAt: string;
  passengers: number;
  luggageCount: number | null;
  flightNumber: string | null;
  notes: string | null;
  paymentMode: string;
  totalCents: number;
  depositCents: number;
  amountPaidCents: number;
  amountRefundedCents: number;
  vehicleName: string | null;
  tourTitle: string | null;
  pricingSnapshot: PricingSnapshot;
  payments: {
    id: string;
    type: string;
    amountCents: number;
    status: string;
    createdAt: string;
  }[];
};

export function CustomerAccessBadge({ hasAccount }: { hasAccount: boolean }) {
  return (
    <Badge
      variant="outline"
      className={
        hasAccount
          ? "border-sky-200 bg-sky-50 text-[11px] text-sky-900"
          : "border-amber-200 bg-amber-50 text-[11px] text-amber-900"
      }
    >
      {hasAccount ? "Account" : "Guest"}
    </Badge>
  );
}

export function BookingDetailButton({ booking }: { booking: AdminBookingDetailItem }) {
  const [open, setOpen] = useState(false);
  const balance = Math.max(0, booking.totalCents - booking.amountPaidCents);

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        onClick={() => setOpen(true)}
        className="h-8 gap-1 px-2.5 text-xs active:scale-[0.97] motion-reduce:active:scale-100"
      >
        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
        View
      </Button>

      <AdminDrawer
        open={open}
        onClose={() => setOpen(false)}
        title={`Booking ${booking.reference}`}
        subtitle={`${booking.serviceType.replaceAll("_", " ")} · ${booking.status.replaceAll("_", " ")}`}
      >
        <div className="space-y-6 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="capitalize">
              {booking.serviceType.replaceAll("_", " ")}
            </Badge>
            <Badge variant={booking.status === "confirmed" ? "default" : "secondary"} className="capitalize">
              {booking.status.replaceAll("_", " ")}
            </Badge>
            {booking.vehicleName ? <Badge variant="outline">{booking.vehicleName}</Badge> : null}
            {booking.tourTitle ? <Badge variant="outline">{booking.tourTitle}</Badge> : null}
          </div>

          <section className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Customer
            </h3>
            <dl className="grid gap-2 rounded-xl border border-border bg-secondary/25 p-3.5 text-xs sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground">Name</dt>
                <dd className="mt-0.5 font-medium text-foreground">{booking.customerName}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Phone</dt>
                <dd className="mt-0.5 font-medium text-foreground tabular-nums">
                  {booking.customerPhone}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-muted-foreground">Email</dt>
                <dd className="mt-0.5 break-all font-medium text-foreground">
                  {booking.customerEmail}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-muted-foreground">Manages booking with</dt>
                <dd className="mt-1 flex items-center gap-2">
                  <CustomerAccessBadge hasAccount={booking.hasAccount} />
                  <span className="text-muted-foreground">
                    {booking.hasAccount ? "Signs in to their account" : "Emailed guest link only"}
                  </span>
                </dd>
              </div>
            </dl>
          </section>

          <section className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Schedule &amp; Route (Nepal Time)
            </h3>
            <dl className="grid gap-2.5 rounded-xl border border-border bg-secondary/25 p-3.5 text-xs sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground">Start</dt>
                <dd className="mt-0.5 font-medium text-foreground tabular-nums">
                  {formatNepalDateTime(new Date(booking.startAt))}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">End</dt>
                <dd className="mt-0.5 font-medium text-foreground tabular-nums">
                  {formatNepalDateTime(new Date(booking.endAt))}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-muted-foreground">Pick-up</dt>
                <dd className="mt-0.5 break-words font-medium text-foreground">
                  {booking.pickupLocation}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-muted-foreground">Drop-off</dt>
                <dd className="mt-0.5 break-words font-medium text-foreground">
                  {booking.dropoffLocation}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Passengers</dt>
                <dd className="mt-0.5 font-medium text-foreground tabular-nums">
                  {booking.passengers}
                </dd>
              </div>
              {booking.luggageCount !== null ? (
                <div>
                  <dt className="text-muted-foreground">Luggage</dt>
                  <dd className="mt-0.5 font-medium text-foreground tabular-nums">
                    {booking.luggageCount} bags
                  </dd>
                </div>
              ) : null}
              {booking.flightNumber ? (
                <div className="sm:col-span-2">
                  <dt className="text-muted-foreground">Flight Number</dt>
                  <dd className="mt-0.5 font-mono font-medium text-foreground">
                    {booking.flightNumber}
                  </dd>
                </div>
              ) : null}
            </dl>
          </section>

          <section className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Pricing Breakdown (AUD)
            </h3>
            <div className="space-y-2 rounded-xl border border-border bg-secondary/25 p-3.5 text-xs">
              {booking.pricingSnapshot.lines.map((line, idx) => (
                <div key={idx} className="flex justify-between gap-3">
                  <span className="text-muted-foreground">
                    {line.label}
                    {line.quantity > 1 ? ` × ${line.quantity}` : ""}
                  </span>
                  <span className="font-medium text-foreground tabular-nums">
                    {formatAud(line.totalCents)}
                  </span>
                </div>
              ))}
              {booking.pricingSnapshot.adjustments.map((adj, idx) => (
                <div key={idx} className="flex justify-between gap-3">
                  <span className="text-muted-foreground">{adj.label}</span>
                  <span className="font-medium text-foreground tabular-nums">
                    {adj.amountCents >= 0 ? "+" : ""}
                    {formatAud(adj.amountCents)}
                  </span>
                </div>
              ))}
              <Separator />
              <div className="flex justify-between font-semibold text-foreground">
                <span>Total</span>
                <span className="tabular-nums">{formatAud(booking.totalCents)}</span>
              </div>
              <div className="flex justify-between text-emerald-800">
                <span>Paid</span>
                <span className="font-medium tabular-nums">{formatAud(booking.amountPaidCents)}</span>
              </div>
              {balance > 0 ? (
                <div className="flex justify-between text-amber-800">
                  <span>Balance Due</span>
                  <span className="font-medium tabular-nums">{formatAud(balance)}</span>
                </div>
              ) : null}
              {booking.amountRefundedCents > 0 ? (
                <div className="flex justify-between text-destructive">
                  <span>Refunded</span>
                  <span className="font-medium tabular-nums">
                    {formatAud(booking.amountRefundedCents)}
                  </span>
                </div>
              ) : null}
            </div>
          </section>

          {booking.payments.length > 0 ? (
            <section className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Payment History
              </h3>
              <ul className="divide-y divide-border rounded-xl border border-border text-xs">
                {booking.payments.map((p) => (
                  <li key={p.id} className="flex items-center justify-between px-3.5 py-2.5">
                    <div>
                      <span className="font-medium capitalize text-foreground">{p.type}</span>
                      <span className="ml-2 text-muted-foreground tabular-nums">
                        {formatNepalDateTime(new Date(p.createdAt))}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-[10px] capitalize">
                        {p.status}
                      </Badge>
                      <span className="font-semibold text-foreground tabular-nums">
                        {formatAud(p.amountCents)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {booking.notes ? (
            <section className="space-y-1.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Customer Notes
              </h3>
              <p className="whitespace-pre-line break-words rounded-xl border border-border bg-secondary/25 p-3.5 text-xs leading-relaxed text-foreground">
                {booking.notes}
              </p>
            </section>
          ) : null}
        </div>
      </AdminDrawer>
    </>
  );
}
