import { CURRENCY, type VehicleDriverMode } from "./constants";

export type JsonLdObject = Record<string, unknown>;

export function buildLocalBusinessJsonLd(input: {
  appUrl: string;
  contactEmail: string;
  contactPhone: string;
  businessAddress: string;
}): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: "Himalaya Wheels",
    url: input.appUrl,
    email: input.contactEmail,
    telephone: input.contactPhone,
    address: {
      "@type": "PostalAddress",
      streetAddress: input.businessAddress,
      addressCountry: "AU",
    },
    areaServed: {
      "@type": "Country",
      name: "Nepal",
    },
    priceRange: "AUD $35 - $3,000+",
    description:
      "Chauffeur-driven vehicle rentals, private Nepal airport transfers, and multi-day Himalayan 4WD jeep tours billed in AUD.",
  };
}

export function buildVehicleProductJsonLd(input: {
  appUrl: string;
  slug: string;
  name: string;
  description: string | null;
  imageUrl?: string;
  dailyPriceCents: number;
  driverMode?: VehicleDriverMode;
}): JsonLdObject {
  const mode = input.driverMode ?? "with_driver";
  const nameSuffix =
    mode === "self_drive"
      ? " (Self-Drive)"
      : mode === "both"
        ? " (Driver or Self-Drive)"
        : " (With Driver)";
  const fallbackDescription =
    mode === "self_drive"
      ? `Private self-drive ${input.name} available for hire across Nepal.`
      : mode === "both"
        ? `Private ${input.name} available with driver or self-drive across Nepal.`
        : `Private chauffeur-driven ${input.name} available for hire across Nepal.`;

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: `${input.name}${nameSuffix}`,
    description: input.description ?? fallbackDescription,
    url: `${input.appUrl}/vehicles/${input.slug}`,
    ...(input.imageUrl ? { image: `${input.appUrl}${input.imageUrl}` } : {}),
    brand: {
      "@type": "Brand",
      name: "Himalaya Wheels",
    },
    offers: {
      "@type": "Offer",
      priceCurrency: CURRENCY,
      price: (input.dailyPriceCents / 100).toFixed(2),
      availability: "https://schema.org/InStock",
      url: `${input.appUrl}/vehicles/${input.slug}`,
    },
  };
}

export function buildTourProductJsonLd(input: {
  appUrl: string;
  slug: string;
  title: string;
  summary: string;
  imageUrl?: string;
  basePriceCents: number;
  durationDays: number;
}): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "TouristTrip",
    name: input.title,
    description: input.summary,
    url: `${input.appUrl}/tours/${input.slug}`,
    ...(input.imageUrl ? { image: `${input.appUrl}${input.imageUrl}` } : {}),
    touristType: "Private group overland tour",
    provider: {
      "@type": "Organization",
      name: "Himalaya Wheels",
      url: input.appUrl,
    },
    offers: {
      "@type": "Offer",
      priceCurrency: CURRENCY,
      price: (input.basePriceCents / 100).toFixed(2),
      availability: "https://schema.org/InStock",
      url: `${input.appUrl}/tours/${input.slug}`,
    },
    itinerary: {
      "@type": "ItemList",
      numberOfItems: input.durationDays,
    },
  };
}
