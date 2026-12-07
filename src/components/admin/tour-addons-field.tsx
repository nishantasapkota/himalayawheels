"use client";

import { Plus, Trash2 } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatAud } from "@/lib/formatters";
import type { TourAddon } from "@/server/db/schema";

type AddonDraftRow = {
  id: string;
  name: string;
  priceAud: string;
};

let rowCounter = 0;
function nextRowId(): string {
  rowCounter += 1;
  return `addon-row-${rowCounter}`;
}

function toDraftRows(addons: readonly TourAddon[]): AddonDraftRow[] {
  return addons.map((addon) => ({
    id: nextRowId(),
    name: addon.name,
    priceAud: (addon.priceCents / 100).toFixed(addon.priceCents % 100 === 0 ? 0 : 2),
  }));
}

export function serializeDraftAddons(rows: readonly AddonDraftRow[]): TourAddon[] {
  const result: TourAddon[] = [];
  for (const row of rows) {
    const trimmedName = row.name.trim();
    const trimmedPrice = row.priceAud.trim();
    // Skip completely blank rows
    if (!trimmedName && !trimmedPrice) continue;
    const parsed = Number(trimmedPrice);
    const priceCents = Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed * 100) : -1;
    result.push({ name: trimmedName, priceCents });
  }
  return result;
}

export function TourAddonsField({
  initialAddons = [],
  name = "addonsJson",
  onChange,
}: {
  initialAddons?: readonly TourAddon[];
  name?: string;
  onChange?: (addons: TourAddon[]) => void;
}) {
  const baseId = useId();
  const hiddenInputRef = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<AddonDraftRow[]>(() => toDraftRows(initialAddons));

  const serialized = useMemo(() => serializeDraftAddons(rows), [rows]);
  const serializedJson = useMemo(() => JSON.stringify(serialized), [serialized]);

  // Reset rows when parent form fires native reset (e.g. AdminActionForm resetOnSuccess)
  useEffect(() => {
    const form = hiddenInputRef.current?.form;
    if (!form) return;
    const handleReset = () => {
      setRows([]);
    };
    form.addEventListener("reset", handleReset);
    return () => form.removeEventListener("reset", handleReset);
  }, []);

  function updateRows(updater: (prev: AddonDraftRow[]) => AddonDraftRow[]) {
    setRows((prev) => {
      const next = updater(prev);
      if (onChange) {
        onChange(serializeDraftAddons(next));
      }
      return next;
    });
  }

  function handleAddRow() {
    updateRows((prev) => [...prev, { id: nextRowId(), name: "", priceAud: "" }]);
  }

  function handleRemoveRow(id: string) {
    updateRows((prev) => prev.filter((row) => row.id !== id));
  }

  function handleRowChange(id: string, field: "name" | "priceAud", value: string) {
    updateRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row)),
    );
  }

  return (
    <div className="space-y-3 rounded-xl border border-border bg-secondary/25 p-4">
      <input ref={hiddenInputRef} type="hidden" name={name} value={serializedJson} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-foreground">Optional Add-ons (Key / Value)</p>
          <p className="text-xs text-muted-foreground">
            Add optional extras travelers can select when booking this tour (Name → AUD Price).
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={handleAddRow}>
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add option
        </Button>
      </div>

      {rows.length > 0 ? (
        <div className="space-y-2.5">
          {rows.map((row, idx) => {
            const parsedAud = Number(row.priceAud);
            const validCents =
              row.priceAud.trim() !== "" && Number.isFinite(parsedAud) && parsedAud >= 0
                ? Math.round(parsedAud * 100)
                : null;
            return (
              <div
                key={row.id}
                className="grid items-end gap-2.5 rounded-lg border border-border/80 bg-card p-3 sm:grid-cols-[1fr_160px_auto]"
              >
                <div className="space-y-1">
                  <Label htmlFor={`${baseId}-name-${idx}`} className="text-xs">
                    Add-on name
                  </Label>
                  <Input
                    id={`${baseId}-name-${idx}`}
                    type="text"
                    maxLength={120}
                    placeholder="e.g. Pokhara Paragliding, Local Guide, Chitwan Safari"
                    value={row.name}
                    onChange={(e) => handleRowChange(row.id, "name", e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`${baseId}-price-${idx}`} className="text-xs">
                    Price (AUD $){validCents !== null ? ` · ${formatAud(validCents)}` : ""}
                  </Label>
                  <Input
                    id={`${baseId}-price-${idx}`}
                    type="number"
                    min={0}
                    step="0.01"
                    placeholder="85"
                    value={row.priceAud}
                    onChange={(e) => handleRowChange(row.id, "priceAud", e.target.value)}
                    className="tabular-nums"
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => handleRemoveRow(row.id)}
                  aria-label={`Remove add-on ${row.name || idx + 1}`}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          No add-ons configured yet. Click &ldquo;Add option&rdquo; to attach paid add-ons to this
          tour.
        </p>
      )}
    </div>
  );
}
