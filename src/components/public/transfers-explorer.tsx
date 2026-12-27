"use client";

import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Plane,
  Search,
  Sparkles,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { CUSTOM_ADDRESS_OPTION } from "@/lib/constants";
import { formatAud } from "@/lib/formatters";
import { cn } from "@/lib/utils";

export type CorridorOption = {
  id: string;
  vehicleCategory: string;
  vehicleLabel: string;
  priceCents: number;
};

export type GroupedCorridor = {
  key: string;
  airportCode: string;
  airportName: string;
  airportSlug: string;
  destinationName: string;
  destinationSlug: string;
  durationLabel: string;
  minPriceCents: number;
  img: string;
  alt: string;
  note: string;
  options: CorridorOption[];
};

type Direction = "arrival" | "departure" | "round_trip";

function computeTotalCents(
  oneWayCents: number,
  direction: Direction,
  roundTripDiscountPercent: number,
): { totalCents: number; fullTwoWayCents: number; savedCents: number } {
  if (direction !== "round_trip") {
    return { totalCents: oneWayCents, fullTwoWayCents: oneWayCents, savedCents: 0 };
  }
  const fullTwoWayCents = oneWayCents * 2;
  const savedCents = Math.round((fullTwoWayCents * roundTripDiscountPercent) / 100);
  return { totalCents: fullTwoWayCents - savedCents, fullTwoWayCents, savedCents };
}

function buildBookHref(
  corridor: GroupedCorridor,
  option: CorridorOption,
  direction: Direction,
): string {
  const params = new URLSearchParams({
    service: "airport_transfer",
    direction,
    airport: corridor.airportSlug,
    destination: corridor.destinationSlug,
    category: option.vehicleCategory,
  });
  return `/book?${params.toString()}`;
}

const CORRIDORS_PER_PAGE = 6;

/** Opens the booking wizard on Airport Transfer with "Other — Enter custom area" selected. */
function buildCustomTransferHref(airportSlug: string | undefined): string {
  const params = new URLSearchParams({
    service: "airport_transfer",
    destination: CUSTOM_ADDRESS_OPTION,
  });
  if (airportSlug) params.set("airport", airportSlug);
  return `/book?${params.toString()}`;
}

/** Compact page list: 1 … 4 5 6 … 12 */
function getPageItems(page: number, pageCount: number): (number | "gap")[] {
  if (pageCount <= 7) return Array.from({ length: pageCount }, (_, i) => i + 1);
  const items: (number | "gap")[] = [1];
  const start = Math.max(2, page - 1);
  const end = Math.min(pageCount - 1, page + 1);
  if (start > 2) items.push("gap");
  for (let i = start; i <= end; i++) items.push(i);
  if (end < pageCount - 1) items.push("gap");
  items.push(pageCount);
  return items;
}

