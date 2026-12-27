"use client";

import { Eye, Pencil } from "lucide-react";
import { useState } from "react";
import { upsertTransferRateAction, upsertTransferZoneAction } from "@/app/admin/actions";
import { AdminActionForm } from "@/components/admin/admin-action-form";
import { AdminDrawer } from "@/components/admin/admin-drawer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { VEHICLE_CATEGORIES, VEHICLE_CATEGORY_LABELS, type VehicleCategory } from "@/lib/constants";
import { centsToAudInput, formatAud, formatDurationMinutes } from "@/lib/formatters";

export type AdminTransferZoneItem = {
  id: string;
  slug: string;
  name: string;
  kind: "airport" | "area";
  airportCode: string | null;
  isActive: boolean;
  sortOrder: number;
};

export type AdminTransferRateItem = {
  id: string;
  airportZoneId: string;
  destinationZoneId: string;
  airportLabel: string;
  destinationLabel: string;
  vehicleCategory: VehicleCategory;
  priceCents: number;
  holidayPriceCents: number | null;
  estimatedDurationMinutes: number;
  isActive: boolean;
};

export function TransferRateRowActions({
  rate,
  airports,
  areas,
}: {
  rate: AdminTransferRateItem;
  airports: readonly { id: string; name: string; airportCode: string | null }[];
  areas: readonly { id: string; name: string }[];
}) {
  const [mode, setMode] = useState<"closed" | "view" | "edit">("closed");

  return (
    <>
      <div className="inline-flex items-center gap-1.5">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => setMode("view")}
          className="h-8 gap-1 px-2 text-xs active:scale-[0.97] motion-reduce:active:scale-100"
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          View
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setMode("edit")}
          className="h-8 gap-1 px-2 text-xs active:scale-[0.97] motion-reduce:active:scale-100"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          Edit
        </Button>
      </div>

      <AdminDrawer
        open={mode === "view"}
        onClose={() => setMode("closed")}
        title={`${rate.airportLabel} ↔ ${rate.destinationLabel}`}
        subtitle={VEHICLE_CATEGORY_LABELS[rate.vehicleCategory]}
      >
        <div className="space-y-4 text-sm">
          <div className="flex items-center gap-2">
            <Badge variant="outline">{VEHICLE_CATEGORY_LABELS[rate.vehicleCategory]}</Badge>
            <Badge variant={rate.isActive ? "default" : "secondary"}>
              {rate.isActive ? "Active" : "Inactive"}
            </Badge>
          </div>
          <dl className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-secondary/25 p-4 text-xs">
            <div>
              <dt className="text-muted-foreground">One-Way Fixed Rate</dt>
              <dd className="mt-0.5 text-base font-semibold text-foreground tabular-nums">
                {formatAud(rate.priceCents)}
                {rate.holidayPriceCents !== null ? (
                  <p className="mt-0.5 text-xs font-normal text-muted-foreground">
                    Holiday {formatAud(rate.holidayPriceCents)}
                  </p>
                ) : null}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Estimated Duration</dt>
              <dd className="mt-0.5 font-medium text-foreground">
                ~{formatDurationMinutes(rate.estimatedDurationMinutes)}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Airport</dt>
              <dd className="mt-0.5 font-medium text-foreground">{rate.airportLabel}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Destination Area</dt>
              <dd className="mt-0.5 font-medium text-foreground">{rate.destinationLabel}</dd>
            </div>
          </dl>
          <Button type="button" size="sm" onClick={() => setMode("edit")}>
            <Pencil className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Edit rate
          </Button>
        </div>
      </AdminDrawer>

      <AdminDrawer
        open={mode === "edit"}
        onClose={() => setMode("closed")}
        title="Edit Fixed Transfer Rate"
        subtitle={`${rate.airportLabel} ↔ ${rate.destinationLabel}`}
      >
        <AdminActionForm
          action={upsertTransferRateAction}
          submitLabel="Save changes"
          successMessage="Transfer rate updated."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor={`er-air-${rate.id}`}>Airport</Label>
              <select
                id={`er-air-${rate.id}`}
                name="airportZoneId"
                defaultValue={rate.airportZoneId}
                className="flex h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
              >
                {airports.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.airportCode})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor={`er-area-${rate.id}`}>Destination Area</Label>
              <select
                id={`er-area-${rate.id}`}
                name="destinationZoneId"
                defaultValue={rate.destinationZoneId}
                className="flex h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
              >
                {areas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor={`er-cat-${rate.id}`}>Vehicle Class</Label>
              <select
                id={`er-cat-${rate.id}`}
                name="vehicleCategory"
                defaultValue={rate.vehicleCategory}
                className="flex h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
              >
                {VEHICLE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {VEHICLE_CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`er-price-${rate.id}`}>One-Way Price (AUD $)</Label>
              <Input
                id={`er-price-${rate.id}`}
                name="priceAud"
                type="number"
                min={0.01}
                step="0.01"
                required
                defaultValue={(rate.priceCents / 100).toFixed(rate.priceCents % 100 === 0 ? 0 : 2)}
                className="tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`er-holiday-price-${rate.id}`}>Holiday price (AUD $, optional)</Label>
              <Input
                id={`er-holiday-price-${rate.id}`}
                name="holidayPriceAud"
                type="number"
                min={0}
                step="0.01"
                placeholder="Same as normal"
                defaultValue={rate.holidayPriceCents === null ? undefined : centsToAudInput(rate.holidayPriceCents)}
                className="tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`er-dur-${rate.id}`}>Est. Duration (minutes)</Label>
              <Input
                id={`er-dur-${rate.id}`}
                name="estimatedDurationMinutes"
                type="number"
                min={5}
                required
                defaultValue={rate.estimatedDurationMinutes}
                className="tabular-nums"
              />
            </div>
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input
                type="checkbox"
                name="isActive"
                defaultChecked={rate.isActive}
                className="h-4 w-4 accent-primary"
              />
              Active for instant checkout
            </label>
          </div>
        </AdminActionForm>
      </AdminDrawer>
    </>
  );
}

