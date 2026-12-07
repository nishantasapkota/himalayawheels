"use client";

import { ArrowRight, ArrowUpRight, ChevronDown, Search, SlidersHorizontal, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { VEHICLE_CATEGORY_LABELS, type VehicleCategory } from "@/lib/constants";
import { formatAud, formatSeatRange } from "@/lib/formatters";
import { cn } from "@/lib/utils";

export type ExplorerVehicle = {
  id: string;
  slug: string;
  name: string;
  category: VehicleCategory;
  description: string | null;
  seatsMin: number;
  seatsMax: number;
  bags: number;
  transmission: "automatic" | "manual" | "both";
  fuelType: string;
  dailyPriceCents: number;
  coverUrl: string;
  coverAlt: string;
};

type SortKey = "featured" | "price_asc" | "price_desc" | "seats_desc";

export function VehiclesExplorer({
  vehicles,
  initialCategory = "",
  initialQuery = "",
}: {
  vehicles: ExplorerVehicle[];
  initialCategory?: string;
  initialQuery?: string;
}) {
  const [category, setCategory] = useState<string>(initialCategory);
  const [transmission, setTransmission] = useState<"any" | "automatic" | "manual">("any");
  const [minSeats, setMinSeats] = useState<number>(0);
  const [sort, setSort] = useState<SortKey>("featured");
  const [query, setQuery] = useState<string>(initialQuery);

  const availableCategories = useMemo(() => {
    const set = new Set(vehicles.map((v) => v.category));
    return Array.from(set);
  }, [vehicles]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = vehicles.filter((v) => {
      if (category && v.category !== category) return false;
      if (transmission !== "any" && v.transmission !== "both" && v.transmission !== transmission)
        return false;
      if (minSeats > 0 && v.seatsMax < minSeats) return false;
      if (q) {
        const hay = `${v.name} ${v.description ?? ""} ${VEHICLE_CATEGORY_LABELS[v.category]} ${v.fuelType} ${v.transmission}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sort === "price_asc") return [...list].sort((a, b) => a.dailyPriceCents - b.dailyPriceCents);
    if (sort === "price_desc") return [...list].sort((a, b) => b.dailyPriceCents - a.dailyPriceCents);
    if (sort === "seats_desc") return [...list].sort((a, b) => b.seatsMax - a.seatsMax);
    return list;
  }, [vehicles, category, transmission, minSeats, sort, query]);

  const hasActiveFilters =
    Boolean(category) || transmission !== "any" || minSeats > 0 || Boolean(query.trim()) || sort !== "featured";

  function resetAll() {
    setCategory("");
    setTransmission("any");
    setMinSeats(0);
    setSort("featured");
    setQuery("");
  }

  return (
    <div>
      {/* Translucent Apple-style sticky control bar */}
      <div className="sticky top-[72px] z-30 border-b border-black/[0.06] bg-white/82 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* Category pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 lg:pb-0">
              <button
                type="button"
                onClick={() => setCategory("")}
                className={cn(
                  "min-h-[38px] shrink-0 rounded-full px-4 text-xs font-medium transition-all duration-150 active:scale-[0.96]",
                  category === ""
                    ? "bg-[#0b1526] text-white"
                    : "bg-[#f4f6f9] text-[#1f2b4d]/80 hover:bg-[#e8eef5] hover:text-[#0b1526]",
                )}
              >
                All fleet
              </button>
              {availableCategories.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(active ? "" : cat)}
                    className={cn(
                      "min-h-[38px] shrink-0 rounded-full px-4 text-xs font-medium transition-all duration-150 active:scale-[0.96]",
                      active
                        ? "bg-[#0b1526] text-white"
                        : "bg-[#f4f6f9] text-[#1f2b4d]/80 hover:bg-[#e8eef5] hover:text-[#0b1526]",
                    )}
                  >
                    {VEHICLE_CATEGORY_LABELS[cat]}
                  </button>
                );
              })}
            </div>

            {/* Compact right-side controls */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:w-48 sm:flex-none">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search model, EV..."
                  aria-label="Search vehicles"
                  className="h-[38px] w-full rounded-full border border-black/[0.09] bg-white pl-8 pr-3 text-xs text-[#0b1526] placeholder:text-muted-foreground focus:border-[#3d8fce] focus:outline-none"
                />
              </div>

              <div className="relative">
                <select
                  value={transmission}
                  onChange={(e) => setTransmission(e.target.value as "any" | "automatic" | "manual")}
                  aria-label="Transmission"
                  className="h-[38px] appearance-none rounded-full border border-black/[0.09] bg-white pl-3.5 pr-8 text-xs font-medium text-[#1f2b4d] focus:border-[#3d8fce] focus:outline-none"
                >
                  <option value="any">Any gearbox</option>
                  <option value="automatic">Automatic</option>
                  <option value="manual">Manual</option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
              </div>

              <div className="relative">
                <select
                  value={minSeats}
                  onChange={(e) => setMinSeats(Number(e.target.value))}
                  aria-label="Minimum seats"
                  className="h-[38px] appearance-none rounded-full border border-black/[0.09] bg-white pl-3.5 pr-8 text-xs font-medium text-[#1f2b4d] focus:border-[#3d8fce] focus:outline-none"
                >
                  <option value={0}>Any seats</option>
                  <option value={4}>4+ seats</option>
                  <option value={6}>6+ seats</option>
                  <option value={10}>10+ seats</option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
              </div>

              <div className="relative">
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as SortKey)}
                  aria-label="Sort vehicles"
                  className="h-[38px] appearance-none rounded-full border border-black/[0.09] bg-white pl-3.5 pr-8 text-xs font-medium text-[#1f2b4d] focus:border-[#3d8fce] focus:outline-none"
                >
                  <option value="featured">Featured</option>
                  <option value="price_asc">Price: Low → High</option>
                  <option value="price_desc">Price: High → Low</option>
                  <option value="seats_desc">Most seats</option>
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
      </div>

      {/* Open-ground vehicle showcase */}
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <p className="inline-flex items-center gap-2 tabular-nums">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#3d8fce]" aria-hidden="true" />
            <span>
              <strong className="font-semibold text-[#0b1526]">{filtered.length}</strong>{" "}
              {filtered.length === 1 ? "vehicle" : "vehicles"} ready with licensed local driver
            </span>
          </p>
          <Link
            href="/book?service=custom"
            className="font-medium text-[#3d8fce] transition-colors hover:text-[#0b1526]"
          >
            Need a multi-vehicle convoy? Request custom →
          </Link>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-[28px] bg-[#f6f8fb] px-6 py-16 text-center">
            <p className="font-display text-2xl text-[#0b1526]">No vehicles match those filters</p>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
              Reset your selection to view the full Nepal fleet, or ask our dispatch team for a
              custom group vehicle.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={resetAll}
                className="min-h-[44px] rounded-full bg-[#0b1526] px-6 text-sm font-medium text-white transition-all hover:bg-[#1a2942] active:scale-[0.97]"
              >
                Show all vehicles
              </button>
              <Link
                href="/book?service=custom"
                className="inline-flex min-h-[44px] items-center rounded-full border border-black/15 bg-white px-6 text-sm font-medium text-[#0b1526] transition-all hover:bg-[#f4f6f9] active:scale-[0.97]"
              >
                Request custom trip
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((vehicle) => (
              <article key={vehicle.id} className="group flex flex-col">
                <Link
                  href={`/vehicles/${vehicle.slug}`}
                  className="relative block aspect-[16/11] overflow-hidden rounded-[22px] bg-[#f4f6f9] ring-1 ring-black/[0.05]"
                >
                  <Image
                    src={vehicle.coverUrl}
                    alt={vehicle.coverAlt}
                    fill
                    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                    className="hover-zoom-img object-cover"
                  />
                  <span className="absolute left-3.5 top-3.5 rounded-full border border-white/30 bg-white/85 px-3 py-1 text-[11px] font-semibold tracking-wide text-[#0b1526] backdrop-blur-md">
                    {VEHICLE_CATEGORY_LABELS[vehicle.category]}
                  </span>
                </Link>

                <div className="flex flex-1 flex-col pt-5">
                  <div className="flex items-baseline justify-between gap-4">
                    <h2 className="font-display text-2xl font-normal leading-snug tracking-[-0.015em] text-[#0b1526]">
                      <Link
                        href={`/vehicles/${vehicle.slug}`}
                        className="transition-colors hover:text-[#3d8fce]"
                      >
                        {vehicle.name}
                      </Link>
                    </h2>
                    <div className="shrink-0 text-right">
                      <p className="text-base font-semibold tabular-nums text-[#0b1526]">
                        {formatAud(vehicle.dailyPriceCents)}
                      </p>
                      <p className="text-[11px] text-muted-foreground">/ 24h day</p>
                    </div>
                  </div>

                  <p className="mt-2 text-xs font-medium tracking-wide text-muted-foreground tabular-nums">
                    {formatSeatRange(vehicle.seatsMin, vehicle.seatsMax)} · {vehicle.bags} bags ·{" "}
                    <span className="capitalize">{vehicle.transmission}</span> ·{" "}
                    <span className="capitalize">{vehicle.fuelType}</span>
                  </p>

                  {vehicle.description ? (
                    <p className="mt-2.5 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                      {vehicle.description}
                    </p>
                  ) : null}

                  <div className="mt-auto flex items-center justify-between border-t border-black/[0.07] pt-4 mt-5">
                    <Link
                      href={`/vehicles/${vehicle.slug}`}
                      className="inline-flex min-h-[38px] items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-[#0b1526]"
                    >
                      View specs
                      <ArrowRight className="hover-arrow-shift h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                    <Link
                      href={`/book?service=rental&vehicle=${vehicle.slug}`}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-[#0b1526] px-4 text-xs font-semibold text-white transition-all duration-150 hover:bg-[#3d8fce] active:scale-[0.96]"
                    >
                      Enquire
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
