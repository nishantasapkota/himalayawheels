import {
  ArrowLeft,
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  Compass,
  FileText,
  MapPin,
  MessageSquare,
  Plane,
  Users,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { InquiryStatusBadge } from "@/components/account/booking-status-badge";
import { InquiryQuotationCheckout } from "@/components/account/inquiry-quotation-checkout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { INQUIRY_TYPE_LABELS, VEHICLE_CATEGORY_LABELS } from "@/lib/constants";
import { formatAud, formatNepalDateTime } from "@/lib/formatters";
import { requirePageUser } from "@/server/auth/session";
import { getCustomerInquiryDetail } from "@/server/services/customer.service";

export const metadata: Metadata = {
  title: "Inquiry & Quotation",
  robots: { index: false, follow: false },
};

type Props = {
  params: Promise<{ id: string }>;
};

export default async function AccountInquiryDetailPage({ params }: Props) {
  const { id } = await params;
  const session = await requirePageUser(
    `/sign-in?next=${encodeURIComponent(`/account/inquiries/${id}`)}`,
  );

  const isStaff = session.user.role === "admin" || session.user.role === "staff";
  const result = await getCustomerInquiryDetail({
    inquiryId: id,
    userEmail: session.user.email,
    allowAnyEmail: isStaff,
  });

  if (result.status === "not_found") {
    notFound();
  }

  if (result.status === "wrong_account") {
    return (
      <div className="space-y-6">
        <Link
          href="/account/inquiries"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-[#1f2b4d]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to My Inquiries
        </Link>

        <div className="rounded-2xl border border-border bg-card p-8 text-center space-y-4">
          <h1 className="font-display text-2xl font-normal text-[#1f2b4d]">
            Signed in with a different email
          </h1>
          <p className="mx-auto max-w-md text-sm text-muted-foreground">
            You are currently signed in as <strong>{session.user.email}</strong>, but this quotation
            was sent to another email address. Please sign out and sign in with the email address
            you used to submit the enquiry.
          </p>
          <Button asChild variant="outline" className="min-h-[44px] rounded-xl">
            <Link href="/account/inquiries">Go to My Inquiries</Link>
          </Button>
        </div>
      </div>
    );
  }

  const { inquiry: inq, confirmedBooking } = result;
  const meta = inq.metadata;
  const quote = inq.quotation;
  const typeLabel = INQUIRY_TYPE_LABELS[inq.type] ?? inq.type.replaceAll("_", " ");
  const isStaffPreview =
    isStaff && inq.email.trim().toLowerCase() !== session.user.email.trim().toLowerCase();

  return (
    <div className="space-y-6">
      <Link
        href="/account/inquiries"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-[#1f2b4d]"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Back to My Inquiries
      </Link>

      {isStaffPreview ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
          <strong>Staff preview:</strong> Viewing quotation for{" "}
          <span className="font-medium">{inq.name}</span> ({inq.email}). Only the customer signed in
          with {inq.email} can complete checkout.
        </div>
      ) : null}

      {/* Header card */}
      <div className="rounded-2xl border border-border bg-card p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#3d8fce]">
              {inq.type === "vehicle_rental" ? (
                <Car className="h-4 w-4" aria-hidden="true" />
              ) : inq.type === "flight_inquiry" ? (
                <Plane className="h-4 w-4" aria-hidden="true" />
              ) : inq.type === "custom_trip" ? (
                <Compass className="h-4 w-4" aria-hidden="true" />
              ) : (
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{typeLabel}</span>
            </div>
            <h1 className="mt-1.5 font-display text-2xl font-normal tracking-tight text-[#1f2b4d] sm:text-3xl">
              {quote ? quote.summaryLabel : `${typeLabel} Enquiry`}
            </h1>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              Submitted {formatNepalDateTime(inq.createdAt)}
            </p>
          </div>
          <InquiryStatusBadge status={inq.status} />
        </div>

        {/* Quotation section */}
        {quote ? (
          <div className="mt-6 rounded-2xl border border-[#3d8fce]/25 bg-[#3d8fce]/[0.04] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/80 pb-4">
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-[#3d8fce]" aria-hidden="true" />
                <div>
                  <h2 className="text-base font-semibold text-[#1f2b4d]">Official Quotation</h2>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    Quoted {formatNepalDateTime(new Date(quote.quotedAt))}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  Total (AUD)
                </p>
                <p className="font-display text-3xl font-semibold tracking-tight text-[#1f2b4d] tabular-nums">
                  {formatAud(quote.amountCents)}
                </p>
              </div>
            </div>

            <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  Service
                </dt>
                <dd className="mt-1 font-medium text-foreground">{quote.summaryLabel}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  Passengers
                </dt>
                <dd className="mt-1 font-medium text-foreground tabular-nums">
                  {quote.passengers} {quote.passengers === 1 ? "passenger" : "passengers"}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  Pick-up
                </dt>
                <dd className="mt-1 break-words text-foreground">{quote.pickupLocation}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  Drop-off
                </dt>
                <dd className="mt-1 break-words text-foreground">{quote.dropoffLocation}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                  Travel Dates (Nepal Time)
                </dt>
                <dd className="mt-1 font-medium text-foreground tabular-nums">
                  {quote.startDate}
                  {quote.endDate && quote.endDate !== quote.startDate ? ` → ${quote.endDate}` : ""}
                </dd>
              </div>
              {quote.notes ? (
                <div className="sm:col-span-2">
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                    Inclusions &amp; Notes
                  </dt>
                  <dd className="mt-1 whitespace-pre-line break-words rounded-xl bg-card/80 p-3 text-sm text-foreground/90">
                    {quote.notes}
                  </dd>
                </div>
              ) : null}
            </dl>

            {quote.items && quote.items.length > 0 ? (
              <div className="mt-5 overflow-hidden rounded-xl border border-border/80 bg-card">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-border/80 bg-secondary/40 text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                      <th scope="col" className="px-4 py-2.5">
                        Item / Description
                      </th>
                      <th scope="col" className="px-4 py-2.5 text-right">
                        Amount (AUD)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60 bg-card">
                    {quote.items.map((line, index) => (
                      <tr key={`${line.name}-${index}`}>
                        <td className="break-words px-4 py-3 text-foreground">{line.name}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-medium text-[#1f2b4d] tabular-nums">
                          {formatAud(line.priceCents)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-border bg-secondary/30 font-semibold text-[#1f2b4d]">
                      <th scope="row" className="px-4 py-3 text-left text-sm font-semibold">
                        Total (AUD)
                      </th>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-base font-bold tabular-nums">
                        {formatAud(quote.amountCents)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            ) : null}

            <div className="mt-6 border-t border-border/80 pt-5">
              {confirmedBooking ? (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                  <div className="flex items-center gap-2.5 text-emerald-900">
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
                    <div>
                      <p className="text-sm font-semibold">
                        Paid &amp; Confirmed ({confirmedBooking.reference})
                      </p>
                      <p className="text-xs text-emerald-800">
                        Paid {formatAud(confirmedBooking.amountPaidCents)} of{" "}
                        {formatAud(confirmedBooking.totalCents)}
                      </p>
                    </div>
                  </div>
                  <Button asChild size="sm" className="rounded-xl bg-[#3d8fce] hover:bg-[#337db8]">
                    <Link href={`/booking/${encodeURIComponent(confirmedBooking.reference)}`}>
                      View Booking Receipt
                    </Link>
                  </Button>
                </div>
              ) : isStaffPreview ? (
                <Badge variant="outline">Customer checkout button appears here for {inq.email}</Badge>
              ) : (
                <InquiryQuotationCheckout
                  inquiryId={inq.id}
                  amountCents={quote.amountCents}
                  needsPhone={!inq.phone?.trim()}
                />
              )}
            </div>
          </div>
        ) : (
          <div className="mt-6 flex items-start gap-3 rounded-2xl border border-border bg-secondary/40 p-5 text-sm text-muted-foreground">
            <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[#3d8fce]" aria-hidden="true" />
            <div>
              <p className="font-semibold text-[#1f2b4d]">Awaiting quotation from dispatch</p>
              <p className="mt-1">
                Our Kathmandu team is reviewing your enquiry. As soon as your quotation is ready, it
                will appear right here with a secure checkout option.
              </p>
            </div>
          </div>
        )}

        {/* Original enquiry details */}
        <div className="mt-6 space-y-4 border-t border-border pt-6">
          <h2 className="text-sm font-semibold text-[#1f2b4d]">Your Enquiry Details</h2>

          {meta?.kind === "vehicle_rental" ? (
            <div className="space-y-2 rounded-xl bg-secondary/50 px-4 py-3 text-xs text-[#1f2b4d]">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                <span className="font-semibold">
                  {meta.vehicleName}
                  {meta.vehicleCategory
                    ? ` (${VEHICLE_CATEGORY_LABELS[meta.vehicleCategory]})`
                    : ""}
                </span>
                <span className="inline-flex items-center gap-1 text-muted-foreground tabular-nums">
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  {meta.startDate} {meta.startTime} – {meta.endDate} {meta.endTime}
                </span>
                <span className="inline-flex items-center gap-1 text-muted-foreground tabular-nums">
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  {meta.passengers} {meta.passengers === 1 ? "passenger" : "passengers"}
                </span>
              </div>
              <div className="flex flex-wrap items-start gap-x-4 gap-y-1 text-muted-foreground">
                <span className="inline-flex items-start gap-1 break-words">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    <strong className="font-medium text-[#1f2b4d]">Route:</strong>{" "}
                    {meta.pickupLocation} → {meta.dropoffLocation}
                  </span>
                </span>
                <span>
                  {meta.driverOption === "self_drive" ? "Self-drive" : "With driver"}
                </span>
                <span>
                  {meta.drivingArea === "outside_valley"
                    ? "Outside Kathmandu Valley"
                    : "Within Kathmandu Valley"}
                </span>
              </div>
            </div>
          ) : meta?.kind === "flight_inquiry" ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl bg-secondary/50 px-4 py-3 text-xs text-[#1f2b4d]">
              <span className="font-semibold">
                {meta.from} → {meta.to}
              </span>
              <span className="capitalize text-muted-foreground">
                {meta.tripType.replaceAll("_", " ")}
              </span>
              <span className="inline-flex items-center gap-1 text-muted-foreground tabular-nums">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                {meta.departureDate}
                {meta.returnDate ? ` – ${meta.returnDate}` : ""}
              </span>
              <span className="inline-flex items-center gap-1 text-muted-foreground tabular-nums">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                {meta.adults + meta.children + meta.infants} travelers
              </span>
              <span className="capitalize text-muted-foreground">
                {meta.cabinClass.replaceAll("_", " ")}
              </span>
            </div>
          ) : meta?.kind === "custom_trip" ? (
            <div className="space-y-1.5 rounded-xl bg-secondary/50 px-4 py-3 text-xs text-[#1f2b4d]">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="inline-flex items-start gap-1 font-semibold break-words">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {meta.startLocation}
                    {meta.destinations && meta.destinations.length > 0
                      ? ` → ${meta.destinations.join(" → ")}`
                      : ""}
                    {meta.dropoffLocation ? ` → ${meta.dropoffLocation}` : ""}
                  </span>
                </span>
                <span className="text-muted-foreground tabular-nums">
                  {meta.startDate} · {meta.days} {meta.days === 1 ? "day" : "days"}
                </span>
                <span className="text-muted-foreground tabular-nums">
                  {meta.passengers} {meta.passengers === 1 ? "passenger" : "passengers"}
                </span>
              </div>
              <p className="break-words text-muted-foreground">{meta.placesToVisit}</p>
            </div>
          ) : null}

          <p className="whitespace-pre-line break-words text-sm leading-relaxed text-foreground/90">
            {inq.message}
          </p>
        </div>
      </div>
    </div>
  );
}
