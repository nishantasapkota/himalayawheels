import {
  VEHICLE_CATEGORY_LABELS,
  type VehicleCategory,
  type VehicleDriverMode,
} from "./constants";
import { formatAud } from "./formatters";

export type FleetCarouselItem = {
  key: string;
  index: string;
  shortName: string;
  name: string;
  specs: string;
  detail: string;
  price: string;
  priceNote: string;
  href: string;
  bookHref: string;
  bookLabel: string;
  moreLabel: string;
  img: string;
  alt: string;
  highlights: string[];
};

export type CarouselImage = { url: string; alt: string };

export const DEFAULT_CAROUSEL_PRICE_NOTE = "Driver, A/C & Nepal Time dispatch";
export const SELF_DRIVE_CAROUSEL_PRICE_NOTE = "Self-drive, A/C & Nepal Time dispatch";
export const BOTH_CAROUSEL_PRICE_NOTE = "Driver or self-drive · Nepal Time dispatch";

/** Most slides the homepage carousel holds, published or hidden. */
export const MAX_CAROUSEL_SLIDES = 5;

/** The four slides of the original static carousel, used by the database seed. */
export const DEFAULT_CAROUSEL_SLIDES = [
  {
    vehicleSlug: "compact-city-sedan",
    image: {
      url: "/assets/img/fleet-cutout-sedan.webp",
      alt: "Silver compact crossover SUV three-quarter studio view",
    },
    title: "City sedan and electric SUV",
    shortName: "City Sedan & EV",
    description: "Quiet air-conditioned sedans and electric SUVs for Kathmandu, Patan, and Bhaktapur.",
    highlights: ["1–5 passengers", "Kathmandu Valley", "Licensed local driver"],
    sortOrder: 10,
  },
  {
    vehicleSlug: "mountain-4wd-utility",
    image: {
      url: "/assets/img/fleet-cutout-4wd.webp",
      alt: "Dark metallic mountain 4WD expedition SUV three-quarter studio view",
    },
    title: "Mountain 4WD utility and cruiser",
    shortName: "Mountain 4WD",
    description:
      "High-clearance diesel 4WDs built for Pokhara highways, Annapurna foothills, and Mustang passes.",
    highlights: ["Up to 7 guests", "High-clearance 4WD", "Mustang & Pokhara ready"],
    sortOrder: 20,
  },
  {
    vehicleSlug: "touring-hiace-van",
    image: {
      url: "/assets/img/fleet-cutout-van.webp",
      alt: "White 14-seat touring passenger van three-quarter studio view",
    },
    title: "Touring Hiace van and coaster minibus",
    shortName: "Touring Van",
    description:
      "Spacious touring vans and minibuses with luggage space for trekking groups and extended families.",
    highlights: ["14–26 passengers", "Generous luggage bay", "Group & family touring"],
    sortOrder: 30,
  },
  {
    vehicleSlug: "executive-luxury-suv",
    image: {
      url: "/assets/img/fleet-cutout-executive.webp",
      alt: "Deep obsidian luxury executive hybrid SUV three-quarter studio view",
    },
    title: "Executive hybrid SUV",
    shortName: "Executive Hybrid",
    description:
      "Flagship four-seat hybrid cabin with onboard Wi-Fi and a formal English-speaking Kathmandu driver.",
    highlights: ["4 executive seats", "Onboard Wi-Fi", "Formal English driver"],
    sortOrder: 40,
  },
] as const;
export const CAROUSEL_FALLBACK_IMAGE = "/images/placeholders/compact-city-sedan.svg";

/** Built-in studio cut-outs offered in the CMS image picker. */
export const CAROUSEL_IMAGE_LIBRARY: readonly CarouselImage[] = [
  {
    url: "/assets/img/fleet-cutout-sedan.webp",
    alt: "Silver compact crossover SUV three-quarter studio view",
  },
  {
    url: "/assets/img/fleet-cutout-4wd.webp",
    alt: "Dark metallic mountain 4WD expedition SUV three-quarter studio view",
  },
  {
    url: "/assets/img/fleet-cutout-van.webp",
    alt: "White 14-seat touring passenger van three-quarter studio view",
  },
  {
    url: "/assets/img/fleet-cutout-executive.webp",
    alt: "Deep obsidian luxury executive hybrid SUV three-quarter studio view",
  },
];

export type CarouselSlideSource = {
  id: string;
  image: CarouselImage | null;
  title: string | null;
  shortName: string | null;
  description: string | null;
  highlights: string[];
  priceNote: string | null;
};

export type CarouselVehicleSource = {
  slug: string;
  name: string;
  category: VehicleCategory;
  description: string | null;
  seatsMin: number;
  seatsMax: number;
  dailyPriceCents: number;
  driverMode?: VehicleDriverMode;
  images: CarouselImage[];
  features: string[];
};

export function formatSeats(seatsMin: number, seatsMax: number): string {
  if (seatsMax <= 1) return "1 guest";
  return seatsMin === seatsMax ? `${seatsMax} guests` : `${seatsMin}–${seatsMax} guests`;
}

/**
 * Merges a CMS slide with its vehicle. Price, seats and links always come from the vehicle;
 * the slide's text and image override the vehicle's own when set.
 */
export function toFleetCarouselItem(
  slide: CarouselSlideSource,
  vehicle: CarouselVehicleSource,
  position: number,
): FleetCarouselItem {
  const vehicleImage = vehicle.images[0];
  const img = slide.image?.url || vehicleImage?.url || CAROUSEL_FALLBACK_IMAGE;
  const alt = (slide.image ? slide.image.alt : vehicleImage?.alt)?.trim() || vehicle.name;

  const defaultPriceNote =
    vehicle.driverMode === "self_drive"
      ? SELF_DRIVE_CAROUSEL_PRICE_NOTE
      : vehicle.driverMode === "both"
        ? BOTH_CAROUSEL_PRICE_NOTE
        : DEFAULT_CAROUSEL_PRICE_NOTE;
  const bookHref =
    vehicle.driverMode === "self_drive"
      ? `/book?service=vehicle_rental&vehicle=${encodeURIComponent(vehicle.slug)}&driverOption=self_drive`
      : `/book?service=vehicle_rental&vehicle=${encodeURIComponent(vehicle.slug)}`;

  return {
    key: slide.id,
    index: String(position + 1).padStart(2, "0"),
    shortName: slide.shortName || vehicle.name,
    name: slide.title || vehicle.name,
    specs: `${VEHICLE_CATEGORY_LABELS[vehicle.category]} · ${formatSeats(vehicle.seatsMin, vehicle.seatsMax)}`,
    detail: slide.description || vehicle.description || "",
    price: `From ${formatAud(vehicle.dailyPriceCents)} / day`,
    priceNote: slide.priceNote || defaultPriceNote,
    href: `/vehicles/${vehicle.slug}`,
    bookHref,
    bookLabel: "Book this vehicle",
    moreLabel: "View details",
    img,
    alt,
    highlights: slide.highlights.length > 0 ? slide.highlights : vehicle.features.slice(0, 3),
  };
}
