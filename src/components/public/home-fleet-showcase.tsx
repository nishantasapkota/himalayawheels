"use client";

import { useState } from "react";
import { VehicleCard } from "@/components/public/vehicle-card";
import type { VehicleRecord } from "@/server/services/catalog.service";
import { cn } from "@/lib/utils";

type FilterKey = "all" | "sedan_suv" | "jeep_4wd" | "group" | "premium_ev";

const FILTER_TABS: Array<{ key: FilterKey; label: string }> = [
  { key: "all", label: "All Vehicles" },
  { key: "sedan_suv", label: "Sedan & SUV" },
  { key: "jeep_4wd", label: "4WD Mountain" },
  { key: "group", label: "Vans & Buses" },
  { key: "premium_ev", label: "Luxury & EV" },
];

function matchesFilter(vehicle: VehicleRecord, filter: FilterKey): boolean {
  if (filter === "all") return true;
  if (filter === "sedan_suv") return vehicle.category === "sedan_suv";
  if (filter === "jeep_4wd") return vehicle.category === "jeep_4wd";
  if (filter === "group") return vehicle.category === "van" || vehicle.category === "bus";
  return vehicle.category === "luxury" || vehicle.category === "ev";
}

export function HomeFleetShowcase({ vehicles }: { vehicles: VehicleRecord[] }) {
  const [active, setActive] = useState<FilterKey>("all");
  const visible = vehicles.filter((v) => matchesFilter(v, active)).slice(0, 6);

  return (
    <div>
      <div
        role="tablist"
        aria-label="Filter fleet by category"
        className="mt-6 flex flex-wrap gap-2"
      >
        {FILTER_TABS.map((tab) => {
          const isSelected = active === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setActive(tab.key)}
              className={cn(
                "rounded-full px-4 py-2 text-xs font-semibold transition-[background-color,color,border-color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer",
                isSelected
                  ? "bg-foreground text-background"
                  : "border border-border bg-card text-muted-foreground hover:border-foreground/30 hover:text-foreground",
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="mt-8 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((vehicle) => (
          <VehicleCard key={vehicle.id} vehicle={vehicle} />
        ))}
      </div>
    </div>
  );
}
