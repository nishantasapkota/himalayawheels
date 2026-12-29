import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLdScript } from "@/components/public/json-ld-script";
import { VehicleCard } from "@/components/public/vehicle-card";
import { Button } from "@/components/ui/button";
import { publicEnv } from "@/config/public-env";
import {
  VEHICLE_CATEGORY_LABELS,
  VEHICLE_DRIVER_MODE_DETAILS,
  VEHICLE_DRIVER_MODE_LABELS,
} from "@/lib/constants";
import { formatAud, formatSeatRange } from "@/lib/formatters";
import { buildVehicleProductJsonLd } from "@/lib/json-ld";
import { getVehicleBySlug, listVehicles } from "@/server/services/catalog.service";
import { getSiteSettings } from "@/server/services/cms.service";
import { slugParamSchema } from "@/server/validators/catalog";

export async function generateStaticParams() {
  const vehicles = await listVehicles();
  if (vehicles.length === 0) {
    // Cache Components requires at least one static variant to validate against;
    // this never matches slugParamSchema, so it short-circuits to notFound() below.
    return [{ slug: "__placeholder__" }];
  }
  return vehicles.map((v) => ({ slug: v.slug }));
}

async function getCachedVehicleDetail(slug: string) {
  "use cache";
  cacheTag("vehicles", `vehicle:${slug}`, "site-settings");
  cacheLife("minutes");
  const [vehicle, allVehicles, settings] = await Promise.all([
    getVehicleBySlug(slug),
    listVehicles({ sort: "featured" }),
    getSiteSettings(),
  ]);
  const related = allVehicles.filter((v) => v.slug !== slug).slice(0, 3);
  return { vehicle, related, settings };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const parsed = slugParamSchema.safeParse(slug);
  if (!parsed.success) return { title: "Vehicle Not Found" };

  const { vehicle } = await getCachedVehicleDetail(parsed.data);
  if (!vehicle) return { title: "Vehicle Not Found" };

  const titleSuffix =
    vehicle.driverMode === "self_drive"
      ? "Self-Drive Hire in Nepal"
      : vehicle.driverMode === "both"
        ? "Driver or Self-Drive Hire in Nepal"
        : "Hire With Driver in Nepal";
  const fallbackDesc =
    vehicle.driverMode === "self_drive"
      ? `Book a self-drive ${vehicle.name} in Nepal from ${formatAud(vehicle.dailyPriceCents)} per day.`
      : vehicle.driverMode === "both"
        ? `Book a private ${vehicle.name} (with driver or self-drive) in Nepal from ${formatAud(vehicle.dailyPriceCents)} per day.`
        : `Book a private ${vehicle.name} with driver in Nepal from ${formatAud(vehicle.dailyPriceCents)} per day.`;

  return {
    title: `${vehicle.name} — ${titleSuffix}`,
    description: vehicle.description ?? fallbackDesc,
  };
}

