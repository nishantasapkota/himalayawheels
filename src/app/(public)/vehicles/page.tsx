import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import Image from "next/image";
import { Suspense } from "react";
import { SectionClosingCta } from "@/components/public/public-closing-cta";
import { type ExplorerVehicle, VehiclesExplorer } from "@/components/public/vehicles-explorer";
import { listVehicles } from "@/server/services/catalog.service";
import { getPageContent } from "@/server/services/site-content.service";

export async function generateMetadata(): Promise<Metadata> {
  const c = await getPageContent("page.vehicles");
  return { title: c.metaTitle, description: c.metaDescription };
}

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
      allowSelfDrive: v.allowSelfDrive,
      coverUrl: cover.url,
      coverAlt: cover.alt,
    };
  });
}

async function VehiclesCatalogLoader({ searchParams }: { searchParams: SearchParams }) {
  const [vehicles, raw] = await Promise.all([getCachedAllVehicles(), searchParams]);
  const rawSelfDrive = firstValue(raw.selfDrive).toLowerCase();
  const rawDriver = firstValue(raw.driver).toLowerCase();
  const initialDriverMode =
    rawSelfDrive === "true" || rawSelfDrive === "1" || rawDriver === "self_drive"
      ? "self_drive"
      : rawDriver === "with_driver"
        ? "with_driver"
        : "all";
  return (
    <VehiclesExplorer
      vehicles={vehicles}
      initialCategory={firstValue(raw.category)}
      initialQuery={firstValue(raw.q)}
      initialDriverMode={initialDriverMode}
    />
  );
}

export default async function VehiclesPage({ searchParams }: { searchParams: SearchParams }) {
  const c = await getPageContent("page.vehicles");
  return (
    <div className="bg-white">
      {/* Cinematic dark-alpine hero band */}
      <section className="relative overflow-hidden bg-[#0b1526] text-white">
        <Image
          src={c.heroImage.url}
          alt={c.heroImage.alt}
          unoptimized={c.heroImage.url.endsWith(".svg")}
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
            {c.eyebrow}
          </p>
          <h1 className="mt-3 max-w-3xl font-display text-4xl font-normal leading-[1.04] tracking-[-0.025em] text-white sm:text-6xl">
            {c.heading}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/75 sm:text-lg">
            {c.lead}
          </p>

          {c.chips.length > 0 ? (
            <div className="mt-8 flex flex-wrap gap-2.5 text-xs font-medium text-white/90">
              {c.chips.map((chip) => (
                <span
                  key={chip}
                  className="rounded-full border border-white/15 bg-white/10 px-4 py-1.5 backdrop-blur-md"
                >
                  {chip}
                </span>
              ))}
            </div>
          ) : null}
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

      <SectionClosingCta c={c} />
    </div>
  );
}
