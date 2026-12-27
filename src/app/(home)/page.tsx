import type { Metadata } from "next";
import Link from "next/link";
import { cacheLife, cacheTag } from "next/cache";
import { Suspense } from "react";
import { HomeBookingWidget } from "@/components/home-booking-widget";
import { HomeFaqAccordion, type HomeFaqItem } from "@/components/home-faq-accordion";
import { HomeFleetCarousel, type FleetCarouselItem } from "@/components/home-fleet-carousel";
import { HeroAtmosphere } from "@/components/home-hero-atmosphere";
import { HeroTourCard, type HeroTourSlide } from "@/components/home-hero-card";
import { HomeKitBoot } from "@/components/home-kit-boot";
import {
  HomeTransfersShowcase,
  type TransferShowcaseRate,
} from "@/components/home-transfers-showcase";
import { BackToTop } from "@/components/motion/back-to-top";
import { HomeMotion } from "@/components/motion/home-motion";
import { Marquee } from "@/components/motion/marquee";
import { SplitReveal } from "@/components/motion/split-reveal";
import { InlineText } from "@/components/public/inline-text";
import { JsonLdScript } from "@/components/public/json-ld-script";
import { publicEnv } from "@/config/public-env";
import { VEHICLE_CATEGORY_LABELS } from "@/lib/constants";
import { formatAud, formatDurationMinutes } from "@/lib/formatters";
import { buildLocalBusinessJsonLd } from "@/lib/json-ld";
import { fillSectionTokens } from "@/lib/site-content/fields";
import { type SiteContentKey, srcSetFor } from "@/lib/site-content/sections";
import { DEFAULT_CAROUSEL_PRICE_NOTE } from "@/lib/fleet-carousel";
import { listPublishedCarouselItems } from "@/server/services/carousel.service";
import { listTours, listTransferCatalog, listVehicles } from "@/server/services/catalog.service";
import {
  getSiteSettings,
  listPublishedFaqs,
  listPublishedGuides,
} from "@/server/services/cms.service";
import { getPageContent, getSiteContentWithTokens } from "@/server/services/site-content.service";

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getPageContent("home.seo");
  return {
    title: seo.metaTitle,
    description: seo.metaDescription,
    openGraph: { title: seo.metaTitle, description: seo.metaDescription },
    twitter: { title: seo.metaTitle, description: seo.metaDescription },
  };
}

async function getHomeData() {
  "use cache";
  cacheTag("vehicles", "tours", "transfers", "faqs", "guides", "site-settings", "carousel");
  cacheLife("minutes");

  const [vehicles, carouselItems, tours, transfers, faqs, guides, settings] = await Promise.all([
    listVehicles({ sort: "featured" }),
    listPublishedCarouselItems(),
    listTours(),
    listTransferCatalog(),
    listPublishedFaqs(),
    listPublishedGuides(),
    getSiteSettings(),
  ]);

  const seenDestinations = new Set<string>();
  const featuredRates = transfers.rates
    .filter((rate) => {
      const key = `${rate.airportCode}-${rate.destinationSlug}`;
      if (seenDestinations.has(key)) return false;
      seenDestinations.add(key);
      return true;
    })
    .slice(0, 4);

  return {
    vehicles,
    carouselItems,
    tours: tours.slice(0, 3),
    airports: transfers.airports.map((a) => ({
      slug: a.slug,
      name: a.name,
      airportCode: a.airportCode,
    })),
    areas: transfers.areas.map((a) => ({
      slug: a.slug,
      name: a.name,
      airportCode: a.airportCode,
    })),
    featuredRates,
    lowestTransferCents:
      transfers.rates.length > 0
        ? Math.min(...transfers.rates.map((r) => r.priceCents))
        : 3000,
    faqs: faqs.slice(0, 5),
    guides: guides.slice(0, 2),
    settings,
    copyrightYear: new Date().getFullYear(),
  };
}

const TOUR_MEDIA: Record<
  string,
  {
    title: string;
    src: string;
    srcSet?: string;
    alt: string;
    source: "client" | "stand-in";
    summary: string;
  }
