import type { Metadata } from "next";
import { ArrowRight, Calendar, Car, Compass, FileText, MapPin, MessageSquare, Plane, Users } from "lucide-react";
import Link from "next/link";
import { InquiryStatusBadge } from "@/components/account/booking-status-badge";
import { Button } from "@/components/ui/button";
import { INQUIRY_TYPE_LABELS, VEHICLE_CATEGORY_LABELS } from "@/lib/constants";
import { formatAud, formatNepalDateTime } from "@/lib/formatters";
import { requirePageUser } from "@/server/auth/session";
import { listCustomerInquiries } from "@/server/services/customer.service";

export const metadata: Metadata = {
  title: "Inquiries",
  robots: { index: false, follow: false },
};

export default async function AccountInquiriesPage() {
  const session = await requirePageUser("/sign-in?next=/account/inquiries");
  const inquiries = await listCustomerInquiries(session.user.email);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-border bg-card p-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#3d8fce]">
            Vehicle Rentals, Flights &amp; Custom Quotes
          </p>
          <h1 className="mt-1 font-display text-3xl font-normal tracking-tight text-[#1f2b4d]">
            My Inquiries
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track your vehicle rental enquiries, domestic Nepal airplane ticket requests, custom
            overland itineraries, and dispatch messages.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" className="min-h-[44px] rounded-xl">
            <Link href="/vehicles">Request vehicle rental</Link>
          </Button>
          <Button asChild variant="outline" className="min-h-[44px] rounded-xl">
            <Link href="/contact">Contact dispatch</Link>
          </Button>
          <Button asChild className="min-h-[44px] rounded-xl bg-[#3d8fce] hover:bg-[#337db8]">
            <Link href="/flight-inquiry">Request flight quote</Link>
          </Button>
        </div>
      </div>

      {inquiries.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card p-10 text-center">
          <p className="text-base font-semibold text-[#1f2b4d]">No inquiries on file</p>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
            Need a chauffeur-driven vehicle rental, domestic Nepal airplane tickets, or a custom
            multi-day itinerary? Submit an enquiry using {session.user.email} and follow its status
            here.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <Button asChild variant="outline" className="min-h-[44px] rounded-xl">
              <Link href="/vehicles">Browse vehicles</Link>
            </Button>
            <Button asChild variant="outline" className="min-h-[44px] rounded-xl">
              <Link href="/contact">Message dispatch</Link>
            </Button>
            <Button asChild className="min-h-[44px] rounded-xl bg-[#3d8fce] hover:bg-[#337db8]">
              <Link href="/flight-inquiry">Request flight quote</Link>
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {inquiries.map((inq) => {
            const meta = inq.metadata;
            const typeLabel =
              INQUIRY_TYPE_LABELS[inq.type] ?? inq.type.replaceAll("_", " ");

            return (
              <article
                key={inq.id}
                className="rounded-2xl border border-border bg-card p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {inq.type === "vehicle_rental" ? (
                      <Car className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                    ) : inq.type === "flight_inquiry" ? (
                      <Plane className="h-4 w-4 text-[#3d8fce]" aria-hidden="true" />
                    ) : inq.type === "custom_trip" ? (
                      <Compass className="h-4 w-4 text-[#3d8fce]" aria-hidden="true" />
                    ) : (
                      <MessageSquare className="h-4 w-4 text-[#3d8fce]" aria-hidden="true" />
                    )}
                    <span className="text-sm font-semibold text-[#1f2b4d]">{typeLabel}</span>
                    <InquiryStatusBadge status={inq.status} />
                  </div>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    Submitted {formatNepalDateTime(inq.createdAt)}
                  </span>
                </div>

                {meta?.kind === "vehicle_rental" ? (
                  <div className="mt-3 space-y-2 rounded-xl bg-secondary/50 px-4 py-3 text-xs text-[#1f2b4d]">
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
                      {meta.transmissionPreference !== "any" ? (
                        <span className="capitalize">
                          Transmission: {meta.transmissionPreference}
                        </span>
                      ) : null}
                    </div>
                  </div>
                ) : meta?.kind === "flight_inquiry" ? (
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl bg-secondary/50 px-4 py-2.5 text-xs text-[#1f2b4d]">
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
                    {meta.preferredAirline ? (
                      <span className="text-muted-foreground">
                        Airline: {meta.preferredAirline}
                      </span>
                    ) : null}
                  </div>
                ) : meta?.kind === "custom_trip" ? (
                  <div className="mt-3 space-y-1.5 rounded-xl bg-secondary/50 px-4 py-3 text-xs text-[#1f2b4d]">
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

                <p className="mt-3 whitespace-pre-line text-sm text-foreground/90">{inq.message}</p>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-3.5">
                  {inq.quotation ? (
                    <div className="inline-flex items-center gap-2 text-xs font-medium text-[#1f2b4d]">
                      <FileText className="h-4 w-4 text-[#3d8fce]" aria-hidden="true" />
                      <span>
                        Quotation ready:{" "}
                        <strong className="font-semibold tabular-nums">
                          {formatAud(inq.quotation.amountCents)}
                        </strong>
                      </span>
                    </div>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      Open to view status and quotation updates
                    </span>
                  )}

                  <Button
                    asChild
                    size="sm"
                    variant={inq.quotation && inq.status !== "converted" ? "default" : "outline"}
                    className={
                      inq.quotation && inq.status !== "converted"
                        ? "rounded-xl bg-[#3d8fce] hover:bg-[#337db8]"
                        : "rounded-xl"
                    }
                  >
                    <Link href={`/account/inquiries/${inq.id}`}>
                      {inq.quotation && inq.status !== "converted"
                        ? "View Quotation & Checkout"
                        : "View Details"}
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
