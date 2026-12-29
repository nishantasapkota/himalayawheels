"use client";

import { Eye, Pencil } from "lucide-react";
import { useState } from "react";
import { upsertVehicleAction } from "@/app/admin/actions";
import { AdminActionForm } from "@/components/admin/admin-action-form";
import { AdminDrawer } from "@/components/admin/admin-drawer";
import { ImageUploadField } from "@/components/admin/image-upload-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  FUEL_TYPES,
  TRANSMISSIONS,
  VEHICLE_CATEGORIES,
  VEHICLE_CATEGORY_LABELS,
  VEHICLE_DRIVER_MODE_ADMIN_LABELS,
  VEHICLE_DRIVER_MODE_DETAILS,
  VEHICLE_DRIVER_MODE_LABELS,
  VEHICLE_DRIVER_MODES,
  type FuelType,
  type Transmission,
  type VehicleCategory,
  type VehicleDriverMode,
} from "@/lib/constants";
import { centsToAudInput, formatAud } from "@/lib/formatters";

export type AdminVehicleItem = {
  id: string;
  slug: string;
  name: string;
  category: VehicleCategory;
  description: string | null;
  seatsMin: number;
  seatsMax: number;
  bags: number;
  transmission: Transmission;
  fuelType: FuelType;
  dailyPriceCents: number;
  holidayPriceCents: number | null;
  imageUrl: string | null;
  features: string[];
  driverMode: VehicleDriverMode;
  isActive: boolean;
  sortOrder: number;
};

function driverModeBadgeClass(mode: VehicleDriverMode): string {
  if (mode === "self_drive") return "border-emerald-200 bg-emerald-50 text-emerald-800";
  if (mode === "both") return "border-sky-200 bg-sky-50 text-sky-800";
  return "border-slate-200 bg-slate-50 text-slate-700";
}