export function TransferZoneRowActions({ zone }: { zone: AdminTransferZoneItem }) {
  const [mode, setMode] = useState<"closed" | "view" | "edit">("closed");
  const [kind, setKind] = useState<"airport" | "area">(zone.kind);

  return (
    <>
      <div className="inline-flex items-center gap-1.5">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => setMode("view")}
          className="h-8 gap-1 px-2 text-xs active:scale-[0.97] motion-reduce:active:scale-100"
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          View
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            setKind(zone.kind);
            setMode("edit");
          }}
          className="h-8 gap-1 px-2 text-xs active:scale-[0.97] motion-reduce:active:scale-100"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          Edit
        </Button>
      </div>

      <AdminDrawer
        open={mode === "view"}
        onClose={() => setMode("closed")}
        title={zone.name}
        subtitle={zone.slug}
      >
        <div className="space-y-4 text-sm">
          <div className="flex items-center gap-2">
            <Badge variant={zone.kind === "airport" ? "default" : "outline"} className="capitalize">
              {zone.kind}
            </Badge>
            <Badge variant={zone.isActive ? "default" : "secondary"}>
              {zone.isActive ? "Active" : "Inactive"}
            </Badge>
          </div>
          <dl className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-secondary/25 p-4 text-xs">
            <div>
              <dt className="text-muted-foreground">Slug</dt>
              <dd className="mt-0.5 font-mono font-medium text-foreground">{zone.slug}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">IATA Code</dt>
              <dd className="mt-0.5 font-mono font-medium text-foreground">
                {zone.airportCode ?? "—"}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Sort Order</dt>
              <dd className="mt-0.5 font-medium text-foreground tabular-nums">{zone.sortOrder}</dd>
            </div>
          </dl>
          <Button type="button" size="sm" onClick={() => setMode("edit")}>
            <Pencil className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Edit zone
          </Button>
        </div>
      </AdminDrawer>

      <AdminDrawer
        open={mode === "edit"}
        onClose={() => setMode("closed")}
        title={`Edit ${zone.name}`}
        subtitle="Update transfer zone details."
      >
        <AdminActionForm
          action={upsertTransferZoneAction}
          submitLabel="Save changes"
          successMessage="Transfer zone updated."
        >
          <input type="hidden" name="id" value={zone.id} />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor={`ez-kind-${zone.id}`}>Type</Label>
              <select
                id={`ez-kind-${zone.id}`}
                name="kind"
                value={kind}
                onChange={(e) => setKind(e.target.value as "airport" | "area")}
                className="flex h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
              >
                <option value="area">Destination Area</option>
                <option value="airport">Airport</option>
              </select>
            </div>
            {kind === "airport" ? (
              <div className="space-y-1.5">
                <Label htmlFor={`ez-code-${zone.id}`}>IATA Code</Label>
                <Input
                  id={`ez-code-${zone.id}`}
                  name="airportCode"
                  required
                  maxLength={3}
                  defaultValue={zone.airportCode ?? ""}
                  className="uppercase"
                />
              </div>
            ) : null}
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor={`ez-name-${zone.id}`}>Display Name</Label>
              <Input id={`ez-name-${zone.id}`} name="name" required defaultValue={zone.name} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`ez-slug-${zone.id}`}>Slug</Label>
              <Input id={`ez-slug-${zone.id}`} name="slug" required defaultValue={zone.slug} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`ez-sort-${zone.id}`}>Sort order</Label>
              <Input
                id={`ez-sort-${zone.id}`}
                name="sortOrder"
                type="number"
                min={0}
                defaultValue={zone.sortOrder}
                className="tabular-nums"
              />
            </div>
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input
                type="checkbox"
                name="isActive"
                defaultChecked={zone.isActive}
                className="h-4 w-4 accent-primary"
              />
              Active in booking dropdowns
            </label>
          </div>
        </AdminActionForm>
      </AdminDrawer>
    </>
  );
}
