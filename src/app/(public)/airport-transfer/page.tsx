import { Clock, PlaneLanding, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { cacheLife, cacheTag } from "next/cache";
import Image from "next/image";
import { PublicClosingCta } from "@/components/public/public-closing-cta";
import {
  type GroupedCorridor,
  TransferHeroCalculator,
  TransfersExplorer,
} from "@/components/public/transfers-explorer";
import { VEHICLE_CATEGORY_LABELS } from "@/lib/constants";
import { formatDurationMinutes } from "@/lib/formatters";
import { listTransferCatalog } from "@/server/services/catalog.service";
import { getSiteSettings } from "@/server/services/cms.service";

export const metadata: Metadata = {
  title: "Nepal Airport Transfers (KTM, Pokhara & Bhairahawa)",
  description:
    "Fixed-rate private airport pickups and drop-offs across Kathmandu, Pokhara, and Bhairahawa. Flight monitoring, 60 min free waiting, and AUD Stripe checkout.",
};

async function getCachedTransferData() {
  "use cache";
  cacheTag("transfers", "site-settings");
  cacheLife("minutes");
  const [catalog, settings] = await Promise.all([listTransferCatalog(), getSiteSettings()]);
  return { catalog, settings };
}

function getDestinationVisual(destName: string, airportCode: string): { img: string; note: string } {
  const d = destName.toLowerCase();
  if (airportCode === "PKR" || d.includes("pokhara") || d.includes("lakeside")) {
    return {
      img: "/assets/img/editorial-hero-himalaya-road.jpg",
      note: "Direct lakeside hotel drop-off · Tolls & 60 min waiting included",
    };
  }
  if (d.includes("boudha")) {
    return {
      img: "/assets/img/photo-f103068772-960.jpg",
      note: "Meet-and-greet outside arrivals · Direct to Boudhanath area",
    };
  }
  if (d.includes("patan") || d.includes("lalitpur")) {
    return {
      img: "/assets/img/editorial-fleet-executive.jpg",
      note: "Private chauffeur to Patan & Lalitpur · Live flight tracking",
    };
  }
  if (d.includes("nagarkot")) {
    return {
      img: "/images/editorial/fleet-4wd.jpg",
      note: "High-clearance scenic climb to Nagarkot ridge · Fixed AUD rate",
    };
  }
  return {
    img: "/images/editorial/fleet-sedan-valley.jpg",
    note: "Private door-to-door pickup · 60 min free arrival wait",
  };
}

export default async function AirportTransferPage() {
  const { catalog, settings } = await getCachedTransferData();

  // Deduplicate rates by (airportSlug + destinationSlug) so each destination appears once
  // with interactive vehicle class options inside the configurator.
  const corridorMap = new Map<string, GroupedCorridor>();
  for (const rate of catalog.rates) {
    const key = `${rate.airportSlug}__${rate.destinationSlug}`;
    const existing = corridorMap.get(key);
    const option = {
      id: rate.id,
      vehicleCategory: rate.vehicleCategory,
      vehicleLabel: VEHICLE_CATEGORY_LABELS[rate.vehicleCategory],
      priceCents: rate.priceCents,
    };

    if (existing) {
      existing.options.push(option);
      existing.minPriceCents = Math.min(existing.minPriceCents, rate.priceCents);
    } else {
      const { img, note } = getDestinationVisual(rate.destinationName, rate.airportCode);
      corridorMap.set(key, {
        key,
        airportCode: rate.airportCode,
        airportName: rate.airportName,
        airportSlug: rate.airportSlug,
        destinationName: rate.destinationName,
        destinationSlug: rate.destinationSlug,
        durationLabel: `about ${formatDurationMinutes(rate.estimatedDurationMinutes)}`,
        minPriceCents: rate.priceCents,
        img,
        alt: `${rate.airportCode} to ${rate.destinationName} private transfer`,
        note,
        options: [option],
      });
    }
  }

  const corridors = Array.from(corridorMap.values()).map((c) => ({
    ...c,
    options: [...c.options].sort((a, b) => a.priceCents - b.priceCents),
  }));

  return (
    <div className="bg-white">
      {/* Dark-alpine hero with live interactive fare calculator above the fold */}
      <section className="relative overflow-hidden bg-[#0b1526] text-white">
        <Image
          src="/images/editorial/fleet-sedan-valley.jpg"
          alt="Private airport transfer sedan ready in Kathmandu Valley"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center opacity-40"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0b1526]/95 via-[#0b1526]/82 to-[#0b1526]/65"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#0b1526] via-transparent to-transparent"
        />

        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
            <div className="space-y-5 lg:col-span-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#7cc0f5]">
                Fixed-Rate Corridors · 24/7 Same Price
              </p>
              <h1 className="font-display text-4xl font-normal leading-[1.04] tracking-[-0.025em] text-white sm:text-6xl">
                Private airport transfers in Nepal
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-white/75 sm:text-lg">
                Step outside Tribhuvan (KTM), Pokhara (PKR), or Bhairahawa (BWA) to a vetted local
                driver holding your name. Zero negotiation, fixed AUD fares.
              </p>

              <div className="flex flex-wrap gap-x-6 gap-y-2.5 pt-2 text-xs font-medium text-white/85">
                <span className="inline-flex items-center gap-2">
                  <PlaneLanding className="h-4 w-4 text-[#7cc0f5]" aria-hidden="true" />
                  Live flight tracking
                </span>
                <span className="inline-flex items-center gap-2">
                  <Clock className="h-4 w-4 text-[#7cc0f5]" aria-hidden="true" />
                  60 min free arrival wait
                </span>
                <span className="inline-flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#7cc0f5]" aria-hidden="true" />
                  Free 24h cancellation
                </span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <TransferHeroCalculator
                corridors={corridors}
                roundTripDiscountPercent={settings.roundTripDiscountPercent}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Deduplicated corridor directory + sticky interactive boarding pass */}
      <TransfersExplorer
        corridors={corridors}
        roundTripDiscountPercent={settings.roundTripDiscountPercent}
      />

      {/* How arrival pickup works — 3-step editorial strip */}
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-4 sm:px-6 lg:px-8">
        <div className="border-t border-black/[0.07] pt-14">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#3d8fce]">
            Arrival Experience
          </p>
          <h2 className="mt-1.5 font-display text-3xl font-normal tracking-[-0.02em] text-[#0b1526]">
            From touchdown to your hotel door
          </h2>

          <ol className="mt-8 grid gap-8 sm:grid-cols-3">
            <li className="space-y-2">
              <span className="font-mono text-xs font-semibold text-[#3d8fce]">01</span>
              <h3 className="text-base font-semibold text-[#0b1526]">Flight tracked in real time</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Add your flight number at checkout. If your flight lands early or faces a delay,
                your driver’s arrival time shifts automatically.
              </p>
            </li>
            <li className="space-y-2">
              <span className="font-mono text-xs font-semibold text-[#3d8fce]">02</span>
              <h3 className="text-base font-semibold text-[#0b1526]">
                Meet outside arrivals (60 min wait)
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Take your time through visa-on-arrival and baggage claim. Your driver waits outside
                the terminal with a printed nameboard and WhatsApp contact.
              </p>
            </li>
            <li className="space-y-2">
              <span className="font-mono text-xs font-semibold text-[#3d8fce]">03</span>
              <h3 className="text-base font-semibold text-[#0b1526]">Fixed-rate door-to-door</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Airport parking, tolls, and night arrivals are already included in your AUD Stripe
                receipt — nothing extra to pay in cash.
              </p>
            </li>
          </ol>
        </div>
      </section>

      <PublicClosingCta
        eyebrow="One-Way & City Transfers"
        heading="Need a one-way or inter-city transfer?"
        body="Book fixed-price one-way transfers between Kathmandu, Nagarkot, Pokhara, Chitwan, and Lumbini — or request a custom route to any address in Nepal."
        primaryHref="/book?service=city_transfer"
        primaryLabel="Book city / one-way transfer"
        secondaryHref="/flight-inquiry"
        secondaryLabel="Airplane ticket enquiry"
      />
    </div>
  );
}
