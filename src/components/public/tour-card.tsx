import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { VEHICLE_CATEGORY_LABELS } from "@/lib/constants";
import { formatAud } from "@/lib/formatters";
import type { TourRecord } from "@/server/services/catalog.service";

export function TourCard({ tour }: { tour: TourRecord }) {
  const fallbackImg = tour.slug.includes("mustang")
    ? "/images/editorial/tour-mustang.jpg"
    : tour.slug.includes("pokhara")
      ? "/images/editorial/hero-himalaya-road.jpg"
      : "/images/editorial/fleet-sedan-valley.jpg";

  const cover = tour.images[0]?.url.startsWith("/images/editorial/")
    ? tour.images[0]
    : { url: fallbackImg, alt: tour.title };

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border/90 bg-card transition-[transform,border-color,box-shadow] duration-200 ease-[var(--ease-out)] hover:-translate-y-0.5 hover:border-[#1f2b4d]/20 hover:shadow-[0_14px_34px_rgb(20,24,25,0.06)]">
      <Link
        href={`/tours/${tour.slug}`}
        className="relative block aspect-[16/10] overflow-hidden bg-secondary"
      >
        <Image
          src={cover.url}
          alt={cover.alt}
          fill
          sizes="(max-width: 768px) 100vw, 33vw"
          className="hover-zoom-img object-cover"
        />
        <div className="absolute left-3.5 top-3.5 flex gap-2">
          <span className="rounded-full border border-white/40 bg-white/88 px-3 py-1 text-[11px] font-semibold tracking-wide text-[#1f2b4d] tabular-nums backdrop-blur-md">
            {tour.durationDays} Days
          </span>
          {tour.requiresQuote ? (
            <span className="rounded-full bg-[#1f2b4d]/90 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-md">
              Permit Route
            </span>
          ) : null}
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#3d8fce] tabular-nums">
          {VEHICLE_CATEGORY_LABELS[tour.vehicleType]} · Up to {tour.maxPassengers} guests
        </p>

        <h3 className="mt-2 font-display text-xl font-medium leading-snug tracking-[-0.015em] text-[#1f2b4d]">
          <Link href={`/tours/${tour.slug}`} className="transition-colors hover:text-[#3d8fce]">
            {tour.title}
          </Link>
        </h3>

        <p className="mt-2.5 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
          {tour.summary}
        </p>

        <div className="mt-auto flex items-end justify-between border-t border-border/80 pt-5">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
              {tour.requiresQuote ? "Indicative, starting from" : "Per group, starting from"}
            </p>
            <p className="mt-0.5 text-lg font-semibold tabular-nums text-[#1f2b4d]">
              {formatAud(tour.basePriceCents)}
            </p>
          </div>
          <Link
            href={`/tours/${tour.slug}`}
            className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-[#3d8fce] transition-colors hover:text-[#1f2b4d]"
          >
            Itinerary
            <ArrowUpRight className="hover-arrow-shift h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}
