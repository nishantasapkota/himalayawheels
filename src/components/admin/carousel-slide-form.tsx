"use client";

import { Check, ImageOff, Loader2, Upload } from "lucide-react";
import { type ChangeEvent, useId, useMemo, useState } from "react";
import { upsertCarouselSlideAction } from "@/app/admin/actions";
import { AdminActionForm } from "@/components/admin/admin-action-form";
import {
  ADMIN_INPUT_CLASS,
  ADMIN_SELECT_CLASS,
  ADMIN_TEXTAREA_CLASS,
} from "@/components/admin/admin-ui";
import { Label } from "@/components/ui/label";
import {
  type FuelType,
  type Transmission,
  VEHICLE_CATEGORY_LABELS,
  type VehicleCategory,
} from "@/lib/constants";
import {
  CAROUSEL_IMAGE_LIBRARY,
  type CarouselImage,
  DEFAULT_CAROUSEL_PRICE_NOTE,
  formatSeats,
} from "@/lib/fleet-carousel";
import { formatAud } from "@/lib/formatters";
import { cn } from "@/lib/utils";

export type CarouselVehicleOption = {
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
  images: CarouselImage[];
  features: string[];
  isActive: boolean;
};

export type CarouselSlideFormValues = {
  id: string;
  vehicleId: string;
  image: CarouselImage | null;
  title: string | null;
  shortName: string | null;
  description: string | null;
  highlights: string[];
  priceNote: string | null;
  sortOrder: number;
  isPublished: boolean;
};

const TRANSMISSION_LABELS: Record<Transmission, string> = {
  manual: "Manual",
  automatic: "Automatic",
  both: "Manual or automatic",
};

const FUEL_LABELS: Record<FuelType, string> = {
  petrol: "Petrol",
  diesel: "Diesel",
  electric: "Electric",
  hybrid: "Hybrid",
};

