import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import Image from "next/image";
import { Suspense } from "react";
import { PublicClosingCta } from "@/components/public/public-closing-cta";
import { type ExplorerVehicle, VehiclesExplorer } from "@/components/public/vehicles-explorer";
import { listVehicles } from "@/server/services/catalog.service";

export const metadata: Metadata = {
  title: "Vehicles With Driver",
  description:
    "Browse chauffeur-driven sedans, 4WD jeeps, vans, buses, luxury SUVs, and electric vehicles available across Nepal in AUD.",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function firstValue(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

async function getCachedAllVehicles(): Promise<ExplorerVehicle[]> {
  "use cache";
  cacheTag("vehicles");
  cacheLife("minutes");
  const vehicles = await listVehicles({ sort: "featured" });
  return vehicles.map((v) => {
    const fallbackImg =
      v.category === "jeep_4wd"
        ? "/images/editorial/fleet-4wd.jpg"
        : "/images/editorial/fleet-sedan-valley.jpg";
    const cover = v.images[0]?.url.startsWith("/images/editorial/")
      ? v.images[0]
      : { url: fallbackImg, alt: v.name };
    return {
      id: v.id,
      slug: v.slug,
      name: v.name,
      category: v.category,
      description: v.description,
      seatsMin: v.seatsMin,
      seatsMax: v.seatsMax,
      bags: v.bags,
      transmission: v.transmission,
      fuelType: v.fuelType,
      dailyPriceCents: v.dailyPriceCents,
      coverUrl: cover.url,
      coverAlt: cover.alt,
    };
  });
}

async function VehiclesCatalogLoader({ searchParams }: { searchParams: SearchParams }) {
  const [vehicles, raw] = await Promise.all([getCachedAllVehicles(), searchParams]);
  return (
    <VehiclesExplorer
      vehicles={vehicles}
      initialCategory={firstValue(raw.category)}
      initialQuery={firstValue(raw.q)}
    />
  );
}

export default function VehiclesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="bg-white">
      {/* Cinematic dark-alpine hero band */}
      <section className="relative overflow-hidden bg-[#0b1526] text-white">
        <Image
          src="/images/editorial/fleet-4wd.jpg"
          alt="Private 4WD vehicle overlooking the Nepal Himalaya"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center opacity-45"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0b1526]/95 via-[#0b1526]/75 to-[#0b1526]/35"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#0b1526] via-transparent to-transparent"
        />

        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#7cc0f5]">
            Chauffeur-Driven Fleet
          </p>
          <h1 className="mt-3 max-w-3xl font-display text-4xl font-normal leading-[1.04] tracking-[-0.025em] text-white sm:text-6xl">
            Every road in Nepal, with a local driver
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/75 sm:text-lg">
            Daily rates are per 24-hour block in AUD and include a vetted Nepali driver. Choose
            quiet electric SUVs for Kathmandu Valley or high-clearance 4WDs for mountain passes.
          </p>

          <div className="mt-8 flex flex-wrap gap-2.5 text-xs font-medium text-white/90">
            <span className="rounded-full border border-white/15 bg-white/10 px-4 py-1.5 backdrop-blur-md">
              Licensed driver included
            </span>
            <span className="rounded-full border border-white/15 bg-white/10 px-4 py-1.5 backdrop-blur-md">
              Enquiry-based · No upfront payment
            </span>
            <span className="rounded-full border border-white/15 bg-white/10 px-4 py-1.5 backdrop-blur-md">
              Free cancellation 24h prior (NPT)
            </span>
          </div>
        </div>
      </section>

      <Suspense
        fallback={
          <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
            <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-80 animate-pulse rounded-[22px] bg-[#f4f6f9]" />
              ))}
            </div>
          </div>
        }
      >
        <VehiclesCatalogLoader searchParams={searchParams} />
      </Suspense>

      <PublicClosingCta
        eyebrow="Custom Logistics"
        heading="Not sure which vehicle fits your route?"
        body="Tell us your destinations, passenger count, and luggage — our Kathmandu dispatch team will match the right chassis and driver."
        primaryHref="/book?service=rental"
        primaryLabel="Request vehicle quote"
        secondaryHref="/contact"
        secondaryLabel="Ask dispatch"
      />
    </div>
  );
}