> = {
  "pokhara-annapurna-foothills-5-day": {
    title: "Pokhara and Annapurna 5-day 4WD tour",
    src: "/assets/img/photo-f78726096.jpg",
    srcSet:
      "/assets/img/photo-f78726096-500.jpg 500w, /assets/img/photo-f78726096-960.jpg 960w, /assets/img/photo-f78726096.jpg 1280w",
    alt: "Wooden boats on Phewa Lake in Pokhara under golden sunset light and silhouetted foothills",
    source: "stand-in",
    summary: "Kathmandu to Bandipur, Pokhara lakeside, and Sarangkot sunrise ridge in a private 4WD.",
  },
  "upper-mustang-highland-overland-8-day": {
    title: "Upper Mustang 8-day highland 4WD tour",
    src: "/assets/img/editorial-tour-mustang.jpg",
    srcSet:
      "/assets/img/editorial-tour-mustang-500.jpg 500w, /assets/img/editorial-tour-mustang.jpg 960w",
    alt: "Winding ochre canyon track in Upper Mustang lined with prayer flags below snow peaks",
    source: "client",
    summary: "Kali Gandaki gorge overland route to Lo Manthang with restricted-area permit support.",
  },
  "valley-nagarkot-chitwan-4-day": {
    title: "Kathmandu Valley and Chitwan 4-day tour",
    src: "/assets/img/photo-f59403625.jpg",
    srcSet:
      "/assets/img/photo-f59403625-500.jpg 500w, /assets/img/photo-f59403625-960.jpg 960w, /assets/img/photo-f59403625.jpg 1280w",
    alt: "Morning mist drifting across the Rapti River in Chitwan at first light",
    source: "stand-in",
    summary: "Bhaktapur heritage squares, Nagarkot Himalayan ridge, and lowland Chitwan national park.",
  },
};

type HomeTour = {
  slug: string;
  title: string;
  summary: string;
  images: { url: string; alt: string }[];
};

/** Built-in editorial art per tour, replaced by a photo uploaded in Admin → Tour Packages. */
function tourMedia(tour: HomeTour) {
  const fallback = TOUR_MEDIA[tour.slug] ?? {
    title: tour.title,
    src: "/assets/img/editorial-tour-mustang.jpg",
    alt: tour.title,
    source: "client" as const,
    summary: tour.summary,
  };
  const uploaded = tour.images[0];
  if (uploaded?.url.startsWith("/uploads/")) {
    return {
      ...fallback,
      src: uploaded.url,
      srcSet: undefined,
      alt: uploaded.alt || tour.title,
      source: "client" as const,
    };
  }
  return fallback;
}

const FAQ_HEADING_BY_CATEGORY: Record<string, string> = {
  rentals: "Driver-included Nepal vehicles",
  airport_transfer: "Flight delays at Kathmandu airport",
  general: "Booking from Australia for family in Nepal",
};

function formatFaqHeading(question: string, category: string): string {
  const lower = question.toLowerCase();
  if (lower.includes("currency")) return "AUD pricing and Stripe payments";
  if (lower.includes("cancellation")) return "Booking cancellation and 24-hour refunds";
  return FAQ_HEADING_BY_CATEGORY[category] ?? question;
}

function ArrowIcon() {
  return (
    <svg className="m-arrow" viewBox="0 0 12 12" aria-hidden="true">
      <path className="m-arrow__stem" d="M1 6h8" />
      <path className="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5" />
    </svg>
  );
}

function RollText({ children }: { children: string }) {
  return (
    <span className="hw-roll">
      <span>{children}</span>
      <span aria-hidden="true">{children}</span>
    </span>
  );
}

