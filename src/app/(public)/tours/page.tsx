import { ArrowRight, Users } from "lucide-react";
import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import Image from "next/image";
import Link from "next/link";
import { PublicClosingCta } from "@/components/public/public-closing-cta";
import { type ExplorerTour, ToursExplorer } from "@/components/public/tours-explorer";
import { VEHICLE_CATEGORY_LABELS } from "@/lib/constants";
import { formatAud } from "@/lib/formatters";
import { listTours } from "@/server/services/catalog.service";

export const metadata: Metadata = {
  title: "Multi-Day Jeep Tours in Nepal",
  description:
    "Explore private multi-day 4WD overland tours across Pokhara, Upper Mustang, Nagarkot, and Chitwan with transparent group pricing in AUD.",
};

async function getCachedTours(): Promise<ExplorerTour[]> {
  "use cache";
  cacheTag("tours");
  cacheLife("minutes");
  const tours = await listTours();
  return tours.map((tour) => {
    const fallbackImg = tour.slug.includes("mustang")
      ? "/images/editorial/tour-mustang.jpg"
      : tour.slug.includes("pokhara")
        ? "/images/editorial/hero-himalaya-road.jpg"
        : "/images/editorial/fleet-sedan-valley.jpg";

    const cover = tour.images[0]?.url.startsWith("/images/editorial/")
      ? tour.images[0]
      : { url: fallbackImg, alt: tour.title };

    return {
      id: tour.id,
      slug: tour.slug,
      title: tour.title,
      summary: tour.summary,
      durationDays: tour.durationDays,
      vehicleType: tour.vehicleType,
      maxPassengers: tour.maxPassengers,
      basePriceCents: tour.basePriceCents,
      requiresQuote: tour.requiresQuote,
      tags: tour.tags,
      coverUrl: cover.url,
      coverAlt: cover.alt,
    };
  });
}

export default async function ToursPage() {
  const tours = await getCachedTours();
  const [featured, ...remaining] = tours;

  return (
    <div className="bg-white">
      {/* Cinematic Mustang / Himalayan hero band */}
      <section className="relative overflow-hidden bg-[#0b1526] text-white">
        <Image
          src="/images/editorial/tour-mustang.jpg"
          alt="Overland 4WD expedition through Upper Mustang in Nepal"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center opacity-50"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0b1526]/95 via-[#0b1526]/70 to-[#0b1526]/30"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#0b1526] via-transparent to-transparent"
        />

        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#7cc0f5]">
            Private Overland Expeditions
          </p>
          <h1 className="mt-3 max-w-3xl font-display text-4xl font-normal leading-[1.04] tracking-[-0.025em] text-white sm:text-6xl">
            Multi-day jeep tours across the Himalaya
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/75 sm:text-lg">
            Priced per private vehicle and mountain driver — never per person — so your group sets
            the pace, departure date, and scenic stops.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/book?service=custom"
              className="group inline-flex min-h-[46px] items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-[#0b1526] transition-all duration-150 hover:bg-[#eef4fa] active:scale-[0.97]"
            >
              Plan a custom itinerary
              <ArrowRight className="hover-arrow-shift h-4 w-4" aria-hidden="true" />
            </Link>
            <span className="rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-medium text-white/90 backdrop-blur-md">
              Pokhara · Upper Mustang · Chitwan · Nagarkot
            </span>
          </div>
        </div>
      </section>

      {/* Featured Tour Spotlight */}
      {featured ? (
        <section
          aria-labelledby="featured-tour-heading"
          className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8"
        >
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#3d8fce]">
                Featured Expedition
              </p>
              <h2
                id="featured-tour-heading"
                className="mt-1.5 font-display text-3xl font-normal tracking-[-0.02em] text-[#0b1526] sm:text-4xl"
              >
                Signature Nepal overland route
              </h2>
            </div>
            <span className="text-xs font-medium text-muted-foreground">
              Private 4WD · Flexible stops · Fixed AUD group rate
            </span>
          </div>

          <article className="group grid gap-8 lg:grid-cols-12 lg:items-center lg:gap-12">
            <Link
              href={`/tours/${featured.slug}`}
              className="relative block aspect-[16/10] overflow-hidden rounded-[26px] bg-[#f4f6f9] ring-1 ring-black/[0.05] lg:col-span-7"
            >
              <Image
                src={featured.coverUrl}
                alt={featured.coverAlt}
                fill
                sizes="(max-width: 1024px) 100vw, 58vw"
                className="hover-zoom-img object-cover"
              />
              <div className="absolute left-4 top-4 flex gap-2">
                <span className="rounded-full border border-white/30 bg-white/88 px-3.5 py-1 text-xs font-semibold text-[#0b1526] tabular-nums backdrop-blur-md">
                  {featured.durationDays} Days
                </span>
                {featured.requiresQuote ? (
                  <span className="rounded-full bg-[#0b1526]/88 px-3.5 py-1 text-xs font-medium text-white backdrop-blur-md">
                    Permit Route
                  </span>
                ) : null}
              </div>
            </Link>

            <div className="space-y-5 lg:col-span-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#3d8fce]">
                {VEHICLE_CATEGORY_LABELS[featured.vehicleType]} · Private Driver Included
              </p>

              <h3 className="font-display text-3xl font-normal leading-[1.1] tracking-[-0.02em] text-[#0b1526] sm:text-4xl">
                <Link
                  href={`/tours/${featured.slug}`}
                  className="transition-colors hover:text-[#3d8fce]"
                >
                  {featured.title}
                </Link>
              </h3>

              <p className="text-base leading-relaxed text-muted-foreground">{featured.summary}</p>

              <div className="flex flex-wrap items-baseline justify-between gap-4 border-y border-black/[0.08] py-4">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                    {featured.requiresQuote ? "Indicative group rate" : "Private group total"}
                  </p>
                  <p className="mt-0.5 font-display text-3xl font-normal tabular-nums text-[#0b1526]">
                    {formatAud(featured.basePriceCents)}
                  </p>
                </div>
                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1f2b4d] tabular-nums">
                  <Users className="h-4 w-4 text-[#3d8fce]" aria-hidden="true" />
                  Up to {featured.maxPassengers} guests
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href={`/tours/${featured.slug}`}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#0b1526] px-6 text-sm font-semibold text-white transition-all duration-150 hover:bg-[#3d8fce] active:scale-[0.97]"
                >
                  Explore itinerary
                  <ArrowRight className="hover-arrow-shift h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href={
                    featured.requiresQuote
                      ? `/book?service=custom&tour=${featured.slug}`
                      : `/book?service=tour&tour=${featured.slug}`
                  }
                  className="inline-flex min-h-[44px] items-center rounded-full border border-black/15 px-5 text-sm font-medium text-[#0b1526] transition-all duration-150 hover:bg-[#f4f6f9] active:scale-[0.97]"
                >
                  {featured.requiresQuote ? "Request quote" : "Reserve tour"}
                </Link>
              </div>
            </div>
          </article>
        </section>
      ) : null}

      {/* Remaining Tours in scalable filterable card grid */}
      {remaining.length > 0 ? <ToursExplorer tours={remaining} /> : null}

      <PublicClosingCta
        eyebrow="Tailored Overland"
        heading="Want to combine Pokhara, Chitwan, or Mustang?"
        body="Share your travel dates and places to visit — our Kathmandu dispatch team will build a private 4WD itinerary with transparent AUD pricing."
        primaryHref="/book?service=custom"
        primaryLabel="Build custom route"
        secondaryHref="/vehicles"
        secondaryLabel="Browse 4WD fleet"
      />
    </div>
  );
}