export default async function VehicleDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const parsed = slugParamSchema.safeParse(slug);
  if (!parsed.success) notFound();

  const { vehicle, related, settings } = await getCachedVehicleDetail(parsed.data);
  if (!vehicle) notFound();

  const fallbackImg =
    vehicle.category === "jeep_4wd"
      ? "/images/editorial/fleet-4wd.jpg"
      : "/images/editorial/fleet-sedan-valley.jpg";

  const cover = vehicle.images[0]?.url.startsWith("/images/editorial/")
    ? vehicle.images[0]
    : { url: fallbackImg, alt: vehicle.name };

  const jsonLd = buildVehicleProductJsonLd({
    appUrl: publicEnv.NEXT_PUBLIC_APP_URL,
    slug: vehicle.slug,
    name: vehicle.name,
    description: vehicle.description,
    imageUrl: cover.url,
    dailyPriceCents: vehicle.dailyPriceCents,
    driverMode: vehicle.driverMode,
  });

  const specs = [
    { label: "Passengers", value: formatSeatRange(vehicle.seatsMin, vehicle.seatsMax) },
    { label: "Luggage", value: `${vehicle.bags} large bags` },
    { label: "Transmission", value: vehicle.transmission },
    { label: "Powertrain", value: vehicle.fuelType },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <JsonLdScript data={jsonLd} />

      {/* Quiet breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-muted-foreground">
        <Link
          href="/vehicles"
          className="inline-flex items-center gap-1.5 font-medium transition-colors duration-150 hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Fleet
        </Link>
        <span aria-hidden="true">/</span>
        <span>{VEHICLE_CATEGORY_LABELS[vehicle.category]}</span>
      </nav>

      {/* Main 12-column editorial layout */}
      <div className="mt-8 grid gap-12 lg:grid-cols-12 lg:items-start">
        {/* Left: Photography + hairline specs + editorial narrative */}
        <div className="space-y-10 lg:col-span-7">
          <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-secondary ring-1 ring-black/[0.06]">
            <Image
              src={cover.url}
              alt={cover.alt}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 58vw"
              className="object-cover"
            />
          </div>

          {/* Single hairline-divided spec strip (no 4 separate cards) */}
          <dl className="grid grid-cols-2 divide-y divide-border border-y border-border sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            {specs.map((spec) => (
              <div key={spec.label} className="py-4 sm:px-5 first:sm:pl-0 last:sm:pr-0">
                <dt className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                  {spec.label}
                </dt>
                <dd className="mt-1 text-sm font-semibold capitalize text-foreground">
                  {spec.value}
                </dd>
              </div>
            ))}
          </dl>

          {vehicle.description ? (
            <section className="space-y-3">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
                Overview
              </h2>
              <p className="max-w-2xl text-base leading-7 text-foreground/85">
                {vehicle.description}
              </p>
            </section>
          ) : null}

          {vehicle.features.length > 0 ? (
            <section className="border-t border-border pt-8">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
                Included With Every Hire
              </h2>
              <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                {vehicle.features.map((feature) => (
                  <li key={feature} className="flex items-center gap-2.5 text-sm text-foreground">
                    <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        {/* Right: Calm sticky reservation panel */}
        <aside className="lg:col-span-5">
          <div className="sticky top-28 rounded-[26px] bg-white/88 p-7 ring-1 ring-black/[0.08] shadow-[0_18px_48px_rgb(11,21,38,0.06)] backdrop-blur-xl sm:p-8">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
              {VEHICLE_CATEGORY_LABELS[vehicle.category]} ·{" "}
              {VEHICLE_DRIVER_MODE_LABELS[vehicle.driverMode]}
            </p>

            <h1 className="mt-2 font-display text-3xl font-normal leading-[1.1] tracking-[-0.02em] text-[#1f2b4d] sm:text-4xl">
              {vehicle.name}
            </h1>

            <div className="mt-6 border-y border-border py-5">
              <p className="text-sm text-muted-foreground">Starting from</p>
              <p className="mt-1 flex items-baseline gap-2">
                <span className="font-display text-4xl font-medium tabular-nums tracking-tight text-[#1f2b4d]">
                  {formatAud(vehicle.dailyPriceCents)}
                </span>
                <span className="text-sm text-muted-foreground">/ 24-hour day</span>
              </p>
              {vehicle.holidayPriceCents !== null ? (
                <p className="mt-2 text-sm text-muted-foreground tabular-nums">
                  {formatAud(vehicle.holidayPriceCents)} per day on holidays and in peak season
                </p>
              ) : null}
            </div>

            <dl className="mt-5 divide-y divide-border/70 text-sm">
              <div className="flex items-center justify-between py-3">
                <dt className="text-muted-foreground">Driving option</dt>
                <dd className="font-medium text-foreground">
                  {VEHICLE_DRIVER_MODE_DETAILS[vehicle.driverMode]}
                </dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="text-muted-foreground">Free cancellation</dt>
                <dd className="font-medium text-foreground">
                  Up to {settings.freeCancellationHours}h before pickup (NPT)
                </dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="text-muted-foreground">Outside-valley highway</dt>
                <dd className="font-medium text-foreground">
                  +{settings.outsideValleySurchargePercent}% allowance
                </dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="text-muted-foreground">Booking process</dt>
                <dd className="font-medium text-foreground">
                  Enquiry &amp; availability confirmation
                </dd>
              </div>
            </dl>

            <div className="mt-7 space-y-3">
              <Button
                asChild
                size="lg"
                className="h-12 w-full rounded-full bg-[#3d8fce] text-sm font-semibold hover:bg-[#337db8] active:scale-[0.98]"
              >
                <Link
                  href={
                    vehicle.driverMode === "self_drive"
                      ? `/book?service=rental&vehicle=${vehicle.slug}&driverOption=self_drive`
                      : `/book?service=rental&vehicle=${vehicle.slug}`
                  }
                >
                  Enquire About {vehicle.name}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <p className="text-center text-xs text-muted-foreground">
                No payment required today ·{" "}
                <Link
                  href="/airport-transfer"
                  className="font-medium text-foreground underline underline-offset-4 transition-colors hover:text-primary"
                >
                  Need a fixed-price airport transfer?
                </Link>
              </p>
            </div>
          </div>
        </aside>
      </div>

      {/* Related vehicles */}
      {related.length > 0 ? (
        <section className="mt-20 border-t border-border pt-14">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">
                More Options
              </p>
              <h2 className="mt-1.5 font-display text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
                Other vehicles in the fleet
              </h2>
            </div>
            <Link
              href="/vehicles"
              className="text-sm font-semibold text-foreground transition-colors hover:text-primary"
            >
              View all →
            </Link>
          </div>
          <div className="mt-8 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <VehicleCard key={item.id} vehicle={item} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
