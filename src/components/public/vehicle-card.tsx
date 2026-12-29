import { ArrowUpRight, KeyRound, UserCheck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { VEHICLE_CATEGORY_LABELS, VEHICLE_DRIVER_MODE_LABELS } from "@/lib/constants";
import { formatAud, formatSeatRange } from "@/lib/formatters";
import type { VehicleRecord } from "@/server/services/catalog.service";

export function VehicleCard({ vehicle }: { vehicle: VehicleRecord }) {
  const fallbackImg =
    vehicle.category === "jeep_4wd"
      ? "/images/editorial/fleet-4wd.jpg"
      : "/images/editorial/fleet-sedan-valley.jpg";

  const cover = vehicle.images[0]?.url.startsWith("/images/editorial/")
    ? vehicle.images[0]
    : { url: fallbackImg, alt: vehicle.name };

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border/90 bg-card transition-[transform,border-color,box-shadow] duration-200 ease-[var(--ease-out)] hover:-translate-y-0.5 hover:border-[#1f2b4d]/20 hover:shadow-[0_14px_34px_rgb(20,24,25,0.06)]">
      <Link
        href={`/vehicles/${vehicle.slug}`}
        className="relative block aspect-[4/3] overflow-hidden bg-secondary"
      >
        <Image
          src={cover.url}
          alt={cover.alt}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          className="hover-zoom-img object-cover"
        />
        <div className="absolute left-3.5 top-3.5 flex flex-wrap items-center gap-1.5">
          <span className="rounded-full border border-white/40 bg-white/88 px-3 py-1 text-[11px] font-semibold tracking-wide text-[#1f2b4d] backdrop-blur-md">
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

      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-start justify-between gap-4">
          <h3 className="font-display text-xl font-medium leading-snug tracking-[-0.015em] text-[#1f2b4d]">
            <Link
              href={`/vehicles/${vehicle.slug}`}
              className="transition-colors hover:text-[#3d8fce]"
            >
              {vehicle.name}
            </Link>
          </h3>
          <div className="shrink-0 text-right">
            <p className="text-[11px] text-muted-foreground">Starting from</p>
            <p className="text-base font-semibold tabular-nums text-[#1f2b4d]">
              {formatAud(vehicle.dailyPriceCents)}
            </p>
            <p className="text-[11px] text-muted-foreground">per 24h day</p>
          </div>
        </div>

        <p className="mt-2.5 text-xs font-medium tracking-wide text-muted-foreground tabular-nums">
          {formatSeatRange(vehicle.seatsMin, vehicle.seatsMax)} · {vehicle.bags} bags ·{" "}
          <span className="capitalize">{vehicle.transmission}</span> ·{" "}
          <span className="capitalize">{vehicle.fuelType}</span>
        </p>

        {vehicle.description ? (
          <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
            {vehicle.description}
          </p>
        ) : null}

        <div className="mt-auto flex items-center justify-between border-t border-border/80 pt-4 text-xs">
          <span className="text-muted-foreground">
            Enquiry only · {VEHICLE_DRIVER_MODE_LABELS[vehicle.driverMode]}
          </span>
          <Link
            href={
              vehicle.driverMode === "self_drive"
                ? `/book?service=rental&vehicle=${vehicle.slug}&driverOption=self_drive`
                : `/book?service=rental&vehicle=${vehicle.slug}`
            }
            className="inline-flex min-h-[36px] items-center gap-1 font-semibold text-[#3d8fce] transition-colors hover:text-[#1f2b4d]"
          >
            Enquire
            <ArrowUpRight className="hover-arrow-shift h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}
