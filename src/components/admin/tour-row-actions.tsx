"use client";

import { Eye, Pencil } from "lucide-react";
import { useState } from "react";
import { upsertTourAction } from "@/app/admin/actions";
import { AdminActionForm } from "@/components/admin/admin-action-form";
import { AdminDrawer } from "@/components/admin/admin-drawer";
import { ImageUploadField } from "@/components/admin/image-upload-field";
import { TourAddonsField } from "@/components/admin/tour-addons-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { VEHICLE_CATEGORIES, VEHICLE_CATEGORY_LABELS, type VehicleCategory } from "@/lib/constants";
import { centsToAudInput, formatAud } from "@/lib/formatters";
import type { TourAddon } from "@/server/db/schema";

export type AdminTourItem = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  description: string;
  durationDays: number;
  vehicleType: VehicleCategory;
  maxPassengers: number;
  basePriceCents: number;
  holidayPriceCents: number | null;
  imageUrl: string | null;
  tags: string[];
  addons: TourAddon[];
  requiresQuote: boolean;
  isActive: boolean;
  sortOrder: number;
};

export function TourRowActions({ tour }: { tour: AdminTourItem }) {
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
        title={tour.title}
        subtitle={`/tours/${tour.slug}`}
      >
        <div className="space-y-5 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">{VEHICLE_CATEGORY_LABELS[tour.vehicleType]}</Badge>
            <Badge variant={tour.requiresQuote ? "warm" : "default"}>
              {tour.requiresQuote ? "Quote Only" : "Instant Stripe"}
            </Badge>
            <Badge variant={tour.isActive ? "default" : "secondary"}>
              {tour.isActive ? "Active" : "Hidden"}
            </Badge>
          </div>

          <dl className="grid grid-cols-3 gap-3 rounded-xl border border-border bg-secondary/25 p-4 text-xs">
            <div>
              <dt className="text-muted-foreground">Group Rate</dt>
              <dd className="mt-0.5 font-semibold text-foreground tabular-nums">
                {formatAud(tour.basePriceCents)}
                {tour.holidayPriceCents !== null ? (
                  <p className="mt-0.5 text-xs font-normal text-muted-foreground">
                    Holiday {formatAud(tour.holidayPriceCents)}
                  </p>
                ) : null}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Duration</dt>
              <dd className="mt-0.5 font-medium text-foreground tabular-nums">
                {tour.durationDays} days
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Capacity</dt>
              <dd className="mt-0.5 font-medium text-foreground tabular-nums">
                Up to {tour.maxPassengers}
              </dd>
            </div>
          </dl>

          <div className="space-y-1">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Summary
            </h3>
            <p className="text-sm text-foreground/90">{tour.summary}</p>
          </div>

          <div className="space-y-1">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Description
            </h3>
            <p className="whitespace-pre-line text-sm leading-relaxed text-foreground/85">
              {tour.description}
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Optional Add-ons ({tour.addons.length})
            </h3>
            {tour.addons.length > 0 ? (
              <ul className="divide-y divide-border rounded-xl border border-border text-xs">
                {tour.addons.map((a) => (
                  <li key={a.name} className="flex items-center justify-between px-3.5 py-2.5">
                    <span className="font-medium text-foreground">{a.name}</span>
                    <span className="font-semibold text-foreground tabular-nums">
                      +{formatAud(a.priceCents)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground">No add-ons configured.</p>
            )}
          </div>

          <div className="pt-2">
            <Button type="button" size="sm" onClick={() => setMode("edit")}>
              <Pencil className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              Edit tour
            </Button>
          </div>
        </div>
      </AdminDrawer>

      <AdminDrawer
        open={mode === "edit"}
        onClose={() => setMode("closed")}
        title={`Edit ${tour.title}`}
        subtitle="Update pricing, details, or add-ons for this tour package."
      >
        <AdminActionForm
          action={upsertTourAction}
          submitLabel="Save changes"
          successMessage="Tour updated."
        >
          <input type="hidden" name="id" value={tour.id} />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor={`et-title-${tour.id}`}>Title</Label>
              <Input id={`et-title-${tour.id}`} name="title" required defaultValue={tour.title} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`et-slug-${tour.id}`}>Slug</Label>
              <Input id={`et-slug-${tour.id}`} name="slug" required defaultValue={tour.slug} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`et-veh-${tour.id}`}>Vehicle category</Label>
              <select
                id={`et-veh-${tour.id}`}
                name="vehicleType"
                defaultValue={tour.vehicleType}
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
              <Label htmlFor={`et-days-${tour.id}`}>Duration (days)</Label>
              <Input
                id={`et-days-${tour.id}`}
                name="durationDays"
                type="number"
                min={1}
                required
                defaultValue={tour.durationDays}
                className="tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`et-max-${tour.id}`}>Max passengers</Label>
              <Input
                id={`et-max-${tour.id}`}
                name="maxPassengers"
                type="number"
                min={1}
                required
                defaultValue={tour.maxPassengers}
                className="tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`et-price-${tour.id}`}>Base price (AUD $)</Label>
              <Input
                id={`et-price-${tour.id}`}
                name="basePriceAud"
                type="number"
                min={0}
                step="0.01"
                required
                defaultValue={centsToAudInput(tour.basePriceCents)}
                className="tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`et-holiday-price-${tour.id}`}>Holiday price (AUD $, optional)</Label>
              <Input
                id={`et-holiday-price-${tour.id}`}
                name="holidayPriceAud"
                type="number"
                min={0}
                step="0.01"
                placeholder="Same as normal"
                defaultValue={tour.holidayPriceCents === null ? undefined : centsToAudInput(tour.holidayPriceCents)}
                className="tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`et-sort-${tour.id}`}>Sort order</Label>
              <Input
                id={`et-sort-${tour.id}`}
                name="sortOrder"
                type="number"
                min={0}
                defaultValue={tour.sortOrder}
                className="tabular-nums"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor={`et-summary-${tour.id}`}>Summary</Label>
              <Input
                id={`et-summary-${tour.id}`}
                name="summary"
                required
                defaultValue={tour.summary}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor={`et-desc-${tour.id}`}>Description</Label>
              <textarea
                id={`et-desc-${tour.id}`}
                name="description"
                rows={3}
                required
                defaultValue={tour.description}
                className="w-full rounded-lg border border-input bg-card p-3 text-sm"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor={`et-tags-${tour.id}`}>Tags (comma-separated)</Label>
              <Input
                id={`et-tags-${tour.id}`}
                name="tagsText"
                defaultValue={tour.tags.join(", ")}
              />
            </div>
            <div className="sm:col-span-2">
              <ImageUploadField folder="tours" defaultValue={tour.imageUrl ?? ""} />
            </div>
            <div className="sm:col-span-2">
              <TourAddonsField initialAddons={tour.addons} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="requiresQuote"
                defaultChecked={tour.requiresQuote}
                className="h-4 w-4 accent-primary"
              />
              Requires custom quote
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="isActive"
                defaultChecked={tour.isActive}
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
