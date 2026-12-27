"use client";

import { ArrowRight, ArrowUpRight, ChevronDown, Search, SlidersHorizontal, Users, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { VEHICLE_CATEGORY_LABELS, type VehicleCategory } from "@/lib/constants";
import { formatAud } from "@/lib/formatters";
import { cn } from "@/lib/utils";

export type ExplorerTour = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  durationDays: number;
  vehicleType: VehicleCategory;
  maxPassengers: number;
  basePriceCents: number;
  requiresQuote: boolean;
  tags: string[];
  coverUrl: string;
  coverAlt: string;
};

type DurationFilter = "all" | "short" | "medium" | "long";
type SortKey = "featured" | "price_asc" | "price_desc" | "duration_asc";

export function ToursExplorer({ tours }: { tours: ExplorerTour[] }) {
  const [duration, setDuration] = useState<DurationFilter>("all");
  const [vehicleType, setVehicleType] = useState<string>("all");
  const [sort, setSort] = useState<SortKey>("featured");
  const [query, setQuery] = useState("");

  const vehicleTypes = useMemo(() => {
    const set = new Set(tours.map((t) => t.vehicleType));
    return Array.from(set);
  }, [tours]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = tours.filter((t) => {
      if (duration === "short" && t.durationDays > 3) return false;
      if (duration === "medium" && (t.durationDays < 4 || t.durationDays > 6)) return false;
      if (duration === "long" && t.durationDays < 7) return false;
      if (vehicleType !== "all" && t.vehicleType !== vehicleType) return false;
      if (q) {
        const hay =
          `${t.title} ${t.summary} ${t.tags.join(" ")} ${VEHICLE_CATEGORY_LABELS[t.vehicleType]}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sort === "price_asc") return [...list].sort((a, b) => a.basePriceCents - b.basePriceCents);
    if (sort === "price_desc") return [...list].sort((a, b) => b.basePriceCents - a.basePriceCents);
    if (sort === "duration_asc") return [...list].sort((a, b) => a.durationDays - b.durationDays);
    return list;
  }, [tours, duration, vehicleType, sort, query]);

  const hasActiveFilters =
    duration !== "all" || vehicleType !== "all" || sort !== "featured" || Boolean(query.trim());

  function resetAll() {
    setDuration("all");
    setVehicleType("all");
    setSort("featured");
    setQuery("");
  }

  return (
    <section aria-labelledby="all-tours-heading">
      {/* Translucent sticky filter bar for scaling to many tours */}
      <div className="sticky top-[72px] z-30 border-y border-black/[0.06] bg-white/82 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 lg:pb-0">
            {(
              [
                { key: "all", label: "All durations" },
                { key: "short", label: "1–3 Days" },
                { key: "medium", label: "4–6 Days" },
                { key: "long", label: "7+ Days" },
              ] as const
            ).map(({ key, label }) => {
              const active = duration === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setDuration(key)}
                  className={cn(
                    "min-h-[38px] shrink-0 rounded-full px-4 text-xs font-medium transition-all duration-150 active:scale-[0.96]",
                    active
                      ? "bg-[#0b1526] text-white"
                      : "bg-[#f4f6f9] text-[#1f2b4d]/80 hover:bg-[#e8eef5] hover:text-[#0b1526]",
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-52 sm:flex-none">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search Mustang, Pokhara..."
                aria-label="Search tours"
                className="h-[38px] w-full rounded-full border border-black/[0.09] bg-white pl-8 pr-3 text-xs text-[#0b1526] placeholder:text-muted-foreground focus:border-[#3d8fce] focus:outline-none"
              />
            </div>

            {vehicleTypes.length > 1 ? (
              <div className="relative">
                <select
                  value={vehicleType}
                  onChange={(e) => setVehicleType(e.target.value)}
                  aria-label="Vehicle type"
                  className="h-[38px] appearance-none rounded-full border border-black/[0.09] bg-white pl-3.5 pr-8 text-xs font-medium text-[#1f2b4d] focus:border-[#3d8fce] focus:outline-none"
                >
                  <option value="all">All vehicles</option>
                  {vehicleTypes.map((vt) => (
                    <option key={vt} value={vt}>
                      {VEHICLE_CATEGORY_LABELS[vt]}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
              </div>
            ) : null}

            <div className="relative">
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
                aria-label="Sort tours"
                className="h-[38px] appearance-none rounded-full border border-black/[0.09] bg-white pl-3.5 pr-8 text-xs font-medium text-[#1f2b4d] focus:border-[#3d8fce] focus:outline-none"
              >
                <option value="featured">Featured</option>
                <option value="price_asc">Price: Low → High</option>
                <option value="price_desc">Price: High → Low</option>
                <option value="duration_asc">Shortest first</option>
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
            </div>

            {hasActiveFilters ? (
              <button
                type="button"
                onClick={resetAll}
                className="inline-flex h-[38px] items-center gap-1 rounded-full px-3 text-xs font-medium text-[#3d8fce] transition-colors hover:bg-[#eef4fa] active:scale-[0.96]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Reset
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Card grid */}
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#3d8fce]">
              All Overland Routes
            </p>
            <h2
              id="all-tours-heading"
              className="mt-1.5 font-display text-3xl font-normal tracking-[-0.02em] text-[#0b1526] sm:text-4xl"
            >
              Explore more Nepal tours
            </h2>
          </div>
          <p className="inline-flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#3d8fce]" aria-hidden="true" />
            <span>
              <strong className="font-semibold text-[#0b1526]">{filtered.length}</strong>{" "}
              {filtered.length === 1 ? "route" : "routes"} · Private vehicle &amp; driver included
            </span>
          </p>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-[26px] bg-[#f6f8fb] px-6 py-16 text-center">
            <p className="font-display text-2xl text-[#0b1526]">No tours match those filters</p>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
              Reset your filters to see every overland route, or ask our dispatch team to design a
              custom multi-day itinerary.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={resetAll}
                className="min-h-[44px] rounded-full bg-[#0b1526] px-6 text-sm font-medium text-white transition-all hover:bg-[#3d8fce] active:scale-[0.97]"
              >
                Show all tours
              </button>
              <Link
                href="/book?service=custom"
                className="inline-flex min-h-[44px] items-center rounded-full border border-black/15 bg-white px-6 text-sm font-medium text-[#0b1526] transition-all hover:bg-[#f4f6f9] active:scale-[0.97]"
              >
                Plan custom itinerary
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((tour) => (
              <article key={tour.id} className="group flex flex-col">
                <Link
                  href={`/tours/${tour.slug}`}
                  className="relative block aspect-[16/10] overflow-hidden rounded-[22px] bg-[#f4f6f9] ring-1 ring-black/[0.05]"
                >
                  <Image
                    src={tour.coverUrl}
                    alt={tour.coverAlt}
                    fill
                    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                    className="hover-zoom-img object-cover"
                  />
                  <div className="absolute left-3.5 top-3.5 flex gap-2">
                    <span className="rounded-full border border-white/30 bg-white/88 px-3 py-1 text-[11px] font-semibold text-[#0b1526] tabular-nums backdrop-blur-md">
                      {tour.durationDays} Days
                    </span>
                    {tour.requiresQuote ? (
                      <span className="rounded-full bg-[#0b1526]/88 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-md">
                        Permit Route
                      </span>
                    ) : null}
                  </div>
                </Link>

                <div className="flex flex-1 flex-col pt-5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#3d8fce]">
                    <span>{VEHICLE_CATEGORY_LABELS[tour.vehicleType]}</span>
                    <span className="inline-flex items-center gap-1 font-medium normal-case tracking-normal text-muted-foreground tabular-nums">
                      <Users className="h-3.5 w-3.5" aria-hidden="true" />
                      Up to {tour.maxPassengers}
                    </span>
                  </div>

                  <h3 className="mt-2 font-display text-2xl font-normal leading-snug tracking-[-0.015em] text-[#0b1526]">
                    <Link
                      href={`/tours/${tour.slug}`}
                      className="transition-colors hover:text-[#3d8fce]"
                    >
                      {tour.title}
                    </Link>
                  </h3>

                  <p className="mt-2.5 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                    {tour.summary}
                  </p>

                  <div className="mt-auto flex items-center justify-between border-t border-black/[0.07] pt-4 mt-5">
                    <div>
                      <p className="text-[11px] text-muted-foreground">
                        {tour.requiresQuote ? "Indicative, starting from" : "Per group, starting from"}
                      </p>
                      <p className="text-base font-semibold tabular-nums text-[#0b1526]">
                        {formatAud(tour.basePriceCents)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/tours/${tour.slug}`}
                        className="inline-flex min-h-[38px] items-center gap-1 px-2 text-xs font-medium text-muted-foreground transition-colors hover:text-[#0b1526]"
                      >
                        Itinerary
                        <ArrowRight className="hover-arrow-shift h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                      <Link
                        href={
                          tour.requiresQuote
                            ? `/book?service=custom&tour=${tour.slug}`
                            : `/book?service=tour&tour=${tour.slug}`
                        }
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-[#0b1526] px-4 text-xs font-semibold text-white transition-all duration-150 hover:bg-[#3d8fce] active:scale-[0.96]"
                      >
                        {tour.requiresQuote ? "Quote" : "Book"}
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