function CustomTransferCard({ href }: { href: string }) {
  return (
    <Link
      href={href}
      className="group flex w-full items-center justify-between gap-4 rounded-2xl border border-dashed border-[#3d8fce]/45 bg-[#f7fafd] p-4 text-left transition-all duration-150 hover:border-[#3d8fce] hover:bg-[#f0f6fc] active:scale-[0.99]"
    >
      <div className="flex min-w-0 items-center gap-3.5">
        <span className="flex h-11 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-[#3d8fce] ring-1 ring-[#3d8fce]/20">
          <MapPin className="h-4 w-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#0b1526]">Custom route</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Destination not listed? Tell us where you&apos;re going and we&apos;ll quote it.
          </p>
        </div>
      </div>
      <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-[#3d8fce]">
        Request quote
        <ArrowRight className="hover-arrow-shift h-3.5 w-3.5" aria-hidden="true" />
      </span>
    </Link>
  );
}

export function TransferHeroCalculator({
  corridors,
  roundTripDiscountPercent,
}: {
  corridors: GroupedCorridor[];
  roundTripDiscountPercent: number;
}) {
  const airports = useMemo(() => {
    const map = new Map<string, { code: string; name: string; slug: string }>();
    for (const c of corridors) {
      if (!map.has(c.airportCode)) {
        map.set(c.airportCode, { code: c.airportCode, name: c.airportName, slug: c.airportSlug });
      }
    }
    return Array.from(map.values());
  }, [corridors]);

  const [direction, setDirection] = useState<Direction>("arrival");
  const [airportCode, setAirportCode] = useState<string>(airports[0]?.code ?? "KTM");

  const airportCorridors = useMemo(
    () => corridors.filter((c) => c.airportCode === airportCode),
    [corridors, airportCode],
  );

  const [corridorKey, setCorridorKey] = useState<string>(airportCorridors[0]?.key ?? "");
  const activeCorridor =
    airportCorridors.find((c) => c.key === corridorKey) ?? airportCorridors[0] ?? corridors[0];

  const [selectedCategory, setSelectedCategory] = useState<string>(
    activeCorridor?.options[0]?.vehicleCategory ?? "",
  );
  const activeOption =
    activeCorridor?.options.find((o) => o.vehicleCategory === selectedCategory) ??
    activeCorridor?.options[0];

  if (!activeCorridor || !activeOption) return null;

  const { totalCents, fullTwoWayCents, savedCents } = computeTotalCents(
    activeOption.priceCents,
    direction,
    roundTripDiscountPercent,
  );

  return (
    <div className="rounded-[26px] border border-white/15 bg-[#0e1b30]/82 p-6 text-white shadow-[0_24px_60px_rgb(0,0,0,0.35)] backdrop-blur-2xl sm:p-7">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#7cc0f5]">
          Instant Fare Calculator
        </p>
        <span className="text-xs text-white/60 tabular-nums">{activeCorridor.durationLabel}</span>
      </div>

      {/* Direction segmented control */}
      <div
        role="tablist"
        aria-label="Transfer direction"
        className="mt-4 grid grid-cols-3 gap-1 rounded-2xl bg-white/[0.07] p-1"
      >
        {(
          [
            { key: "arrival", label: "Arrival" },
            { key: "departure", label: "Departure" },
            { key: "round_trip", label: `Round-trip -${roundTripDiscountPercent}%` },
          ] as const
        ).map(({ key, label }) => {
          const active = direction === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setDirection(key)}
              className={cn(
                "min-h-[38px] rounded-xl px-2 text-xs font-medium transition-all duration-150 active:scale-[0.97]",
                active
                  ? "bg-white text-[#0b1526] shadow-sm"
                  : "text-white/75 hover:text-white",
              )}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Airport + Destination selectors */}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="calc-airport" className="text-[11px] font-medium text-white/65">
            {direction === "departure" ? "To airport" : "From airport"}
          </label>
          <div className="relative">
            <select
              id="calc-airport"
              value={airportCode}
              onChange={(e) => {
                const nextCode = e.target.value;
                setAirportCode(nextCode);
                const firstForAirport = corridors.find((c) => c.airportCode === nextCode);
                if (firstForAirport) {
                  setCorridorKey(firstForAirport.key);
                  setSelectedCategory(firstForAirport.options[0]?.vehicleCategory ?? "");
                }
              }}
              className="h-11 w-full appearance-none bg-none rounded-xl border border-white/15 bg-white/[0.08] pl-3.5 pr-9 text-sm font-medium text-white focus:border-[#7cc0f5] focus:outline-none"
            >
              {airports.map((a) => (
                <option key={a.code} value={a.code} className="bg-[#0b1526] text-white">
                  {a.code} · {a.name}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/60"
              aria-hidden="true"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="calc-dest" className="text-[11px] font-medium text-white/65">
            {direction === "departure" ? "Pick-up area" : "Drop-off area"}
          </label>
          <div className="relative">
            <select
              id="calc-dest"
              value={activeCorridor.key}
              onChange={(e) => {
                const nextKey = e.target.value;
                setCorridorKey(nextKey);
                const next = airportCorridors.find((c) => c.key === nextKey);
                if (next) {
                  setSelectedCategory(next.options[0]?.vehicleCategory ?? "");
                }
              }}
              className="h-11 w-full appearance-none bg-none rounded-xl border border-white/15 bg-white/[0.08] pl-3.5 pr-9 text-sm font-medium text-white focus:border-[#7cc0f5] focus:outline-none"
            >
              {airportCorridors.map((c) => (
                <option key={c.key} value={c.key} className="bg-[#0b1526] text-white">
                  {c.destinationName}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/60"
              aria-hidden="true"
            />
          </div>
        </div>
      </div>

      {/* Vehicle class selector chips */}
      <div className="mt-4 space-y-1.5">
        <p className="text-[11px] font-medium text-white/65">Choose vehicle class</p>
        <div className="grid grid-cols-2 gap-2">
          {activeCorridor.options.map((opt) => {
            const selected = opt.vehicleCategory === activeOption.vehicleCategory;
            const optPricing = computeTotalCents(opt.priceCents, direction, roundTripDiscountPercent);
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSelectedCategory(opt.vehicleCategory)}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left transition-all duration-150 active:scale-[0.98]",
                  selected
                    ? "border-[#7cc0f5] bg-[#3d8fce]/25 text-white"
                    : "border-white/12 bg-white/[0.04] text-white/75 hover:border-white/25 hover:text-white",
                )}
              >
                <span className="truncate text-xs font-medium">{opt.vehicleLabel}</span>
                <span className="shrink-0 text-xs font-semibold tabular-nums">
                  {formatAud(optPricing.totalCents)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live price + primary CTA */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-white/12 pt-5">
        <div>
          <p className="text-[11px] uppercase tracking-[0.14em] text-white/55">
            {direction === "round_trip" ? "Round trip, starting from" : "One way, starting from"}
          </p>
          <div className="mt-0.5 flex items-baseline gap-2">
            <span className="font-display text-3xl font-normal tabular-nums text-white">
              {formatAud(totalCents)}
            </span>
            {savedCents > 0 ? (
              <span className="text-xs text-white/45 line-through tabular-nums">
                {formatAud(fullTwoWayCents)}
              </span>
            ) : null}
          </div>
          {savedCents > 0 ? (
            <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-300 tabular-nums">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Save {formatAud(savedCents)} with round-trip
            </p>
          ) : (
            <p className="mt-0.5 text-[11px] text-white/60">
              Per private vehicle · Tolls &amp; 60 min wait included
            </p>
          )}
        </div>

        <Link
          href={buildBookHref(activeCorridor, activeOption, direction)}
          className="group inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-[#0b1526] transition-all duration-150 hover:bg-[#eef4fa] active:scale-[0.97] sm:flex-none"
        >
          Book transfer
          <ArrowRight className="hover-arrow-shift h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}

export function TransfersExplorer({
  corridors,
  roundTripDiscountPercent,
}: {
  corridors: GroupedCorridor[];
  roundTripDiscountPercent: number;
}) {
  const [airportFilter, setAirportFilter] = useState<string>("ALL");
  const [query, setQuery] = useState<string>("");
  const [selectedKey, setSelectedKey] = useState<string>(corridors[0]?.key ?? "");
  const [selectedCategory, setSelectedCategory] = useState<string>(
    corridors[0]?.options[0]?.vehicleCategory ?? "",
  );
  const [direction, setDirection] = useState<Direction>("arrival");
  const [requestedPage, setRequestedPage] = useState(1);

  const airports = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of corridors) {
      if (!map.has(c.airportCode)) map.set(c.airportCode, c.airportName);
    }
    return Array.from(map.entries());
  }, [corridors]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return corridors.filter((c) => {
      if (airportFilter !== "ALL" && c.airportCode !== airportFilter) return false;
      if (q) {
        const hay = `${c.airportCode} ${c.airportName} ${c.destinationName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [corridors, airportFilter, query]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / CORRIDORS_PER_PAGE));
  const page = Math.min(requestedPage, pageCount);
  const pageStart = (page - 1) * CORRIDORS_PER_PAGE;
  const pageCorridors = filtered.slice(pageStart, pageStart + CORRIDORS_PER_PAGE);

  const changeAirportFilter = (next: string) => {
    setAirportFilter(next);
    setRequestedPage(1);
  };
  const changeQuery = (next: string) => {
    setQuery(next);
    setRequestedPage(1);
  };

  const customHref = buildCustomTransferHref(
    airportFilter === "ALL"
      ? undefined
      : corridors.find((c) => c.airportCode === airportFilter)?.airportSlug,
  );

  const active = filtered.find((c) => c.key === selectedKey) ?? filtered[0] ?? corridors[0] ?? null;
  const activeOption =
    active?.options.find((o) => o.vehicleCategory === selectedCategory) ?? active?.options[0] ?? null;

  const pricing = activeOption
    ? computeTotalCents(activeOption.priceCents, direction, roundTripDiscountPercent)
    : null;

  return (
    <section aria-labelledby="routes-heading" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
      <div className="flex flex-col justify-between gap-6 border-b border-black/[0.07] pb-8 lg:flex-row lg:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#3d8fce]">
            Fixed-Rate Corridors
          </p>
          <h2
            id="routes-heading"
            className="mt-1.5 font-display text-3xl font-normal tracking-[-0.02em] text-[#0b1526] sm:text-4xl"
          >
            Compare every airport route
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Pick a destination on the left, then switch vehicle class or round-trip on the right.
          </p>
        </div>

        {/* Clean airport pills + destination search */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            <button
              type="button"
              onClick={() => changeAirportFilter("ALL")}
              className={cn(
                "min-h-[38px] shrink-0 rounded-full px-4 text-xs font-medium transition-all duration-150 active:scale-[0.96]",
                airportFilter === "ALL"
                  ? "bg-[#0b1526] text-white"
                  : "bg-[#f4f6f9] text-[#1f2b4d]/80 hover:bg-[#e8eef5]",
              )}
            >
              All ({corridors.length})
            </button>
            {airports.map(([code]) => {
              const isOn = airportFilter === code;
              const label =
                code === "KTM"
                  ? "KTM · Kathmandu"
                  : code === "PKR"
                    ? "PKR · Pokhara"
                    : code === "BWA"
                      ? "BWA · Bhairahawa"
                      : code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => changeAirportFilter(isOn ? "ALL" : code)}
                  className={cn(
                    "min-h-[38px] shrink-0 rounded-full px-4 text-xs font-medium transition-all duration-150 active:scale-[0.96]",
                    isOn
                      ? "bg-[#0b1526] text-white"
                      : "bg-[#f4f6f9] text-[#1f2b4d]/80 hover:bg-[#e8eef5]",
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-48">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => changeQuery(e.target.value)}
              placeholder="Filter destination..."
              aria-label="Filter transfer destinations"
              className="h-[38px] w-full rounded-full border border-black/[0.09] bg-white pl-8 pr-3 text-xs text-[#0b1526] placeholder:text-muted-foreground focus:border-[#3d8fce] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {filtered.length === 0 || !active || !activeOption || !pricing ? (
        <div className="mt-10 rounded-[26px] bg-[#f6f8fb] p-12 text-center">
          <p className="font-display text-2xl text-[#0b1526]">No corridors match that search</p>
          <button
            type="button"
            onClick={() => {
              changeAirportFilter("ALL");
              changeQuery("");
            }}
            className="mt-5 min-h-[44px] rounded-full bg-[#0b1526] px-6 text-sm font-medium text-white transition-all hover:bg-[#3d8fce] active:scale-[0.97]"
          >
            Show all corridors
          </button>
          <div className="mx-auto mt-6 max-w-md">
            <CustomTransferCard href={customHref} />
          </div>
        </div>
      ) : (
        <div className="mt-10 grid gap-10 lg:grid-cols-12 lg:items-start">
          {/* Left: deduplicated corridor list */}
          <div className="space-y-2.5 lg:col-span-6">
            {pageCorridors.map((corridor) => {
              const isSelected = corridor.key === active.key;
              return (
                <button
                  key={corridor.key}
                  type="button"
                  onClick={() => {
                    setSelectedKey(corridor.key);
                    if (!corridor.options.some((o) => o.vehicleCategory === selectedCategory)) {
                      setSelectedCategory(corridor.options[0]?.vehicleCategory ?? "");
                    }
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-4 rounded-2xl border p-4 text-left transition-all duration-150 active:scale-[0.99]",
                    isSelected
                      ? "border-[#3d8fce]/55 bg-[#f4f9fe] shadow-[0_8px_24px_rgb(11,21,38,0.05)]"
                      : "border-black/[0.07] bg-white hover:border-black/15 hover:bg-[#fafbfd]",
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span
                      className={cn(
                        "flex h-11 w-12 shrink-0 items-center justify-center rounded-xl font-mono text-xs font-semibold tracking-wider transition-colors",
                        isSelected ? "bg-[#0b1526] text-white" : "bg-[#f2f5f9] text-[#1f2b4d]",
                      )}
                    >
                      {corridor.airportCode}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#0b1526]">
                        {corridor.destinationName}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {corridor.durationLabel}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {corridor.options.map((o) => o.vehicleLabel).join(" · ")}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                      Starting from
                    </p>
                    <p className="font-display text-xl font-normal tabular-nums text-[#0b1526]">
                      {formatAud(corridor.minPriceCents)}
                    </p>
                  </div>
                </button>
              );
            })}

            {pageCount > 1 ? (
              <nav
                aria-label="Transfer routes pages"
                className="flex flex-wrap items-center justify-between gap-3 pt-2"
              >
                <p className="text-xs text-muted-foreground tabular-nums" aria-live="polite">
                  Showing {pageStart + 1}–{pageStart + pageCorridors.length} of {filtered.length}
                </p>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setRequestedPage(page - 1)}
                    disabled={page <= 1}
                    aria-label="Previous page"
                    className="flex h-9 w-9 items-center justify-center rounded-full text-[#0b1526] transition-colors hover:bg-[#f2f5f9] disabled:pointer-events-none disabled:opacity-35"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  {getPageItems(page, pageCount).map((item, idx) =>
                    item === "gap" ? (
                      <span
                        key={`gap-${idx}`}
                        aria-hidden="true"
                        className="w-6 text-center text-xs text-muted-foreground"
                      >
                        …
                      </span>
                    ) : (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setRequestedPage(item)}
                        aria-label={`Page ${item}`}
                        aria-current={item === page ? "page" : undefined}
                        className={cn(
                          "h-9 min-w-9 rounded-full px-2 text-xs font-medium tabular-nums transition-colors",
                          item === page
                            ? "bg-[#0b1526] text-white"
                            : "text-[#1f2b4d]/80 hover:bg-[#f2f5f9]",
                        )}
                      >
                        {item}
                      </button>
                    ),
                  )}
                  <button
                    type="button"
                    onClick={() => setRequestedPage(page + 1)}
                    disabled={page >= pageCount}
                    aria-label="Next page"
                    className="flex h-9 w-9 items-center justify-center rounded-full text-[#0b1526] transition-colors hover:bg-[#f2f5f9] disabled:pointer-events-none disabled:opacity-35"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </nav>
            ) : null}

            <div className="pt-2">
              <CustomTransferCard href={customHref} />
            </div>
          </div>

          {/* Right: sticky interactive photo stage + vehicle/direction configurator */}
          <div className="lg:sticky lg:top-[104px] lg:col-span-6">
            <div className="overflow-hidden rounded-[28px] border border-black/[0.08] bg-[#0b1526] text-white shadow-[0_20px_50px_rgb(11,21,38,0.12)]">
              <div className="relative aspect-[16/9] overflow-hidden">
                <Image
                  key={active.img}
                  src={active.img}
                  alt={active.alt}
                  fill
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#0b1526] via-[#0b1526]/25 to-transparent"
                />
                <div className="absolute inset-x-6 bottom-4 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-[#7cc0f5]">
                      <span className="font-mono">
                        {direction === "departure" ? active.destinationName : active.airportCode}
                      </span>
                      <Plane className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="font-mono">
                        {direction === "departure" ? active.airportCode : active.destinationName}
                      </span>
                    </div>
                    <h3 className="mt-1 font-display text-3xl font-normal text-white">
                      {active.destinationName}
                    </h3>
                  </div>
                  <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs text-white/90 tabular-nums backdrop-blur-md">
                    {active.durationLabel}
                  </span>
                </div>
              </div>

              <div className="space-y-5 p-6">
                {/* Direction pills */}
                <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-white/[0.07] p-1">
                  {(
                    [
                      { key: "arrival", label: "Arrival" },
                      { key: "departure", label: "Departure" },
                      { key: "round_trip", label: `Round-trip -${roundTripDiscountPercent}%` },
                    ] as const
                  ).map(({ key, label }) => {
                    const isOn = direction === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setDirection(key)}
                        className={cn(
                          "min-h-[36px] rounded-xl px-2 text-xs font-medium transition-all active:scale-[0.97]",
                          isOn ? "bg-white text-[#0b1526]" : "text-white/75 hover:text-white",
                        )}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>

                {/* Vehicle class selector for this corridor */}
                <div className="space-y-2">
                  <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-white/55">
                    Select vehicle class
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {active.options.map((opt) => {
                      const isOn = opt.vehicleCategory === activeOption.vehicleCategory;
                      const optPrice = computeTotalCents(
                        opt.priceCents,
                        direction,
                        roundTripDiscountPercent,
                      );
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSelectedCategory(opt.vehicleCategory)}
                          className={cn(
                            "flex items-center justify-between gap-2 rounded-xl border px-3.5 py-3 text-left transition-all active:scale-[0.98]",
                            isOn
                              ? "border-[#7cc0f5] bg-[#3d8fce]/25 text-white"
                              : "border-white/12 bg-white/[0.04] text-white/75 hover:border-white/25 hover:text-white",
                          )}
                        >
                          <span className="flex items-center gap-2 text-xs font-medium">
                            {isOn ? (
                              <Check className="h-3.5 w-3.5 text-[#7cc0f5]" aria-hidden="true" />
                            ) : null}
                            {opt.vehicleLabel}
                          </span>
                          <span className="text-xs font-semibold tabular-nums">
                            {formatAud(optPrice.totalCents)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/12 pt-5">
                  <div>
                    <p className="text-xs text-white/60">{active.note}</p>
                    <p className="mt-2 text-xs text-white/60">Starting from</p>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="font-display text-3xl font-normal tabular-nums text-white">
                        {formatAud(pricing.totalCents)}
                      </span>
                      {pricing.savedCents > 0 ? (
                        <span className="text-xs text-emerald-300 tabular-nums">
                          Save {formatAud(pricing.savedCents)}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <Link
                    href={buildBookHref(active, activeOption, direction)}
                    className="group inline-flex min-h-[46px] items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-[#0b1526] transition-all hover:bg-[#eef4fa] active:scale-[0.97]"
                  >
                    Book this transfer
                    <ArrowRight className="hover-arrow-shift h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