export function CarouselSlideForm({
  vehicles,
  slide,
  defaultSortOrder = 10,
}: {
  vehicles: CarouselVehicleOption[];
  /** Omit to create a new slide. */
  slide?: CarouselSlideFormValues;
  defaultSortOrder?: number;
}) {
  const uid = useId();
  const isEdit = Boolean(slide);
  const [vehicleId, setVehicleId] = useState(slide?.vehicleId ?? "");
  const [imageUrl, setImageUrl] = useState(slide?.image?.url ?? "");
  const [imageAlt, setImageAlt] = useState(slide?.image?.alt ?? "");

  const vehicle = useMemo(() => vehicles.find((v) => v.id === vehicleId), [vehicles, vehicleId]);

  function resetAfterCreate() {
    if (isEdit) return;
    setVehicleId("");
    setImageUrl("");
    setImageAlt("");
  }

  const inheritHint = vehicle ? "Leave blank to use the vehicle's." : "Select a vehicle first.";

  return (
    <AdminActionForm
      action={upsertCarouselSlideAction}
      submitLabel={isEdit ? "Save changes" : "Add slide"}
      successMessage={isEdit ? "Slide updated." : "Slide added to the carousel."}
      resetOnSuccess={!isEdit}
      onSuccess={resetAfterCreate}
    >
      {slide ? <input type="hidden" name="id" value={slide.id} /> : null}
      <input type="hidden" name="imageUrl" value={imageUrl} />

      <div className="space-y-6">
        {/* 1. Vehicle */}
        <fieldset className="space-y-3">
          <legend className="text-[13px] font-semibold text-foreground">1. Vehicle</legend>
          <div className="space-y-1.5">
            <Label htmlFor={`${uid}-vehicle`}>Vehicle</Label>
            <select
              id={`${uid}-vehicle`}
              name="vehicleId"
              required
              value={vehicleId}
              onChange={(e) => setVehicleId(e.target.value)}
              className={`${ADMIN_SELECT_CLASS} w-full`}
            >
              <option value="" disabled>
                {vehicles.length === 0 ? "No vehicles yet. Add one under Vehicles." : "Select a vehicle…"}
              </option>
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} · {formatAud(v.dailyPriceCents)}/day
                  {v.isActive ? "" : " (inactive)"}
                </option>
              ))}
            </select>
          </div>

          {vehicle ? <VehicleSummary vehicle={vehicle} /> : null}
        </fieldset>

        {/* 2. Image */}
        <fieldset className="space-y-3">
          <legend className="text-[13px] font-semibold text-foreground">2. Slide image</legend>
          <CarouselImagePicker
            vehicleImages={vehicle?.images ?? []}
            value={imageUrl}
            onChange={(img) => {
              setImageUrl(img?.url ?? "");
              setImageAlt(img?.alt ?? "");
            }}
          />
          {imageUrl ? (
            <div className="space-y-1.5">
              <Label htmlFor={`${uid}-alt`}>Image description (alt text)</Label>
              <input
                id={`${uid}-alt`}
                name="imageAlt"
                value={imageAlt}
                onChange={(e) => setImageAlt(e.target.value)}
                maxLength={200}
                placeholder={vehicle?.name ?? "Describe the image for screen readers"}
                className={`${ADMIN_INPUT_CLASS} w-full`}
              />
            </div>
          ) : null}
        </fieldset>

        {/* 3. Copy */}
        <fieldset className="space-y-3">
          <legend className="text-[13px] font-semibold text-foreground">3. Slide text</legend>
          <p className="-mt-1 text-xs text-muted-foreground">
            The price always comes from the vehicle. {inheritHint}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor={`${uid}-title`}>Headline</Label>
              <input
                id={`${uid}-title`}
                name="title"
                maxLength={120}
                defaultValue={slide?.title ?? ""}
                placeholder={vehicle?.name ?? ""}
                className={`${ADMIN_INPUT_CLASS} w-full`}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${uid}-short`}>Thumbnail label</Label>
              <input
                id={`${uid}-short`}
                name="shortName"
                maxLength={40}
                defaultValue={slide?.shortName ?? ""}
                placeholder={vehicle?.name ?? ""}
                className={`${ADMIN_INPUT_CLASS} w-full`}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${uid}-desc`}>Description</Label>
            <textarea
              id={`${uid}-desc`}
              name="description"
              rows={3}
              maxLength={400}
              defaultValue={slide?.description ?? ""}
              placeholder={vehicle?.description ?? ""}
              className={ADMIN_TEXTAREA_CLASS}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${uid}-hl`}>Highlights (one per line, up to 4)</Label>
            <textarea
              id={`${uid}-hl`}
              name="highlightsText"
              rows={3}
              defaultValue={slide?.highlights.join("\n") ?? ""}
              placeholder={vehicle?.features.slice(0, 3).join("\n") ?? ""}
              className={ADMIN_TEXTAREA_CLASS}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
            <div className="space-y-1.5">
              <Label htmlFor={`${uid}-note`}>Note beside the price</Label>
              <input
                id={`${uid}-note`}
                name="priceNote"
                maxLength={120}
                defaultValue={slide?.priceNote ?? ""}
                placeholder={DEFAULT_CAROUSEL_PRICE_NOTE}
                className={`${ADMIN_INPUT_CLASS} w-full`}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${uid}-sort`}>Sort order</Label>
              <input
                id={`${uid}-sort`}
                name="sortOrder"
                type="number"
                min={0}
                max={999}
                defaultValue={slide?.sortOrder ?? defaultSortOrder}
                className={`${ADMIN_INPUT_CLASS} w-full tabular-nums`}
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              name="isPublished"
              defaultChecked={slide?.isPublished ?? true}
              className="h-4 w-4 accent-primary"
            />
            Show on the homepage
          </label>
        </fieldset>
      </div>
    </AdminActionForm>
  );
}

function VehicleSummary({ vehicle }: { vehicle: CarouselVehicleOption }) {
  const facts: [string, string][] = [
    ["Daily rate", `${formatAud(vehicle.dailyPriceCents)} / day`],
    ["Class", VEHICLE_CATEGORY_LABELS[vehicle.category]],
    ["Seats", formatSeats(vehicle.seatsMin, vehicle.seatsMax)],
    ["Luggage", `${vehicle.bags} bags`],
    ["Gearbox", TRANSMISSION_LABELS[vehicle.transmission]],
    ["Fuel", FUEL_LABELS[vehicle.fuelType]],
  ];

  return (
    <div className="rounded-xl bg-[#f8f9fb] p-4 ring-1 ring-black/[0.05]">
      <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
        From the vehicle record
      </p>
      <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="font-medium text-foreground tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {!vehicle.isActive ? (
        <p className="mt-3 rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-800">
          This vehicle is inactive, so the slide stays hidden until the vehicle is active again.
        </p>
      ) : null}
    </div>
  );
}

