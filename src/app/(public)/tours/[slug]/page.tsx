import { ArrowLeft, ArrowRight, Check, X } from "lucide-react";
import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLdScript } from "@/components/public/json-ld-script";
import { Button } from "@/components/ui/button";
import { publicEnv } from "@/config/public-env";
import { VEHICLE_CATEGORY_LABELS } from "@/lib/constants";
import { formatAud } from "@/lib/formatters";
import { buildTourProductJsonLd } from "@/lib/json-ld";
import { getTourBySlug, listTours } from "@/server/services/catalog.service";
import { getSiteSettings } from "@/server/services/cms.service";
import { slugParamSchema } from "@/server/validators/catalog";

export async function generateStaticParams() {
  const tours = await listTours();
  if (tours.length === 0) {
    // Cache Components requires at least one static variant to validate against;
    // this never matches slugParamSchema, so it short-circuits to notFound() below.
    return [{ slug: "__placeholder__" }];
  }
  return tours.map((t) => ({ slug: t.slug }));
}

async function getCachedTourDetail(slug: string) {
  "use cache";
  cacheTag("tours", `tour:${slug}`, "site-settings");
  cacheLife("minutes");
  const [tour, settings] = await Promise.all([getTourBySlug(slug), getSiteSettings()]);
  return { tour, settings };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const parsed = slugParamSchema.safeParse(slug);
  if (!parsed.success) return { title: "Tour Not Found" };

  const { tour } = await getCachedTourDetail(parsed.data);
  if (!tour) return { title: "Tour Not Found" };

  return {
    title: `${tour.title} (${tour.durationDays} Days)`,
    description: tour.summary,
  };
}

export default async function TourDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const parsed = slugParamSchema.safeParse(slug);
  if (!parsed.success) notFound();

  const { tour, settings } = await getCachedTourDetail(parsed.data);
  if (!tour) notFound();

  const fallbackImg = tour.slug.includes("mustang")
    ? "/images/editorial/tour-mustang.jpg"
    : tour.slug.includes("pokhara")
      ? "/images/editorial/hero-himalaya-road.jpg"
      : "/images/editorial/fleet-sedan-valley.jpg";

  const cover = tour.images[0]?.url.startsWith("/images/editorial/")
    ? tour.images[0]
    : { url: fallbackImg, alt: tour.title };

  const jsonLd = buildTourProductJsonLd({
    appUrl: publicEnv.NEXT_PUBLIC_APP_URL,
    slug: tour.slug,
    title: tour.title,
    summary: tour.summary,
    imageUrl: cover.url,
    basePriceCents: tour.basePriceCents,
    durationDays: tour.durationDays,
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <JsonLdScript data={jsonLd} />

      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-muted-foreground">
        <Link
          href="/tours"
          className="inline-flex items-center gap-1.5 font-medium transition-colors duration-150 hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Tours
        </Link>
        <span aria-hidden="true">/</span>
        <span>{tour.durationDays} Days</span>
      </nav>

      <div className="mt-8 grid gap-12 lg:grid-cols-12 lg:items-start">
        <div className="space-y-10 lg:col-span-7">
          <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-secondary ring-1 ring-black/[0.06]">
            <Image
              src={cover.url}
              alt={cover.alt}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 58vw"
              className="object-cover"
            />
          </div>

          <section className="space-y-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
              The Journey
            </h2>
            <p className="max-w-2xl text-base leading-7 text-foreground/85">{tour.description}</p>
          </section>

          {/* Hairline editorial day-by-day itinerary */}
          <section aria-labelledby="itinerary-heading" className="border-t border-border pt-8">
            <h2
              id="itinerary-heading"
              className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary"
            >
              Day-by-Day Itinerary
            </h2>
            <ol className="mt-6 divide-y divide-border">
              {tour.itinerary.map((day) => (
                <li key={day.day} className="grid gap-2 py-5 sm:grid-cols-12 sm:gap-6">
                  <div className="sm:col-span-3">
                    <p className="font-display text-lg font-semibold text-primary">Day {day.day}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {[day.distanceKm ? `~${day.distanceKm} km` : null, day.overnight]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <div className="sm:col-span-9">
                    <h3 className="text-base font-semibold text-foreground">{day.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                      {day.description}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {/* Optional Add-ons */}
          {tour.addons && tour.addons.length > 0 ? (
            <section aria-labelledby="addons-heading" className="border-t border-border pt-8">
              <h2
                id="addons-heading"
                className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary"
              >
                Optional Add-ons
              </h2>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Customize your trip by adding any of these extras during checkout.
              </p>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {tour.addons.map((addon) => (
                  <li
                    key={addon.name}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm"
                  >
                    <span className="font-medium text-foreground">{addon.name}</span>
                    <span className="shrink-0 font-semibold text-primary tabular-nums">
                      +{formatAud(addon.priceCents)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {/* Included / Excluded */}
          <div className="grid gap-8 border-t border-border pt-8 sm:grid-cols-2">
            <div>
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
                Included
              </h2>
              <ul className="mt-4 space-y-2.5 text-sm text-foreground">
                {tour.inclusions.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                Not Included
              </h2>
              <ul className="mt-4 space-y-2.5 text-sm text-muted-foreground">
                {tour.exclusions.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <X className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <aside className="lg:col-span-5">
          <div className="sticky top-28 rounded-[26px] bg-white/88 p-7 ring-1 ring-black/[0.08] shadow-[0_18px_48px_rgb(11,21,38,0.06)] backdrop-blur-xl sm:p-8">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
              {tour.durationDays} Days · {VEHICLE_CATEGORY_LABELS[tour.vehicleType]}
            </p>
            <h1 className="mt-2 font-display text-3xl font-normal leading-[1.1] tracking-[-0.02em] text-[#1f2b4d] sm:text-4xl">
              {tour.title}
            </h1>

            <div className="mt-6 border-y border-border py-5">
              <p className="text-sm text-muted-foreground">Starting from</p>
              <p className="mt-1 flex items-baseline gap-2">
                <span className="font-display text-4xl font-medium tabular-nums tracking-tight text-[#1f2b4d]">
                  {formatAud(tour.basePriceCents)}
                </span>
                <span className="text-sm text-muted-foreground">per private group</span>
              </p>
              {tour.holidayPriceCents !== null ? (
                <p className="mt-2 text-sm text-muted-foreground tabular-nums">
                  {formatAud(tour.holidayPriceCents)} when starting on a holiday or in peak season
                </p>
              ) : null}
            </div>

            <dl className="mt-5 divide-y divide-border/70 text-sm">
              <div className="flex items-center justify-between py-3">
                <dt className="text-muted-foreground">Group capacity</dt>
                <dd className="font-medium text-foreground">Up to {tour.maxPassengers} guests</dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="text-muted-foreground">Vehicle &amp; driver</dt>
                <dd className="font-medium text-foreground">Private throughout</dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="text-muted-foreground">Cancellation</dt>
                <dd className="font-medium text-foreground">
                  {tour.requiresQuote
                    ? "Confirmed with permit quote"
                    : `Free up to ${settings.freeCancellationHours}h before start`}
                </dd>
              </div>
            </dl>

            <div className="mt-7">
              <Button
                asChild
                size="lg"
                className="h-12 w-full rounded-full bg-[#3d8fce] text-sm font-semibold hover:bg-[#337db8] active:scale-[0.98]"
              >
                <Link
                  href={
                    tour.requiresQuote
                      ? `/book?service=custom&tour=${tour.slug}`
                      : `/book?service=tour&tour=${tour.slug}`
                  }
                >
                  {tour.requiresQuote ? "Request Custom Quote" : "Book This Tour"}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
