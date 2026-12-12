import type { VehicleCategory } from "@/lib/constants";

/** Seeded vehicles point at line-art SVGs under this folder until real photos are uploaded. */
const PLACEHOLDER_PREFIX = "/images/placeholders/";

const CATEGORY_FALLBACK_IMAGES: Record<VehicleCategory, string> = {
  sedan_suv: "/images/editorial/fleet-sedan-valley.jpg",
  ev: "/images/editorial/fleet-sedan-valley.jpg",
  jeep_4wd: "/images/editorial/fleet-4wd.jpg",
  van: "/assets/img/editorial-fleet-van.jpg",
  bus: "/assets/img/editorial-fleet-van.jpg",
  luxury: "/assets/img/editorial-fleet-executive.jpg",
};

/**
 * The photo to show for a vehicle: its first uploaded (non-placeholder) image, otherwise a
 * category photo so customers always see a real vehicle rather than line art.
 */
export function getVehicleCoverImage(vehicle: {
  name: string;
  category: VehicleCategory;
  images: { url: string; alt: string }[];
}): { url: string; alt: string } {
  const photo = vehicle.images.find((img) => img.url && !img.url.startsWith(PLACEHOLDER_PREFIX));
  if (photo) return { url: photo.url, alt: photo.alt?.trim() || vehicle.name };
  return { url: CATEGORY_FALLBACK_IMAGES[vehicle.category], alt: vehicle.name };
}

/**
 * The photo to show for a tour: its first uploaded (non-placeholder) image, otherwise a
 * destination photo picked from the slug.
 */
export function getTourCoverImage(tour: {
  slug: string;
  title: string;
  images: { url: string; alt: string }[];
}): { url: string; alt: string } {
  const photo = tour.images.find((img) => img.url && !img.url.startsWith(PLACEHOLDER_PREFIX));
  if (photo) return { url: photo.url, alt: photo.alt?.trim() || tour.title };

  const slug = tour.slug.toLowerCase();
  const url = slug.includes("mustang")
    ? "/assets/img/editorial-tour-mustang.jpg"
    : slug.includes("pokhara") || slug.includes("annapurna")
      ? "/assets/img/photo-f78726096-960.jpg"
      : slug.includes("chitwan")
        ? "/assets/img/photo-f59403625-960.jpg"
        : "/images/editorial/hero-himalaya-road.jpg";
  return { url, alt: tour.title };
}
