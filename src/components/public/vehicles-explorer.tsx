"use client";

import {
  ArrowRight,
  ArrowUpDown,
  ArrowUpRight,
  Car,
  ChevronDown,
  KeyRound,
  Search,
  SlidersHorizontal,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  VEHICLE_CATEGORY_LABELS,
  VEHICLE_DRIVER_MODE_LABELS,
  vehicleAllowsDriver,
  vehicleAllowsSelfDrive,
  type VehicleCategory,
  type VehicleDriverMode,
} from "@/lib/constants";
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
  driverMode: VehicleDriverMode;
  coverUrl: string;
  coverAlt: string;
};

type DriverModeFilter = "all" | "self_drive" | "with_driver";
type SortKey = "featured" | "price_asc" | "price_desc" | "seats_desc";

export function VehiclesExplorer({
  vehicles,
  initialCategory = "",
  initialQuery = "",
  initialDriverMode = "all",
}: {
  vehicles: ExplorerVehicle[];
  initialCategory?: string;
  initialQuery?: string;
  initialDriverMode?: DriverModeFilter;
}) {
  const [driverMode, setDriverMode] = useState<DriverModeFilter>(initialDriverMode);
  const [category, setCategory] = useState<string>(initialCategory);
  const [transmission, setTransmission] = useState<"any" | "automatic" | "manual">("any");
  const [minSeats, setMinSeats] = useState<number>(0);
  const [sort, setSort] = useState<SortKey>("featured");
  const [query, setQuery] = useState<string>(initialQuery);

  const availableCategories = useMemo(() => {
    const set = new Set(vehicles.map((v) => v.category));
    return Array.from(set);
  }, [vehicles]);

  const modeCounts = useMemo(() => {
    let selfDrive = 0;
    let withDriver = 0;
    for (const v of vehicles) {
      if (vehicleAllowsSelfDrive(v.driverMode)) selfDrive += 1;
      if (vehicleAllowsDriver(v.driverMode)) withDriver += 1;
    }
    return {
      all: vehicles.length,
      self_drive: selfDrive,
      with_driver: withDriver,
    };
  }, [vehicles]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = vehicles.filter((v) => {
      if (driverMode === "self_drive" && !vehicleAllowsSelfDrive(v.driverMode)) return false;
      if (driverMode === "with_driver" && !vehicleAllowsDriver(v.driverMode)) return false;
      if (category && v.category !== category) return false;
      if (transmission !== "any" && v.transmission !== "both" && v.transmission !== transmission)
        return false;
      if (minSeats > 0 && v.seatsMax < minSeats) return false;
      if (q) {
        const driverKeywords =
          v.driverMode === "self_drive"
            ? "self drive self-drive no driver"
            : v.driverMode === "both"
              ? "self drive self-drive with driver driver included both"
              : "with driver driver included chauffeur";
        const hay =
          `${v.name} ${v.description ?? ""} ${VEHICLE_CATEGORY_LABELS[v.category]} ${v.fuelType} ${v.transmission} ${driverKeywords}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sort === "price_asc") return [...list].sort((a, b) => a.dailyPriceCents - b.dailyPriceCents);
    if (sort === "price_desc") return [...list].sort((a, b) => b.dailyPriceCents - a.dailyPriceCents);
    if (sort === "seats_desc") return [...list].sort((a, b) => b.seatsMax - a.seatsMax);
    return list;
  }, [vehicles, driverMode, category, transmission, minSeats, sort, query]);

  const activeFilterChips = useMemo(() => {
    const chips: Array<{ key: string; label: string; onClear: () => void }> = [];
    if (driverMode === "self_drive") {
      chips.push({ key: "mode", label: "Self-drive", onClear: () => setDriverMode("all") });
    } else if (driverMode === "with_driver") {
      chips.push({ key: "mode", label: "Driver included", onClear: () => setDriverMode("all") });
    }
    if (category) {
      chips.push({
        key: "category",
        label: VEHICLE_CATEGORY_LABELS[category as VehicleCategory] ?? category,
        onClear: () => setCategory(""),
      });
    }
    if (transmission !== "any") {
      chips.push({
        key: "transmission",
        label: `${transmission === "automatic" ? "Automatic" : "Manual"} gearbox`,
        onClear: () => setTransmission("any"),
      });
    }
    if (minSeats > 0) {
      chips.push({
        key: "seats",
        label: `${minSeats}+ seats`,
        onClear: () => setMinSeats(0),
      });
    }
    if (query.trim()) {
      chips.push({
        key: "query",
        label: `“${query.trim()}”`,
        onClear: () => setQuery(""),
      });
    }
    return chips;
  }, [driverMode, category, transmission, minSeats, query]);

  const hasActiveFilters = activeFilterChips.length > 0 || sort !== "featured";

  function resetAll() {
    setDriverMode("all");
    setCategory("");
    setTransmission("any");
    setMinSeats(0);
    setSort("featured");
    setQuery("");
  }

  const modeTabs: Array<{
    value: DriverModeFilter;
    label: string;
    count: number;
    icon: typeof Car;
  }> = [
    { value: "all", label: "All vehicles", count: modeCounts.all, icon: Car },
    { value: "self_drive", label: "Self-drive", count: modeCounts.self_drive, icon: KeyRound },
    { value: "with_driver", label: "With driver", count: modeCounts.with_driver, icon: UserCheck },
  ];

  return (
    <div>
      {/* Clean 2-tier filter bar: sticky on desktop/tablet, non-blocking on mobile */}
      <div className="border-b border-black/[0.07] bg-white/92 backdrop-blur-xl md:sticky md:top-[72px] md:z-30">
        <div className="mx-auto max-w-7xl space-y-3.5 px-4 py-4 sm:px-6 lg:px-8">
          {/* Tier 1: Driving-mode segmented tabs + search */}
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div
              role="tablist"
              aria-label="Filter by driving option"
              className="grid grid-cols-3 gap-1 rounded-2xl bg-[#f1f4f9] p-1 ring-1 ring-black/[0.05] sm:inline-grid sm:w-auto"
            >
              {modeTabs.map((tab) => {
                const Icon = tab.icon;
                const active = driverMode === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setDriverMode(tab.value)}
                    className={cn(
                      "inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold transition-[background-color,color,box-shadow,transform] duration-150 active:scale-[0.98] motion-reduce:active:scale-100 sm:px-4 sm:text-[13px]",
                      active
                        ? "bg-white text-[#0b1526] shadow-[0_1px_3px_rgba(11,21,38,0.12)] ring-1 ring-black/[0.06]"
                        : "text-[#1f2b4d]/75 hover:text-[#0b1526]",
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-3.5 w-3.5 shrink-0",
                        active && tab.value === "self_drive"
                          ? "text-emerald-700"
                          : active
                            ? "text-[#3d8fce]"
                            : "text-[#1f2b4d]/55",
                      )}
                      aria-hidden="true"
                    />
                    <span className="truncate">{tab.label}</span>
                    <span
                      className={cn(
                        "hidden rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums sm:inline-block",
                        active && tab.value === "self_drive"
                          ? "bg-emerald-100 text-emerald-900"
                          : active
                            ? "bg-[#eef4fa] text-[#1f5c8f]"
                            : "bg-black/[0.05] text-[#1f2b4d]/65",
                      )}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Search input with inline clear */}
            <div className="relative w-full md:w-72 lg:w-80">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#475569]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search model, EV, 4WD..."
                aria-label="Search vehicles"
                className="h-[44px] w-full rounded-xl border border-black/[0.11] bg-white pl-10 pr-9 text-sm text-[#0b1526] placeholder:text-[#64748b] transition-colors focus:border-[#3d8fce] focus:outline-none focus:ring-2 focus:ring-[#3d8fce]/20"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-[#64748b] transition-colors hover:bg-[#f1f4f9] hover:text-[#0b1526]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>

          {/* Tier 2: Category pills + Gearbox / Seats / Sort */}
          <div className="flex flex-col gap-3 border-t border-black/[0.05] pt-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5 lg:pb-0">
              <button
                type="button"
                onClick={() => setCategory("")}
                className={cn(
                  "min-h-[38px] shrink-0 cursor-pointer rounded-full px-3.5 text-xs font-medium transition-colors duration-150 active:scale-[0.97]",
                  category === ""
                    ? "bg-[#0b1526] text-white"
                    : "bg-[#f4f6f9] text-[#1f2b4d]/85 hover:bg-[#e6ecf4] hover:text-[#0b1526]",
                )}
              >
                All types
              </button>
              {availableCategories.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(active ? "" : cat)}
                    className={cn(
                      "min-h-[38px] shrink-0 cursor-pointer rounded-full px-3.5 text-xs font-medium transition-colors duration-150 active:scale-[0.97]",
                      active
                        ? "bg-[#0b1526] text-white"
                        : "bg-[#f4f6f9] text-[#1f2b4d]/85 hover:bg-[#e6ecf4] hover:text-[#0b1526]",
                    )}
                  >
                    {VEHICLE_CATEGORY_LABELS[cat]}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
              <div className="relative">
                <SlidersHorizontal
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#475569]"
                  aria-hidden="true"
                />
                <select
                  value={transmission}
                  onChange={(e) => setTransmission(e.target.value as "any" | "automatic" | "manual")}
                  aria-label="Transmission"
                  className={cn(
                    "h-[40px] w-full cursor-pointer appearance-none rounded-xl border bg-white pl-8 pr-8 text-xs font-medium transition-colors focus:border-[#3d8fce] focus:outline-none focus:ring-2 focus:ring-[#3d8fce]/20 sm:w-auto",
                    transmission !== "any"
                      ? "border-[#3d8fce]/50 bg-[#eef6fc]/60 text-[#0b1526]"
                      : "border-black/[0.1] text-[#1f2b4d] hover:border-black/25",
                  )}
                >
                  <option value="any">Gearbox: Any</option>
                  <option value="automatic">Gearbox: Automatic</option>
                  <option value="manual">Gearbox: Manual</option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748b]"
                  aria-hidden="true"
                />
              </div>

              <div className="relative">
                <Users
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#475569]"
                  aria-hidden="true"
                />
                <select
                  value={minSeats}
                  onChange={(e) => setMinSeats(Number(e.target.value))}
                  aria-label="Minimum seats"
                  className={cn(
                    "h-[40px] w-full cursor-pointer appearance-none rounded-xl border bg-white pl-8 pr-8 text-xs font-medium transition-colors focus:border-[#3d8fce] focus:outline-none focus:ring-2 focus:ring-[#3d8fce]/20 sm:w-auto",
                    minSeats > 0
                      ? "border-[#3d8fce]/50 bg-[#eef6fc]/60 text-[#0b1526]"
                      : "border-black/[0.1] text-[#1f2b4d] hover:border-black/25",
                  )}
                >
                  <option value={0}>Seats: Any</option>
                  <option value={4}>Seats: 4+</option>
                  <option value={6}>Seats: 6+</option>
                  <option value={10}>Seats: 10+</option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748b]"
                  aria-hidden="true"
                />
              </div>

              <div className="relative col-span-2 sm:col-span-1">
                <ArrowUpDown
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#475569]"
                  aria-hidden="true"
                />
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as SortKey)}
                  aria-label="Sort vehicles"
                  className={cn(
                    "h-[40px] w-full cursor-pointer appearance-none rounded-xl border bg-white pl-8 pr-8 text-xs font-medium transition-colors focus:border-[#3d8fce] focus:outline-none focus:ring-2 focus:ring-[#3d8fce]/20 sm:w-auto",
                    sort !== "featured"
                      ? "border-[#3d8fce]/50 bg-[#eef6fc]/60 text-[#0b1526]"
                      : "border-black/[0.1] text-[#1f2b4d] hover:border-black/25",
                  )}
                >
                  <option value="featured">Sort: Featured</option>
                  <option value="price_asc">Price: Low → High</option>
                  <option value="price_desc">Price: High → Low</option>
                  <option value="seats_desc">Most seats</option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748b]"
                  aria-hidden="true"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Open-ground vehicle showcase */}
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        {/* Results summary + removable active filter chips */}
        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569]">
            <p className="tabular-nums">
              Showing{" "}
              <strong className="font-semibold text-[#0b1526]">{filtered.length}</strong> of{" "}
              <span className="font-medium text-[#0b1526]">{vehicles.length}</span>{" "}
              {vehicles.length === 1 ? "vehicle" : "vehicles"}
            </p>

            {activeFilterChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={chip.onClear}
                className="inline-flex min-h-[28px] cursor-pointer items-center gap-1 rounded-full border border-[#3d8fce]/25 bg-[#eef6fc] px-2.5 py-0.5 text-[11px] font-medium text-[#1f5c8f] transition-colors hover:bg-[#dfeffb]"
              >
                {chip.label}
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            ))}

            {hasActiveFilters ? (
              <button
                type="button"
                onClick={resetAll}
                className="inline-flex min-h-[28px] cursor-pointer items-center px-1.5 text-[11px] font-semibold text-[#3d8fce] transition-colors hover:text-[#0b1526]"
              >
                Reset all
              </button>
            ) : null}
          </div>

          <Link
            href="/book?service=custom"
            className="shrink-0 text-xs font-medium text-[#3d8fce] transition-colors hover:text-[#0b1526]"
          >
            Need a multi-vehicle convoy? Request custom →
          </Link>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-[28px] border border-black/[0.06] bg-[#f6f8fb] px-6 py-16 text-center">
            <p className="font-display text-2xl text-[#0b1526]">No vehicles match those filters</p>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#475569]">
              {driverMode === "self_drive" && modeCounts.self_drive === 0
                ? "Self-drive is not enabled on any vehicles yet. Switch to All vehicles to browse our fleet."
                : driverMode === "with_driver" && modeCounts.with_driver === 0
                  ? "No chauffeur-driven vehicles are listed right now. Switch to All vehicles to browse our fleet."
                  : "Try clearing one of your active filters or view the entire Nepal fleet."}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={resetAll}
                className="min-h-[44px] cursor-pointer rounded-full bg-[#0b1526] px-6 text-sm font-medium text-white transition-colors hover:bg-[#1a2942] active:scale-[0.98]"
              >
                Show all vehicles
              </button>
              {driverMode !== "all" && category ? (
                <button
                  type="button"
                  onClick={() => setCategory("")}
                  className="min-h-[44px] cursor-pointer rounded-full border border-black/15 bg-white px-6 text-sm font-medium text-[#0b1526] transition-colors hover:bg-[#f4f6f9]"
                >
                  Clear type filter
                </button>
              ) : null}
              <Link
                href="/book?service=custom"
                className="inline-flex min-h-[44px] items-center rounded-full border border-black/15 bg-white px-6 text-sm font-medium text-[#0b1526] transition-colors hover:bg-[#f4f6f9]"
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
                  <div className="absolute left-3.5 top-3.5 flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full border border-white/30 bg-white/88 px-3 py-1 text-[11px] font-semibold tracking-wide text-[#0b1526] backdrop-blur-md">
                      {VEHICLE_CATEGORY_LABELS[vehicle.category]}
                    </span>
                    {vehicle.driverMode === "with_driver" ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-sky-200/80 bg-sky-50/95 px-3 py-1 text-[11px] font-semibold tracking-wide text-sky-900 backdrop-blur-md">
                        <UserCheck className="h-3 w-3 text-sky-700" aria-hidden="true" />
                        {VEHICLE_DRIVER_MODE_LABELS.with_driver}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200/80 bg-emerald-50/95 px-3 py-1 text-[11px] font-semibold tracking-wide text-emerald-900 backdrop-blur-md">
                        <KeyRound className="h-3 w-3 text-emerald-700" aria-hidden="true" />
                        {VEHICLE_DRIVER_MODE_LABELS[vehicle.driverMode]}
                      </span>
                    )}
                  </div>
                </Link>

                <div className="mt-5 flex flex-1 flex-col">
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
                      <p className="text-[11px] text-[#475569]">Starting from</p>
                      <p className="text-base font-semibold tabular-nums text-[#0b1526]">
                        {formatAud(vehicle.dailyPriceCents)}
                      </p>
                      <p className="text-[11px] text-[#475569]">/ 24h day</p>
                    </div>
                  </div>

                  <p className="mt-2 text-xs font-medium tracking-wide text-[#475569] tabular-nums">
                    {formatSeatRange(vehicle.seatsMin, vehicle.seatsMax)} · {vehicle.bags} bags ·{" "}
                    <span className="capitalize">{vehicle.transmission}</span> ·{" "}
                    <span className="capitalize">{vehicle.fuelType}</span>
                  </p>

                  {vehicle.description ? (
                    <p className="mb-5 mt-2.5 line-clamp-2 text-sm leading-relaxed text-[#475569]">
                      {vehicle.description}
                    </p>
                  ) : (
                    <div className="mb-5" />
                  )}

                  <div className="mt-auto flex items-center justify-between border-t border-black/[0.07] pt-4">
                    <Link
                      href={`/vehicles/${vehicle.slug}`}
                      className="inline-flex min-h-[40px] items-center gap-1 text-xs font-medium text-[#475569] transition-colors hover:text-[#0b1526]"
                    >
                      View specs
                      <ArrowRight className="hover-arrow-shift h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                    <Link
                      href={
                        vehicle.driverMode === "self_drive" ||
                        (vehicle.driverMode === "both" && driverMode === "self_drive")
                          ? `/book?service=rental&vehicle=${vehicle.slug}&driverOption=self_drive`
                          : `/book?service=rental&vehicle=${vehicle.slug}`
                      }
                      className="inline-flex min-h-[40px] items-center gap-1 rounded-full bg-[#0b1526] px-4 text-xs font-semibold text-white transition-colors duration-150 hover:bg-[#3d8fce] active:scale-[0.97]"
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
