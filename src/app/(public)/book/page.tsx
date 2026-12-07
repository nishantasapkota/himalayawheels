import { Clock, ShieldCheck, Wallet } from "lucide-react";
import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { Suspense } from "react";
import { BookingWizard, type WizardPrefill } from "@/components/forms/booking-wizard";
import { getSession } from "@/server/auth/session";
import { listTours, listTransferCatalog, listVehicles } from "@/server/services/catalog.service";
import { getSiteSettings } from "@/server/services/cms.service";

export const metadata: Metadata = {
  title: "Book a Transfer, Tour or Submit an Enquiry",
  description:
    "Pay online in AUD for fixed-price airport transfers, city transfers, and tour packages, or submit a free enquiry for vehicle rentals, airplane tickets, and custom trips.",
};

async function getCachedWizardCatalog() {
  "use cache";
  cacheTag("vehicles", "tours", "transfers", "site-settings");
  cacheLife("minutes");

  const [vehicles, tours, transfers, settings] = await Promise.all([
    listVehicles({ sort: "featured" }),
    listTours(),
    listTransferCatalog(),
    getSiteSettings(),
  ]);

  return {
    vehicles: vehicles.map((v) => ({
      slug: v.slug,
      name: v.name,
      category: v.category,
      seatsMax: v.seatsMax,
      dailyPriceCents: v.dailyPriceCents,
    })),
    tours: tours.map((t) => ({
      slug: t.slug,
      title: t.title,
      durationDays: t.durationDays,
      maxPassengers: t.maxPassengers,
      basePriceCents: t.basePriceCents,
      requiresQuote: t.requiresQuote,
      addons: t.addons ?? [],
    })),
    airports: transfers.airports.map((a) => ({
      slug: a.slug,
      name: a.name,
      airportCode: a.airportCode,
    })),
    areas: transfers.areas.map((a) => ({
      slug: a.slug,
      name: a.name,
      airportCode: a.airportCode,
    })),
    holdMinutes: settings.holdMinutes,
    freeCancellationHours: settings.freeCancellationHours,
  };
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function str(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

async function BookingWizardLoader({ searchParams }: { searchParams: SearchParams }) {
  const [catalog, raw, session] = await Promise.all([
    getCachedWizardCatalog(),
    searchParams,
    getSession(),
  ]);
  const prefill: WizardPrefill = {
    service: str(raw.service),
    vehicle: str(raw.vehicle),
    tour: str(raw.tour),
    direction: str(raw.direction),
    airport: str(raw.airport),
    destination: str(raw.destination),
    route: str(raw.route),
    category: str(raw.category),
    date: str(raw.date),
    passengers: str(raw.passengers),
  };

  return (
    <BookingWizard
      vehicles={catalog.vehicles}
      tours={catalog.tours}
      airports={catalog.airports}
      areas={catalog.areas}
      holdMinutes={catalog.holdMinutes}
      freeCancellationHours={catalog.freeCancellationHours}
      prefill={prefill}
      currentUser={
        session?.user
          ? { name: session.user.name ?? "", email: session.user.email }
          : null
      }
    />
  );
}

export default function BookPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="bg-white">
      <section className="relative overflow-hidden bg-[#0b1526] text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#3d8fce]/22 blur-3xl"
        />
        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#7cc0f5]">
            Bookings &amp; Enquiries
          </p>
          <h1 className="mt-2.5 font-display text-4xl font-normal leading-[1.06] tracking-[-0.025em] text-white sm:text-5xl">
            Plan your Nepal journey
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-white/70">
            Instant AUD Stripe Checkout for fixed-price airport transfers, city transfers, and tour
            packages. Submit a no-obligation enquiry for vehicle rentals, airplane tickets, and
            custom trips.
          </p>

          <div className="mt-7 flex flex-wrap gap-2.5 text-xs font-medium text-white/90">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 backdrop-blur-md">
              <Wallet className="h-3.5 w-3.5 text-[#7cc0f5]" aria-hidden="true" />
              AUD Stripe Checkout
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 backdrop-blur-md">
              <Clock className="h-3.5 w-3.5 text-[#7cc0f5]" aria-hidden="true" />
              Nepal Time (UTC+05:45)
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 backdrop-blur-md">
              <ShieldCheck className="h-3.5 w-3.5 text-[#7cc0f5]" aria-hidden="true" />
              24h free cancellation
            </span>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 pb-24 pt-10 sm:px-6 lg:px-8">
        <Suspense
          fallback={<div className="h-96 animate-pulse rounded-[24px] bg-[#f4f6f9]" />}
        >
          <BookingWizardLoader searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