export default async function HomePage() {
  const {
    vehicles,
    carouselItems,
    tours,
    airports,
    areas,
    featuredRates,
    lowestTransferCents,
    faqs,
    guides,
    settings,
    copyrightYear,
  } = await getHomeData();
  const { content, tokens } = await getSiteContentWithTokens();
  const liveTokens = {
    ...tokens,
    vehicleCount: vehicles.length,
    lowestTransfer: formatAud(lowestTransferCents),
  };
  const cms = <K extends SiteContentKey>(key: K) => fillSectionTokens(content[key], liveTokens);
  const hero = cms("home.hero");
  const fleetHead = cms("home.fleet");
  const statement = cms("home.statement");
  const toursHead = cms("home.tours");
  const transfersHead = cms("home.transfers");
  const journalHead = cms("home.journal");
  const faqHead = cms("home.faq");
  const how = cms("home.how");
  const closing = cms("home.closing");
  const footer = cms("global.footer");

  const minByCategories = (cats: string[], fallbackCents: number) => {
    const matched = vehicles.filter((v) => cats.includes(v.category));
    return matched.length > 0
      ? Math.min(...matched.map((v) => v.dailyPriceCents))
      : fallbackCents;
  };

  const countByCategories = (cats: string[]) =>
    vehicles.filter((v) => cats.includes(v.category)).length;

  // Built-in vehicle classes, shown until staff publish slides in Admin > Homepage Carousel.
  const classLinks = {
    priceNote: DEFAULT_CAROUSEL_PRICE_NOTE,
    bookLabel: "Book this class",
    moreLabel: "View vehicles",
  };
  const defaultFleetClasses: FleetCarouselItem[] = [
    {
      key: "valley",
      index: "01",
      shortName: "City Sedan & EV",
      name: "City sedan and electric SUV",
      specs: `${countByCategories(["sedan_suv", "ev"]) || 4} vehicles · 1–5 guests`,
      detail: "Quiet air-conditioned sedans and electric SUVs for Kathmandu, Patan, and Bhaktapur.",
      price: `from ${formatAud(minByCategories(["sedan_suv", "ev"], 6500))} / day`,
      href: "/vehicles?category=sedan_suv",
      bookHref: "/book?service=vehicle_rental&category=sedan_suv",
      img: "/assets/img/fleet-cutout-sedan.webp",
      alt: "Silver compact crossover SUV three-quarter studio view",
      highlights: ["1–5 passengers", "Kathmandu Valley", "Licensed local driver"],
      ...classLinks,
    },
    {
      key: "mountain",
      index: "02",
      shortName: "Mountain 4WD",
      name: "Mountain 4WD utility and cruiser",
      specs: `${countByCategories(["jeep_4wd"]) || 3} vehicles · up to 7 guests`,
      detail: "High-clearance diesel 4WDs built for Pokhara highways, Annapurna foothills, and Mustang passes.",
      price: `from ${formatAud(minByCategories(["jeep_4wd"], 12500))} / day`,
      href: "/vehicles?category=jeep_4wd",
      bookHref: "/book?service=vehicle_rental&category=jeep_4wd",
      img: "/assets/img/fleet-cutout-4wd.webp",
      alt: "Dark metallic mountain 4WD expedition SUV three-quarter studio view",
      highlights: ["Up to 7 guests", "High-clearance 4WD", "Mustang & Pokhara ready"],
      ...classLinks,
    },
    {
      key: "group",
      index: "03",
      shortName: "Touring Van",
      name: "Touring Hiace van and coaster minibus",
      specs: `${countByCategories(["van", "bus"]) || 2} vehicles · 14–26 guests`,
      detail: "Spacious touring vans and minibuses with luggage space for trekking groups and extended families.",
      price: `from ${formatAud(minByCategories(["van", "bus"], 16500))} / day`,
      href: "/vehicles?category=van",
      bookHref: "/book?service=vehicle_rental&category=van",
      img: "/assets/img/fleet-cutout-van.webp",
      alt: "White 14-seat touring passenger van three-quarter studio view",
      highlights: ["14–26 passengers", "Generous luggage bay", "Group & family touring"],
      ...classLinks,
    },
    {
      key: "executive",
      index: "04",
      shortName: "Executive Hybrid",
      name: "Executive hybrid SUV",
      specs: `${countByCategories(["luxury"]) || 1} vehicle · 4 guests`,
      detail: "Flagship four-seat hybrid cabin with onboard Wi-Fi and a formal English-speaking Kathmandu driver.",
      price: `from ${formatAud(minByCategories(["luxury"], 32000))} / day`,
      href: "/vehicles?category=luxury",
      bookHref: "/book?service=vehicle_rental&category=luxury",
      img: "/assets/img/fleet-cutout-executive.webp",
      alt: "Deep obsidian luxury executive hybrid SUV three-quarter studio view",
      highlights: ["4 executive seats", "Onboard Wi-Fi", "Formal English driver"],
      ...classLinks,
    },
  ];
  const fleetSlides = carouselItems.length > 0 ? carouselItems : defaultFleetClasses;

  const jsonLd = buildLocalBusinessJsonLd({
    appUrl: publicEnv.NEXT_PUBLIC_APP_URL,
    contactEmail: settings.contactEmail,
    contactPhone: settings.contactPhone,
    businessAddress: settings.businessAddress,
  });

  const TOUR_REGIONS: Record<string, string> = {
    "pokhara-annapurna-foothills-5-day": "Pokhara & Annapurna, Nepal",
    "upper-mustang-highland-overland-8-day": "Upper Mustang, Nepal",
    "valley-nagarkot-chitwan-4-day": "Kathmandu & Chitwan, Nepal",
  };

  const heroTourSlides: HeroTourSlide[] = tours.map((tour) => {
    const media = tourMedia(tour);
    return {
      slug: tour.slug,
      title: media.title,
      region: TOUR_REGIONS[tour.slug] ?? "Himalayan Overland, Nepal",
      durationLabel: `${tour.durationDays} days · up to ${tour.maxPassengers} guests`,
      priceLabel: `From ${formatAud(tour.basePriceCents)}`,
      summary: media.summary,
      img: media.src,
      alt: media.alt,
    };
  });

  const transferRatesShowcase: TransferShowcaseRate[] = featuredRates.map((rate) => {
    const destLower = rate.destinationName.toLowerCase();
    const isPokhara = rate.airportCode === "PKR" || destLower.includes("pokhara");
    const isBoudha = destLower.includes("boudha");
    const isPatan = destLower.includes("patan") || destLower.includes("lalitpur");
    const media = isPokhara
      ? {
          img: "/assets/img/photo-f78726096.jpg",
          alt: "Wooden boats on Phewa Lake in Pokhara at golden sunset",
          note: "Direct lakeside hotel drop-off",
        }
      : isBoudha
        ? {
            img: "/assets/img/photo-f103068772-960.jpg",
            alt: "Whitewashed dome and gilded spire of Boudhanath Stupa with prayer flags in Kathmandu",
            note: "Meet-and-greet at KTM Arrivals",
          }
        : isPatan
          ? {
              img: "/assets/img/editorial-fleet-executive.jpg",
              alt: "Private SUV parked in a traditional brick boutique courtyard in Kathmandu Valley",
              note: "Private sedan or SUV to Patan",
            }
          : {
              img: "/assets/img/editorial-fleet-sedan-valley.jpg",
              alt: "Silver crossover SUV parked in a traditional Newari brick courtyard in Kathmandu",
              note: "Door-to-door Thamel hotel transfer",
            };

    return {
      id: rate.id,
      airportCode: rate.airportCode,
      destinationName: rate.destinationName,
      vehicleLabel: VEHICLE_CATEGORY_LABELS[rate.vehicleCategory],
      durationLabel: `about ${formatDurationMinutes(rate.estimatedDurationMinutes)}`,
      priceLabel: `From ${formatAud(rate.priceCents)}`,
      bookHref: `/book?service=airport_transfer&direction=arrival&airport=${rate.airportSlug}&destination=${rate.destinationSlug}&category=${rate.vehicleCategory}`,
      img: media.img,
      alt: media.alt,
      note: media.note,
    };
  });

  return (
    <>
      <JsonLdScript data={jsonLd} />

      <header className="nav nav--split nav--over-hero">
        <div className="wrap nav__bar">
          <a className="skip-link" href="#top">
            Skip to content
          </a>
          <Link className="nav__logo" href="/" aria-label="Himalaya Wheels — Home">
            <img
              src="/images/logo.png"
              alt="Himalaya Wheels"
              width={89}
              height={48}
              decoding="async"
            />
          </Link>
          <nav className="nav__links" aria-label="Main">
            <div className="nav__item">
              <Link className="nav__link" href="/vehicles">
                Vehicles{" "}
                <svg className="chev" viewBox="0 0 12 12" aria-hidden="true">
                  <path
                    d="M3 4.5l3 3 3-3"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </Link>
              <div className="nav__menu">
                <div className="wrap grid">
                  <div className="menu-col span-4">
                    <p className="t-label">Vehicle hire</p>
                    <Link href="/vehicles">
                      All {vehicles.length} vehicles
                      <span>Sedans, 4WDs, vans, and minibuses</span>
                    </Link>
                    <Link href="/vehicles?category=jeep_4wd">
                      Mountain 4WD fleet
                      <span>High-clearance diesel for passes</span>
                    </Link>
                    <Link href="/vehicles?category=ev">
                      Valley electric SUV
                      <span>Kathmandu, Patan, and Bhaktapur</span>
                    </Link>
                  </div>
                  <div className="menu-col span-4">
                    <p className="t-label">Fixed corridors</p>
                    <Link href="/airport-transfer">
                      Airport transfers
                      <span>KTM, PKR, and BWA fixed AUD rates</span>
                    </Link>
                    <Link href="/tours">
                      Multi-day overland tours
                      <span>Pokhara, Chitwan, and Upper Mustang</span>
                    </Link>
                    <Link href="/flight-inquiry">
                      Nepal flight inquiry
                      <span>Domestic flights alongside road legs</span>
                    </Link>
                  </div>
                  <div className="menu-col span-4">
                    <p className="t-label">Planning</p>
                    <Link href="/travel-guide">
                      Nepal travel guide
                      <span>Road advice and KTM arrival notes</span>
                    </Link>
                    <Link href="/cancellation-policy">
                      Cancellation terms
                      <span>Full refund 24h before NPT pickup</span>
                    </Link>
                    <Link href="/contact">
                      Contact dispatch
                      <span>Family bookings from Australia</span>
                    </Link>
                  </div>
                </div>
              </div>
            </div>
            <div className="nav__item">
              <Link className="nav__link" href="/tours">
                <RollText>Tours</RollText>
              </Link>
            </div>
            <div className="nav__item">
              <Link className="nav__link" href="/airport-transfer">
                <RollText>Transfers</RollText>
              </Link>
            </div>
            <div className="nav__item">
              <Link className="nav__link" href="/travel-guide">
                <RollText>Guides</RollText>
              </Link>
            </div>
            <div className="nav__item">
              <Link className="nav__link" href="/faq">
                <RollText>FAQ</RollText>
              </Link>
            </div>
            <div className="nav__item">
              <Link className="nav__link" href="/contact">
                <RollText>Contact</RollText>
              </Link>
            </div>
          </nav>
          <div className="nav__actions">
            <Link className="nav__link" href="/account">
              <RollText>Account</RollText>
            </Link>
            <Link className="btn btn--primary" href="/book" data-magnetic="">
              Book a vehicle
            </Link>
          </div>
          <button
            className="nav__toggle"
            type="button"
            aria-expanded="false"
            aria-label="Menu"
          >
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              <path
                d="M2 5h14M2 13h14"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
      </header>

      <main id="top">
        {/* Screen 1: Full-bleed Himalayan scenic hero with frosted booking dock & route preview */}
        <section className="hero hw-hero" data-enter="off" aria-labelledby="hero-h">
          <HeroAtmosphere />

          <div className="hw-hero__pins">
            {hero.pins.map((pin, idx) => (
              <button
                key={pin}
                type="button"
                className={`hw-hero-pin ${idx === 0 ? "hw-hero-pin--peaks" : "hw-hero-pin--road"}`}
                aria-label={pin}
              >
                <span className="hw-hero-pin__dot" aria-hidden="true" />
                <span className="hw-hero-pin__label">{pin}</span>
              </button>
            ))}
          </div>

          <div className="wrap hw-hero__wrap">
            <div className="hw-hero__stage">
              <div className="hw-hero__copy">
                <h1 id="hero-h">
                  {hero.headingStart} <span className="hw-hero__accent">{hero.headingAccent}</span>
                  {hero.headingEnd ? ` ${hero.headingEnd}` : null}
                </h1>
                <p className="hero__lead hw-hero__lead">{hero.lead}</p>
                <div className="hw-hero__actions">
                  <div className="btn-row">
                    <a className="btn hw-hero__cta-primary" href={hero.primaryCta.href} data-magnetic="">
                      {hero.primaryCta.label}
                      <ArrowIcon />
                    </a>
                    <a className="btn hw-hero__cta-ghost" href={hero.secondaryCta.href}>
                      {hero.secondaryCta.label}
                    </a>
                  </div>
                  <p className="hw-hero__meta">
                    <span>{vehicles.length} vehicles</span>
                    <span aria-hidden="true">·</span>
                    <span>From {formatAud(lowestTransferCents)} transfers</span>
                    <span aria-hidden="true">·</span>
                    <span>{settings.freeCancellationHours}h free cancellation</span>
                  </p>
                </div>
              </div>

              <div className="hw-hero__aside">
                <HeroTourCard slides={heroTourSlides} />
              </div>
            </div>

            <div className="hw-hero__dock">
              <Suspense
                fallback={
                  <div className="hw-widget" aria-hidden="true">
                    <div className="hw-widget__body">
                      <div className="hw-widget__body-inner">
                        <div className="hw-widget__top">
                          <div className="hw-widget__tabs">
                            <span className="hw-widget__tab is-active">Vehicle Rental</span>
                            <span className="hw-widget__tab">Airport Transfer</span>
                            <span className="hw-widget__tab">Flight Inquiry</span>
                          </div>
                          <span className="hw-widget__meta">Driver included · AUD · Nepal Time</span>
                        </div>
                        <div className="hw-widget__grid" style={{ minHeight: "54px" }} />
                      </div>
                    </div>
                  </div>
                }
              >
                <HomeBookingWidget airports={airports} areas={areas} />
              </Suspense>
            </div>
          </div>
        </section>

        {/* Screen 2: Fixed-rate airport transfers */}
        <section className="section" id="transfers" aria-labelledby="transfers-h">
          <div className="wrap">
            <div className="section-head section-head--row">
              <div>
                <h2 id="transfers-h" data-reveal="lines">
                  {transfersHead.heading}
                </h2>
                <p data-reveal="fade">{transfersHead.lead}</p>
              </div>
              <Link className="link" href="/airport-transfer" data-reveal="fade">
                {transfersHead.linkLabel}
              </Link>
            </div>
            <HomeTransfersShowcase rates={transferRatesShowcase} />
          </div>
        </section>

        {content["home.marquee"].places.length > 0 ? (
          <Marquee items={content["home.marquee"].places} />
        ) : null}

        {/* Screen 3: Operating rule statement (GSAP scrubbed word highlight) */}
        <section
          className="section statement"
          id="promise"
          aria-label="Driver-included operating rule"
        >
          <div className="wrap">
            <p className="t-label" data-reveal="fade">
              {statement.label}
            </p>
            <p className="hw-statement__text">
              <InlineText text={statement.text} strongClassName="" linkClassName="link" />
            </p>
          </div>
        </section>

        {/* Screen 4: Multi-day overland tours (desktop pinned horizontal scroll + dynamic silhouette backdrop) */}
        <section className="section ground-inverse" id="tours" aria-labelledby="tours-h">
          <div className="hw-tours-bg" aria-hidden="true">
            {tours.map((tour, idx) => {
              const media = tourMedia(tour);
              return (
                <img
                  key={`bg-${tour.id}`}
                  src={media.src}
                  alt=""
                  width={960}
                  height={640}
                  loading="lazy"
                  decoding="async"
                  data-tour-bg={idx}
                  className={`hw-tours-bg__img${idx === 0 ? " is-active" : ""}`}
                />
              );
            })}
            <div className="hw-tours-bg__vignette" />
          </div>
          <div className="wrap">
            <div className="section-head section-head--row">
              <div>
                <h2 id="tours-h" data-reveal="lines">
                  {toursHead.heading}
                </h2>
                <p data-reveal="fade">{toursHead.lead}</p>
              </div>
              <Link className="link" href="/tours" data-reveal="fade">
                {toursHead.linkLabel}
              </Link>
            </div>
            <div className="hw-hscroll__viewport">
              <div className="hw-hscroll__track" data-hscroll-track="">
                {tours.map((tour) => {
                  const media = tourMedia(tour);
                  return (
                    <Link
                      key={tour.id}
                      className="tile"
                      href={`/tours/${tour.slug}`}
                      data-cursor="View"
                    >
                      <div className="tile__media">
                        <img
                          src={media.src}
                          srcSet={media.srcSet}
                          sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 33vw"
                          width={960}
                          height={640}
                          alt={media.alt}
                          loading="lazy"
                          decoding="async"
                          data-source={media.source}
                          data-subject={media.source === "client" ? "tour-route" : "stand-in"}
                        />
                      </div>
                      <div className="tile__head">
                        <h3>{media.title}</h3>
                        <span className="tile__price">From {formatAud(tour.basePriceCents)}</span>
                      </div>
                      <p className="tile__facts">
                        {tour.durationDays} days · up to {tour.maxPassengers} guests ·{" "}
                        {VEHICLE_CATEGORY_LABELS[tour.vehicleType]}
                      </p>
                      <p>{media.summary}</p>
                    </Link>
                  );
                })}
                <Link className="hw-hscroll__end" href="/tours" data-cursor="View">
                  <div>
                    <p className="t-label">{toursHead.endLabel}</p>
                    <h3>{toursHead.endHeading}</h3>
                    <p>{toursHead.endBody}</p>
                  </div>
                  <span className="link">{toursHead.endLinkLabel}</span>
                </Link>
              </div>
            </div>
            <div className="hw-hscroll__bar" aria-hidden="true">
              <span data-hscroll-progress="" />
            </div>
          </div>
        </section>

        {/* Screen 5: Editorial fleet carousel */}
        <section className="section" id="fleet" aria-labelledby="fleet-h">
          <div className="wrap">
            <div className="section-head section-head--row">
              <div>
                <h2 id="fleet-h" data-reveal="lines">
                  {fleetHead.heading}
                </h2>
                <p data-reveal="fade">{fleetHead.lead}</p>
              </div>
              <Link className="link" href="/vehicles" data-reveal="fade">
                {fleetHead.linkLabel}
              </Link>
            </div>
            <HomeFleetCarousel items={fleetSlides} />
          </div>
        </section>

        {/* Travel Guide / Blog section — Apple Newsroom editorial spread */}
        {guides.length > 0 ? (
          <section className="section" id="journal" aria-labelledby="journal-h">
            <div className="wrap">
              <div className="section-head section-head--row">
                <div>
                  <h2 id="journal-h" data-reveal="lines">
                    {journalHead.heading}
                  </h2>
                  <p data-reveal="fade">{journalHead.lead}</p>
                </div>
                <Link className="link" href="/travel-guide" data-reveal="fade">
                  {journalHead.linkLabel}
                </Link>
              </div>
              <div className="hw-journal" data-reveal="stagger" data-stagger="0.12">
                {guides.map((post, idx) => {
                  const slugOrTags = `${post.slug} ${post.tags.join(" ")}`.toLowerCase();
                  const fallbackImg = slugOrTags.includes("vehicle")
                    ? "/assets/img/editorial-fleet-4wd.jpg"
                    : slugOrTags.includes("airport") || slugOrTags.includes("kathmandu")
                      ? "/assets/img/photo-f103068772-960.jpg"
                      : idx % 2 === 0
                        ? "/assets/img/editorial-fleet-4wd.jpg"
                        : "/assets/img/photo-f103068772-960.jpg";
                  const imgSrc =
                    post.coverImage?.url.startsWith("/assets/") ||
                    post.coverImage?.url.startsWith("/uploads/")
                      ? post.coverImage.url
                      : fallbackImg;
                  const formattedDate = post.publishedAt
                    ? new Intl.DateTimeFormat("en-AU", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        timeZone: "Asia/Kathmandu",
                      }).format(post.publishedAt)
                    : null;
                  return (
                    <Link
                      key={post.id}
                      className={`hw-journal__card${idx === 0 ? " is-lead" : ""}`}
                      href={`/travel-guide/${post.slug}`}
                      data-cursor="Read"
                    >
                      <div className="hw-journal__media" data-reveal="image">
                        <img
                          src={imgSrc}
                          sizes="(max-width: 767px) 100vw, 55vw"
                          width={960}
                          height={640}
                          alt={post.coverImage?.alt ?? post.title}
                          loading="lazy"
                          decoding="async"
                        />
                        <div className="hw-journal__scrim" aria-hidden="true" />
                      </div>

                      <div className="hw-journal__top">
                        <div className="hw-journal__tags">
                          {post.tags.slice(0, 2).map((tag) => (
                            <span key={tag} className="hw-journal__tag">
                              {tag}
                            </span>
                          ))}
                        </div>
                        <span className="hw-journal__go" aria-hidden="true">
                          <svg viewBox="0 0 14 14" width="13" height="13" fill="none">
                            <path
                              d="M3.5 10.5L10.5 3.5M5 3.5h5.5V9"
                              stroke="currentColor"
                              strokeWidth="1.6"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </span>
                      </div>

                      <div className="hw-journal__body">
                        {formattedDate ? (
                          <p className="hw-journal__date">
                            {formattedDate} · Road Note
                          </p>
                        ) : null}
                        <h3>{post.title}</h3>
                        <p className="hw-journal__excerpt">{post.excerpt}</p>
                        <span className="hw-journal__read">
                          Read guide
                          <svg viewBox="0 0 12 12" width="11" height="11" fill="none" aria-hidden="true">
                            <path
                              d="M2.5 6h7M6.5 3 9.5 6l-3 3"
                              stroke="currentColor"
                              strokeWidth="1.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          </section>
        ) : null}

        {/* Screen 6: Apple-style split FAQ accordion */}
        {faqs.length > 0 ? (
          <section className="section ground-surface" id="faq" aria-labelledby="faq-h">
            <div className="wrap hw-faq">
              <div className="hw-faq__aside">
                <p className="t-label" data-reveal="fade">
                  {faqHead.label}
                </p>
                <h2 id="faq-h" data-reveal="lines">
                  {faqHead.heading}
                </h2>
                <p className="hw-faq__lead" data-reveal="fade">
                  {faqHead.lead}
                </p>
                <div className="hw-faq__actions" data-reveal="fade">
                  <a className="btn hw-faq__cta" href={faqHead.primaryCta.href}>
                    {faqHead.primaryCta.label}
                    <ArrowIcon />
                  </a>
                  <a className="link" href={faqHead.secondaryLink.href}>
                    {faqHead.secondaryLink.label}
                  </a>
                </div>
              </div>
              <HomeFaqAccordion
                items={faqs.map<HomeFaqItem>((item) => ({
                  id: item.id,
                  heading: formatFaqHeading(item.question, item.category),
                  answer: item.answer,
                }))}
              />
            </div>
          </section>
        ) : null}

        {/* Screens 7 & 8: GSAP pinned booking walkthrough */}
        <section className="section" id="how" aria-labelledby="how-h">
          <div className="wrap hw-how__grid">
            <div className="hw-how__text">
              <h2 id="how-h" data-reveal="lines">
                {how.heading}
              </h2>
              <ol className="hw-how__steps">
                <span className="hw-how__progress" data-how-progress="" aria-hidden="true" />
                {how.steps.map((step, idx) => (
                  <li key={idx} className="hw-how__step">
                    <h3>{step.title}</h3>
                    <p>{step.body}</p>
                  </li>
                ))}
              </ol>
              <p>
                <a className="link" href={how.link.href}>
                  {how.link.label}
                </a>
              </p>
            </div>
            <div className="hw-how__visuals">
              {how.images.map(({ image }, idx) => (
                <figure key={idx} className="hw-how__visual">
                  <img
                    src={image.url}
                    srcSet={srcSetFor(image.url)}
                    sizes="(max-width: 1023px) 100vw, 50vw"
                    alt={image.alt}
                    width={1280}
                    height={960}
                    loading="lazy"
                    decoding="async"
                  />
                </figure>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Screen 9: Alpine closing CTA banner + structured footer */}
      <footer className="footer closing hw-footer" id="contact" aria-labelledby="close-h">
        <div className="wrap hw-footer__wrap">
          <div className="hw-close-banner">
            <img
              className="hw-close-banner__bg"
              src={closing.background.url}
              alt=""
              width={1376}
              height={768}
              loading="lazy"
              decoding="async"
              aria-hidden="true"
            />
            <div className="hw-close-banner__scrim" aria-hidden="true" />
            <div className="hw-close-banner__inner">
              <div className="hw-close-banner__copy">
                <p className="hw-close-banner__eyebrow">{closing.eyebrow}</p>
                <SplitReveal as="h2" id="close-h" type="chars" scrub>
                  {closing.heading}
                </SplitReveal>
                <p className="hw-close-banner__lead" data-reveal="fade">
                  {closing.lead}
                </p>
              </div>
              <div className="hw-close-banner__actions" data-reveal="fade">
                <a className="btn hw-close-banner__primary" href={closing.primary.href} data-magnetic="0.22">
                  {closing.primary.label}
                  <ArrowIcon />
                </a>
                <a className="btn hw-close-banner__ghost" href={closing.secondary.href}>
                  {closing.secondary.label}
                </a>
              </div>
            </div>
          </div>

          <div className="hw-footer__grid">
            <div className="hw-footer__brand">
              <a className="hw-footer__logo" href="#top" aria-label="Himalaya Wheels — Top">
                <img
                  src="/images/logo.png"
                  alt="Himalaya Wheels"
                  width={96}
                  height={52}
                  loading="lazy"
                  decoding="async"
                />
              </a>
              <address className="hw-footer__address">{footer.homeAddress}</address>
              <Link className="link" href="/contact">
                Contact our dispatch team
              </Link>
            </div>

            <nav className="hw-footer__nav" aria-label="Footer navigation">
              <h3>Explore</h3>
              <ul>
                <li>
                  <Link href="/vehicles">Vehicles</Link>
                </li>
                <li>
                  <Link href="/tours">Overland tours</Link>
                </li>
                <li>
                  <Link href="/airport-transfer">Airport transfers</Link>
                </li>
                <li>
                  <Link href="/travel-guide">Travel guides</Link>
                </li>
                <li>
                  <Link href="/faq">FAQ</Link>
                </li>
              </ul>
            </nav>

            <div className="hw-footer__schedule">
              <h3>Operating schedule</h3>
              <dl className="hw-footer__hours">
                {footer.schedule.map((row) => (
                  <div key={row.label}>
                    <dt>{row.label}</dt>
                    <dd>
                      <InlineText text={row.value} strongClassName="" linkClassName="link" />
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          <div className="hw-footer__legal">
            <span className="footer__legal-copy">
              <span>&copy; {copyrightYear} Himalaya Wheels</span>
              <Link href="/privacy-policy">Privacy</Link>
              <Link href="/terms">Terms</Link>
              <a className="credits" href="/credits.html">
                Photographs via Wikimedia Commons
              </a>
            </span>
            <BackToTop />
          </div>
        </div>
      </footer>

      <HomeKitBoot />
      <HomeMotion />
    </>
  );
}
