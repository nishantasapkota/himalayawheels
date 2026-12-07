"use client";

import { ArrowRight, Car, Plane } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type ZoneOption = {
  slug: string;
  name: string;
  airportCode: string | null;
};

const fieldCellClass =
  "rounded-xl px-3.5 py-2.5 transition-[background-color,box-shadow] duration-150 ease-[var(--ease-out)] hover:bg-secondary/60 focus-within:bg-secondary/75 focus-within:ring-1 focus-within:ring-foreground/15";

const fieldLabelClass =
  "block text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground";

const fieldControlClass =
  "mt-0.5 w-full bg-transparent text-sm font-medium text-foreground placeholder:text-muted-foreground/70 focus:outline-none";

export function HomeSearchWidget({
  airports,
  areas,
}: {
  airports: ZoneOption[];
  areas: ZoneOption[];
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"rental" | "airport">("rental");

  // Rental state
  const [pickup, setPickup] = useState("Kathmandu");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [passengers, setPassengers] = useState("2");
  const [transmission, setTransmission] = useState("any");

  // Airport transfer state
  const [direction, setDirection] = useState("arrival");
  const [airportSlug, setAirportSlug] = useState(airports[0]?.slug ?? "ktm-airport");
  const [areaSlug, setAreaSlug] = useState(areas[0]?.slug ?? "thamel-kathmandu");
  const [transferDate, setTransferDate] = useState("");
  const [transferPassengers, setTransferPassengers] = useState("2");

  function handleRentalSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (passengers) params.set("passengers", passengers);
    if (transmission && transmission !== "any") params.set("transmission", transmission);
    if (pickup) params.set("pickup", pickup);
    if (startDate) params.set("start", startDate);
    if (endDate) params.set("end", endDate);
    router.push(`/vehicles?${params.toString()}`);
  }

  function handleTransferSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const params = new URLSearchParams({
      service: "airport_transfer",
      direction,
      airport: airportSlug,
      destination: areaSlug,
      passengers: transferPassengers,
    });
    if (transferDate) params.set("date", transferDate);
    router.push(`/book?${params.toString()}`);
  }

  return (
    <div className="rounded-2xl bg-white/95 p-3 ring-1 ring-black/[0.08] shadow-[0_24px_60px_rgb(0,0,0,0.28)] backdrop-blur-md sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 px-2 pb-3">
        <div
          role="tablist"
          aria-label="Service type"
          className="inline-flex rounded-full bg-secondary p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "rental"}
            onClick={() => setMode("rental")}
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition-[background-color,color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer",
              mode === "rental"
                ? "bg-foreground text-background shadow-xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Car className="h-3.5 w-3.5" aria-hidden="true" />
            Vehicle With Driver
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "airport"}
            onClick={() => setMode("airport")}
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition-[background-color,color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer",
              mode === "airport"
                ? "bg-foreground text-background shadow-xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Plane className="h-3.5 w-3.5" aria-hidden="true" />
            Airport Transfer
          </button>
        </div>

        <p className="hidden text-xs text-muted-foreground sm:block">
          Driver included · Fixed-price transfers · Enquiry for rentals
        </p>
      </div>

      {mode === "rental" ? (
        <form
          onSubmit={handleRentalSearch}
          className="grid gap-1.5 border-t border-border/70 pt-2 sm:grid-cols-2 lg:grid-cols-12 lg:items-center"
        >
          <div className={cn(fieldCellClass, "lg:col-span-3")}>
            <label htmlFor="hero-pickup" className={fieldLabelClass}>
              Pick-up City
            </label>
            <input
              id="hero-pickup"
              value={pickup}
              onChange={(e) => setPickup(e.target.value)}
              placeholder="Kathmandu, Pokhara..."
              className={fieldControlClass}
            />
          </div>

          <div className={cn(fieldCellClass, "lg:col-span-2")}>
            <label htmlFor="hero-start" className={fieldLabelClass}>
              Pick-up (NPT)
            </label>
            <input
              id="hero-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className={fieldControlClass}
            />
          </div>

          <div className={cn(fieldCellClass, "lg:col-span-2")}>
            <label htmlFor="hero-end" className={fieldLabelClass}>
              Return (NPT)
            </label>
            <input
              id="hero-end"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className={fieldControlClass}
            />
          </div>

          <div className={cn(fieldCellClass, "lg:col-span-2")}>
            <label htmlFor="hero-guests" className={fieldLabelClass}>
              Passengers
            </label>
            <select
              id="hero-guests"
              value={passengers}
              onChange={(e) => setPassengers(e.target.value)}
              className={fieldControlClass}
            >
              <option value="1">1 guest</option>
              <option value="2">2 guests</option>
              <option value="4">Up to 4</option>
              <option value="6">Up to 6</option>
              <option value="10">10+ group</option>
            </select>
          </div>

          <div className={cn(fieldCellClass, "lg:col-span-1")}>
            <label htmlFor="hero-gearbox" className={fieldLabelClass}>
              Gearbox
            </label>
            <select
              id="hero-gearbox"
              value={transmission}
              onChange={(e) => setTransmission(e.target.value)}
              className={fieldControlClass}
            >
              <option value="any">Any</option>
              <option value="automatic">Auto</option>
              <option value="manual">Manual</option>
            </select>
          </div>

          <div className="p-1 lg:col-span-2">
            <Button type="submit" className="h-12 w-full rounded-xl text-sm font-semibold">
              Browse &amp; Enquire
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </form>
      ) : (
        <form
          onSubmit={handleTransferSearch}
          className="grid gap-1.5 border-t border-border/70 pt-2 sm:grid-cols-2 lg:grid-cols-12 lg:items-center"
        >
          <div className={cn(fieldCellClass, "lg:col-span-2")}>
            <label htmlFor="hero-tr-dir" className={fieldLabelClass}>
              Direction
            </label>
            <select
              id="hero-tr-dir"
              value={direction}
              onChange={(e) => setDirection(e.target.value)}
              className={fieldControlClass}
            >
              <option value="arrival">Airport pickup</option>
              <option value="departure">Airport drop-off</option>
              <option value="round_trip">Round trip</option>
            </select>
          </div>

          <div className={cn(fieldCellClass, "lg:col-span-3")}>
            <label htmlFor="hero-tr-airport" className={fieldLabelClass}>
              Airport
            </label>
            <select
              id="hero-tr-airport"
              value={airportSlug}
              onChange={(e) => setAirportSlug(e.target.value)}
              className={fieldControlClass}
            >
              {airports.map((a) => (
                <option key={a.slug} value={a.slug}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          <div className={cn(fieldCellClass, "lg:col-span-3")}>
            <label htmlFor="hero-tr-area" className={fieldLabelClass}>
              Destination
            </label>
            <select
              id="hero-tr-area"
              value={areaSlug}
              onChange={(e) => setAreaSlug(e.target.value)}
              className={fieldControlClass}
            >
              {areas.map((a) => (
                <option key={a.slug} value={a.slug}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          <div className={cn(fieldCellClass, "lg:col-span-2")}>
            <label htmlFor="hero-tr-date" className={fieldLabelClass}>
              Date &amp; Guests
            </label>
            <div className="mt-0.5 flex items-center gap-2">
              <input
                id="hero-tr-date"
                type="date"
                value={transferDate}
                onChange={(e) => setTransferDate(e.target.value)}
                className="w-full min-w-0 bg-transparent text-xs font-medium text-foreground focus:outline-none"
              />
              <select
                aria-label="Transfer passengers"
                value={transferPassengers}
                onChange={(e) => setTransferPassengers(e.target.value)}
                className="shrink-0 bg-transparent text-xs font-medium text-foreground focus:outline-none"
              >
                <option value="1">1</option>
                <option value="2">2</option>
                <option value="4">4</option>
                <option value="6">6</option>
                <option value="10">10+</option>
              </select>
            </div>
          </div>

          <div className="p-1 lg:col-span-2">
            <Button type="submit" className="h-12 w-full rounded-xl text-sm font-semibold">
              Book Transfer
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