export function VehicleRowActions({ vehicle }: { vehicle: AdminVehicleItem }) {
  const [mode, setMode] = useState<"closed" | "view" | "edit">("closed");

  return (
    <>
      <div className="flex items-center justify-end gap-1.5">
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => setMode("view")}
          className="h-8 gap-1 px-2.5 text-xs active:scale-[0.97] motion-reduce:active:scale-100"
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          View
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setMode("edit")}
          className="h-8 gap-1 px-2.5 text-xs active:scale-[0.97] motion-reduce:active:scale-100"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          Edit
        </Button>
      </div>

      <AdminDrawer
        open={mode === "view"}
        onClose={() => setMode("closed")}
        title={vehicle.name}
        subtitle={vehicle.slug}
      >
        <div className="space-y-5 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">{VEHICLE_CATEGORY_LABELS[vehicle.category]}</Badge>
            <Badge variant={vehicle.isActive ? "default" : "secondary"}>
              {vehicle.isActive ? "Active" : "Hidden"}
            </Badge>
            <Badge variant="outline" className={driverModeBadgeClass(vehicle.driverMode)}>
              {VEHICLE_DRIVER_MODE_LABELS[vehicle.driverMode]}
            </Badge>
            <span className="ml-auto font-semibold text-foreground tabular-nums">
              {formatAud(vehicle.dailyPriceCents)} / day
              {vehicle.holidayPriceCents !== null
                ? `, holidays ${formatAud(vehicle.holidayPriceCents)}`
                : ""}
            </span>
          </div>

          <dl className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-secondary/25 p-4 text-xs">
            <div>
              <dt className="text-muted-foreground">Seats</dt>
              <dd className="mt-0.5 font-medium text-foreground tabular-nums">
                {vehicle.seatsMin}–{vehicle.seatsMax}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Luggage</dt>
              <dd className="mt-0.5 font-medium text-foreground tabular-nums">
                {vehicle.bags} bags
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Transmission</dt>
              <dd className="mt-0.5 font-medium capitalize text-foreground">
                {vehicle.transmission}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Fuel</dt>
              <dd className="mt-0.5 font-medium capitalize text-foreground">{vehicle.fuelType}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-muted-foreground">Driving option</dt>
              <dd className="mt-0.5 font-medium text-foreground">
                {VEHICLE_DRIVER_MODE_DETAILS[vehicle.driverMode]}
              </dd>
            </div>
          </dl>

          {vehicle.description ? (
            <div className="space-y-1">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Description
              </h3>
              <p className="text-sm leading-relaxed text-foreground/90">{vehicle.description}</p>
            </div>
          ) : null}

          {vehicle.features.length > 0 ? (
            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Features
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {vehicle.features.map((f) => (
                  <Badge key={f} variant="secondary" className="text-xs font-normal">
                    {f}
                  </Badge>
                ))}
              </div>
            </div>
          ) : null}

          <div className="pt-2">
            <Button type="button" size="sm" onClick={() => setMode("edit")}>
              <Pencil className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              Edit vehicle
            </Button>
          </div>
        </div>
      </AdminDrawer>

      <AdminDrawer
        open={mode === "edit"}
        onClose={() => setMode("closed")}
        title={`Edit ${vehicle.name}`}
        subtitle="Changes are logged in the audit trail and update the live catalog."
      >
        <AdminActionForm
          action={upsertVehicleAction}
          submitLabel="Save changes"
          successMessage="Vehicle updated."
        >
          <input type="hidden" name="id" value={vehicle.id} />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor={`ev-name-${vehicle.id}`}>Name</Label>
              <Input id={`ev-name-${vehicle.id}`} name="name" required defaultValue={vehicle.name} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`ev-slug-${vehicle.id}`}>Slug</Label>
              <Input id={`ev-slug-${vehicle.id}`} name="slug" required defaultValue={vehicle.slug} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`ev-cat-${vehicle.id}`}>Category</Label>
              <select
                id={`ev-cat-${vehicle.id}`}
                name="category"
                defaultValue={vehicle.category}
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
              <Label htmlFor={`ev-price-${vehicle.id}`}>Daily price (AUD $)</Label>
              <Input
                id={`ev-price-${vehicle.id}`}
                name="dailyPriceAud"
                type="number"
                min={0}
                step="0.01"
                required
                defaultValue={centsToAudInput(vehicle.dailyPriceCents)}
                className="tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`ev-holiday-price-${vehicle.id}`}>Holiday price (AUD $, optional)</Label>
              <Input
                id={`ev-holiday-price-${vehicle.id}`}
                name="holidayPriceAud"
                type="number"
                min={0}
                step="0.01"
                placeholder="Same as normal"
                defaultValue={vehicle.holidayPriceCents === null ? undefined : centsToAudInput(vehicle.holidayPriceCents)}
                className="tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`ev-sort-${vehicle.id}`}>Sort order</Label>
              <Input
                id={`ev-sort-${vehicle.id}`}
                name="sortOrder"
                type="number"
                min={0}
                defaultValue={vehicle.sortOrder}
                className="tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`ev-min-${vehicle.id}`}>Min seats</Label>
              <Input
                id={`ev-min-${vehicle.id}`}
                name="seatsMin"
                type="number"
                min={1}
                required
                defaultValue={vehicle.seatsMin}
                className="tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`ev-max-${vehicle.id}`}>Max seats</Label>
              <Input
                id={`ev-max-${vehicle.id}`}
                name="seatsMax"
                type="number"
                min={1}
                required
                defaultValue={vehicle.seatsMax}
                className="tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`ev-bags-${vehicle.id}`}>Bags</Label>
              <Input
                id={`ev-bags-${vehicle.id}`}
                name="bags"
                type="number"
                min={0}
                required
                defaultValue={vehicle.bags}
                className="tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`ev-trans-${vehicle.id}`}>Transmission</Label>
              <select
                id={`ev-trans-${vehicle.id}`}
                name="transmission"
                defaultValue={vehicle.transmission}
                className="flex h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
              >
                {TRANSMISSIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`ev-fuel-${vehicle.id}`}>Fuel</Label>
              <select
                id={`ev-fuel-${vehicle.id}`}
                name="fuelType"
                defaultValue={vehicle.fuelType}
                className="flex h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
              >
                {FUEL_TYPES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor={`ev-driver-mode-${vehicle.id}`}>Driving option</Label>
              <select
                id={`ev-driver-mode-${vehicle.id}`}
                name="driverMode"
                defaultValue={vehicle.driverMode}
                className="flex h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
              >
                {VEHICLE_DRIVER_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {VEHICLE_DRIVER_MODE_ADMIN_LABELS[mode]}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor={`ev-desc-${vehicle.id}`}>Description</Label>
              <textarea
                id={`ev-desc-${vehicle.id}`}
                name="description"
                rows={3}
                defaultValue={vehicle.description ?? ""}
                className="w-full rounded-lg border border-input bg-card p-3 text-sm"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor={`ev-feat-${vehicle.id}`}>Features (comma-separated)</Label>
              <Input
                id={`ev-feat-${vehicle.id}`}
                name="featuresText"
                defaultValue={vehicle.features.join(", ")}
              />
            </div>
            <div className="sm:col-span-2">
              <ImageUploadField folder="vehicles" defaultValue={vehicle.imageUrl ?? ""} />
            </div>
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input
                type="checkbox"
                name="isActive"
                defaultChecked={vehicle.isActive}
                className="h-4 w-4 accent-primary"
              />
              Active in public catalog
            </label>
          </div>
        </AdminActionForm>
      </AdminDrawer>
    </>
  );
}
