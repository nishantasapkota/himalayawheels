import { CheckCircle2, Clock, RefreshCw, UserRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BookingStatusBadge } from "@/components/account/booking-status-badge";
import { Button } from "@/components/ui/button";
import { formatAud, formatNepalDateTime } from "@/lib/formatters";
import { getSession } from "@/server/auth/session";
import { emailHasAccount } from "@/server/services/account-lookup.service";
import { buildGuestBookingPath, getBookingForViewer } from "@/server/services/booking.service";
import { reconcilePendingBookingWithStripe } from "@/server/services/payment.service";

export const metadata: Metadata = {
  title: "Booking Confirmation",
  robots: { index: false, follow: false },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function str(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

/**
 * Display-only Stripe success landing page.
 * NEVER marks a booking confirmed — always re-reads authoritative status from Postgres.
 */
async function BookingSuccessContent({ searchParams }: { searchParams: SearchParams }) {
  const [params, session] = await Promise.all([searchParams, getSession()]);
  const reference = str(params.reference);
  const token = str(params.token);
  const checkoutSessionId = str(params.session_id);

  if (!reference) {
    return (
      <div className="rounded-2xl border border-border bg-card p-8 text-center space-y-4">
        <h1 className="font-display text-3xl font-normal text-[#1f2b4d]">
          Booking reference missing
        </h1>
        <p className="text-sm text-muted-foreground">
          Please open the confirmation link sent to your email address.
        </p>
        <Button asChild className="min-h-[44px] rounded-xl bg-[#3d8fce] hover:bg-[#337db8]">
          <Link href="/">Return Home</Link>
        </Button>
      </div>
    );
  }

  let booking = await getBookingForViewer({
    reference,
    token,
    checkoutSessionId,
    userId: session?.user.id,
    userEmail: session?.user.email,
  });

  if (booking && booking.status === "pending_payment") {
    const confirmedNow = await reconcilePendingBookingWithStripe(booking.id);
    if (confirmedNow) {
      booking = await getBookingForViewer({
        reference,
        token,
        checkoutSessionId,
        userId: session?.user.id,
        userEmail: session?.user.email,
      });
    }
  }

  if (!booking) {
    return (
      <div className="rounded-2xl border border-border bg-card p-8 text-center space-y-4">
        <h1 className="font-display text-3xl font-normal text-[#1f2b4d]">Booking not found</h1>
        <p className="text-sm text-muted-foreground">
          We could not verify access to booking <strong className="font-mono">{reference}</strong>.
          Please use the secure link from your confirmation email.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button asChild className="min-h-[44px] rounded-xl bg-[#3d8fce] hover:bg-[#337db8]">
            <Link href="/booking/find">Find my booking</Link>
          </Button>
          <Button asChild variant="outline" className="min-h-[44px] rounded-xl">
            <Link href="/">Return Home</Link>
          </Button>
        </div>
      </div>
    );
  }

  const isConfirmed = booking.status === "confirmed";
  // Guests reach this page through the Stripe session id (only the paying browser has it)
  // or their emailed link, so they get the same secure link we email them.
  const isGuestViewer =
    booking.grantedBy === "token" || booking.grantedBy === "checkout_session";
  const detailHref = isGuestViewer
    ? buildGuestBookingPath(booking.id, booking.reference)
    : `/booking/${encodeURIComponent(booking.reference)}`;
  const offerAccount = !session && isConfirmed;
  const customerHasAccount = offerAccount ? await emailHasAccount(booking.customerEmail) : false;
  const refreshParams = new URLSearchParams({ reference: booking.reference });
  if (token) refreshParams.set("token", token);
  if (checkoutSessionId) refreshParams.set("session_id", checkoutSessionId);

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card">
      <div className="flex flex-col items-center border-b border-border bg-secondary/35 px-6 py-8 text-center sm:px-8">
        {isConfirmed ? (
          <CheckCircle2 className="h-11 w-11 text-emerald-600" aria-hidden="true" />
        ) : (
          <Clock className="h-11 w-11 text-amber-600" aria-hidden="true" />
        )}
        <div className="mt-4">
          <BookingStatusBadge status={booking.status} />
        </div>
        <h1 className="mt-3 font-display text-3xl font-normal tracking-[-0.02em] text-[#1f2b4d]">
          {isConfirmed
            ? `Booking ${booking.reference} confirmed`
            : `Finalising booking ${booking.reference}`}
        </h1>
        <p className="mt-2 max-w-lg text-sm leading-relaxed text-muted-foreground">
          {isConfirmed
            ? "Your payment has been verified by Stripe and confirmation emails have been sent."
            : "Stripe is confirming your payment via webhook. Refresh in a few seconds to see your updated receipt."}
        </p>
      </div>

      <div className="space-y-6 p-6 sm:p-8">
        <dl className="grid gap-5 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Reference
            </dt>
            <dd className="mt-1 font-mono font-semibold text-[#1f2b4d]">{booking.reference}</dd>
          </div>
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Total / Paid
            </dt>
            <dd className="mt-1 font-semibold text-[#1f2b4d] tabular-nums">
              {formatAud(booking.totalCents)} (Paid: {formatAud(booking.amountPaidCents)})
            </dd>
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
          <div className="sm:col-span-2">
            <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Start (Nepal Time)
            </dt>
            <dd className="mt-1 text-foreground tabular-nums">
              {formatNepalDateTime(booking.startAt)}
            </dd>
          </div>
        </dl>

        <div className="flex flex-wrap justify-center gap-3 border-t border-border pt-6">
          {!isConfirmed ? (
            <Button asChild variant="outline" className="min-h-[44px] rounded-xl">
              <Link
                href={`/booking/success?${refreshParams.toString()}`}
              >
                <RefreshCw className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Refresh Status
              </Link>
            </Button>
          ) : null}
          <Button
            asChild
            className="min-h-[44px] rounded-xl bg-[#3d8fce] px-6 hover:bg-[#337db8] active:scale-[0.98]"
          >
            <Link href={detailHref}>View / manage booking</Link>
          </Button>
          {isGuestViewer ? (
            <p className="w-full text-center text-xs text-muted-foreground">
              We&apos;ve also emailed this link to <strong>{booking.customerEmail}</strong>. Keep it
              private: anyone with the link can view and cancel this booking.
            </p>
          ) : null}
        </div>

        {offerAccount ? (
          <div className="flex flex-col gap-3 rounded-2xl border border-border bg-secondary/35 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <UserRound className="mt-0.5 h-5 w-5 shrink-0 text-[#3d8fce]" aria-hidden="true" />
              {customerHasAccount ? (
                <p className="text-sm text-muted-foreground">
                  <strong className="font-semibold text-[#1f2b4d]">
                    This booking is in your account.
                  </strong>{" "}
                  Sign in with {booking.customerEmail} to see all your bookings in one place.
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">
                  <strong className="font-semibold text-[#1f2b4d]">
                    Create an account to manage all your bookings.
                  </strong>{" "}
                  Use {booking.customerEmail} and this booking will be there automatically.
                  It&apos;s optional.
                </p>
              )}
            </div>
            <Button asChild variant="outline" className="min-h-[44px] shrink-0 rounded-xl">
              <Link
                href={
                  customerHasAccount
                    ? `/sign-in?next=${encodeURIComponent("/account/bookings")}`
                    : `/sign-up?next=${encodeURIComponent("/account/bookings")}`
                }
              >
                {customerHasAccount ? "Sign in" : "Create account"}
              </Link>
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default function BookingSuccessPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6 lg:px-8">
      <Suspense
        fallback={
          <div className="h-80 animate-pulse rounded-2xl border border-border bg-card" />
        }
      >
        <BookingSuccessContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