type PickerOption = { key: string; image: CarouselImage | null; label: string; group: string };

function CarouselImagePicker({
  vehicleImages,
  value,
  onChange,
}: {
  vehicleImages: CarouselImage[];
  value: string;
  onChange: (image: CarouselImage | null) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [uploaded, setUploaded] = useState<CarouselImage[]>([]);
  const [error, setError] = useState<string | null>(null);

  const options = useMemo(() => {
    const seen = new Set<string>();
    const list: PickerOption[] = [];
    const push = (opt: PickerOption) => {
      const url = opt.image?.url ?? "";
      if (seen.has(url)) return;
      seen.add(url);
      list.push(opt);
    };

    push({
      key: "default",
      image: null,
      label: "Vehicle's main photo",
      group: "Default",
    });
    vehicleImages.slice(1).forEach((img, i) =>
      push({ key: `v-${i}`, image: img, label: `Vehicle photo ${i + 2}`, group: "Vehicle" }),
    );
    uploaded.forEach((img, i) =>
      push({ key: `u-${i}`, image: img, label: "Uploaded", group: "Uploaded" }),
    );
    if (value && !CAROUSEL_IMAGE_LIBRARY.some((img) => img.url === value)) {
      push({ key: "current", image: { url: value, alt: "" }, label: "Current image", group: "Uploaded" });
    }
    CAROUSEL_IMAGE_LIBRARY.forEach((img, i) =>
      push({ key: `l-${i}`, image: img, label: "Studio cut-out", group: "Library" }),
    );
    return list;
  }, [vehicleImages, uploaded, value]);

  async function handleUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "carousel");
      const res = await fetch("/api/admin/uploads", { method: "POST", body: formData });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) {
        setError(json.error ?? "Upload failed.");
        return;
      }
      const img = { url: json.url, alt: "" };
      setUploaded((prev) => [img, ...prev]);
      onChange(img);
    } catch {
      setError("Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  const defaultPreview = vehicleImages[0]?.url;

  return (
    <div className="space-y-2">
      <div
        role="radiogroup"
        aria-label="Slide image"
        className="grid grid-cols-3 gap-2 sm:grid-cols-4"
      >
        {options.map((opt) => {
          const url = opt.image?.url ?? "";
          const selected = value === url;
          const preview = opt.image?.url ?? defaultPreview;
          return (
            <button
              key={opt.key}
              type="button"
              role="radio"
              aria-checked={selected}
              title={opt.label}
              onClick={() => onChange(opt.image)}
              className={cn(
                "group relative flex aspect-[4/3] flex-col overflow-hidden rounded-xl bg-[#f3f4f6] text-left ring-1 transition-[box-shadow,transform] duration-150 active:scale-[0.98] motion-reduce:active:scale-100",
                selected ? "ring-2 ring-primary" : "ring-black/[0.08] hover:ring-black/20",
              )}
            >
              <span className="flex min-h-0 flex-1 items-center justify-center p-1.5">
                {preview ? (
                  <img src={preview} alt="" className="max-h-full max-w-full object-contain" />
                ) : (
                  <ImageOff className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                )}
              </span>
              <span className="truncate bg-white/85 px-2 py-1 text-[11px] font-medium text-foreground">
                {opt.label}
              </span>
              {selected ? (
                <span className="absolute right-1.5 top-1.5 grid h-5 w-5 place-items-center rounded-full bg-primary text-primary-foreground">
                  <Check className="h-3 w-3" aria-hidden="true" />
                </span>
              ) : null}
            </button>
          );
        })}

        <label
          className={cn(
            "flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-black/20 bg-white text-xs font-medium text-foreground transition-colors hover:bg-black/[0.02]",
            uploading && "pointer-events-none opacity-60",
          )}
        >
          {uploading ? (
            <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          ) : (
            <Upload className="h-4 w-4" aria-hidden="true" />
          )}
          {uploading ? "Uploading…" : "Upload image"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleUpload}
            className="sr-only"
            disabled={uploading}
          />
        </label>
      </div>
      <p className="text-xs text-muted-foreground">
        JPEG, PNG or WebP up to 5 MB. A wide photo or a transparent cut-out (about 1100 × 620)
        looks best.
      </p>
      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
