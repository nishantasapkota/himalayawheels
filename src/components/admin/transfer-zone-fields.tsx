"use client";

import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function TransferZoneFields() {
  const [kind, setKind] = useState<"area" | "airport">("area");
  const selectRef = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    const form = selectRef.current?.form;
    if (!form) return;
    const handleReset = () => setKind("area");
    form.addEventListener("reset", handleReset);
    return () => form.removeEventListener("reset", handleReset);
  }, []);

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Label htmlFor="tz-kind">Type</Label>
        <select
          ref={selectRef}
          id="tz-kind"
          name="kind"
          value={kind}
          onChange={(e) => setKind(e.target.value as "area" | "airport")}
          className="flex h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
        >
          <option value="area">Destination Area</option>
          <option value="airport">Airport</option>
        </select>
      </div>

      {kind === "airport" ? (
        <div className="space-y-1.5">
          <Label htmlFor="tz-code">IATA Code</Label>
          <Input
            id="tz-code"
            name="airportCode"
            required
            maxLength={3}
            placeholder="KTM, PKR, BWA"
            className="uppercase"
          />
        </div>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="tz-name">Display Name</Label>
        <Input
          id="tz-name"
          name="name"
          required
          placeholder={
            kind === "airport"
              ? "Tribhuvan International Airport (KTM)"
              : "Thamel / Central Kathmandu"
          }
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="tz-slug">Slug (unique)</Label>
        <Input
          id="tz-slug"
          name="slug"
          required
          placeholder={kind === "airport" ? "ktm-airport" : "thamel-kathmandu"}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="tz-sort">Sort order</Label>
        <Input id="tz-sort" name="sortOrder" type="number" min={0} defaultValue={10} />
      </div>

      <label className="flex items-center gap-2 self-end pb-2 text-sm">
        <input type="checkbox" name="isActive" defaultChecked className="h-4 w-4 accent-primary" />
        Active in booking dropdowns
      </label>
    </div>
  );
}
