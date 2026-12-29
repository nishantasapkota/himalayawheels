import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  BOTH_CAROUSEL_PRICE_NOTE,
  CAROUSEL_FALLBACK_IMAGE,
  CAROUSEL_IMAGE_LIBRARY,
  DEFAULT_CAROUSEL_PRICE_NOTE,
  DEFAULT_CAROUSEL_SLIDES,
  MAX_CAROUSEL_SLIDES,
  SELF_DRIVE_CAROUSEL_PRICE_NOTE,
  toFleetCarouselItem,
} from "@/lib/fleet-carousel";
import { adminCarouselSlideInputSchema } from "@/server/validators/admin";

const vehicle = {
  slug: "mountain-4wd-utility",
  name: "Mountain 4WD Utility",
  category: "jeep_4wd" as const,
  description: "High-clearance diesel 4WD.",
  seatsMin: 1,
  seatsMax: 7,
  dailyPriceCents: 12500,
  images: [{ url: "/uploads/vehicles/a.webp", alt: "Vehicle photo" }],
  features: ["Roof rack", "Diesel", "4WD", "USB charging"],
};

const emptySlide = {
  id: "slide-1",
  image: null,
  title: null,
  shortName: null,
  description: null,
  highlights: [],
  priceNote: null,
};

describe("toFleetCarouselItem", () => {
  it("falls back to the vehicle's own details when the slide leaves them blank", () => {
    const item = toFleetCarouselItem(emptySlide, vehicle, 0);
    expect(item.index).toBe("01");
    expect(item.name).toBe("Mountain 4WD Utility");
    expect(item.shortName).toBe("Mountain 4WD Utility");
    expect(item.detail).toBe("High-clearance diesel 4WD.");
    expect(item.highlights).toEqual(["Roof rack", "Diesel", "4WD"]);
    expect(item.img).toBe("/uploads/vehicles/a.webp");
    expect(item.alt).toBe("Vehicle photo");
    expect(item.priceNote).toBe(DEFAULT_CAROUSEL_PRICE_NOTE);
    expect(item.href).toBe("/vehicles/mountain-4wd-utility");
    expect(item.bookHref).toBe("/book?service=vehicle_rental&vehicle=mountain-4wd-utility");
  });

  it("uses slide overrides for text and image but always the vehicle's price", () => {
    const item = toFleetCarouselItem(
      {
        ...emptySlide,
        image: { url: "/assets/img/fleet-cutout-4wd.webp", alt: "" },
        title: "Built for Mustang",
        shortName: "4WD",
        description: "Custom copy",
        highlights: ["Up to 7 guests"],
        priceNote: "Fuel included",
      },
      vehicle,
      11,
    );
    expect(item.index).toBe("12");
    expect(item.name).toBe("Built for Mustang");
    expect(item.shortName).toBe("4WD");
    expect(item.detail).toBe("Custom copy");
    expect(item.highlights).toEqual(["Up to 7 guests"]);
    expect(item.img).toBe("/assets/img/fleet-cutout-4wd.webp");
    expect(item.alt).toBe("Mountain 4WD Utility");
    expect(item.priceNote).toBe("Fuel included");
    expect(item.price).toContain("125");
  });

  it("uses a placeholder image when neither the slide nor the vehicle has one", () => {
    const item = toFleetCarouselItem(emptySlide, { ...vehicle, images: [] }, 0);
    expect(item.img).toBe(CAROUSEL_FALLBACK_IMAGE);
    expect(item.alt).toBe("Mountain 4WD Utility");
  });

  it("adapts default price note and booking link to the vehicle driverMode", () => {
    const selfDrive = toFleetCarouselItem(
      emptySlide,
      { ...vehicle, driverMode: "self_drive" },
      0,
    );
    expect(selfDrive.priceNote).toBe(SELF_DRIVE_CAROUSEL_PRICE_NOTE);
    expect(selfDrive.bookHref).toBe(
      "/book?service=vehicle_rental&vehicle=mountain-4wd-utility&driverOption=self_drive",
    );

    const both = toFleetCarouselItem(emptySlide, { ...vehicle, driverMode: "both" }, 0);
    expect(both.priceNote).toBe(BOTH_CAROUSEL_PRICE_NOTE);
    expect(both.bookHref).toBe("/book?service=vehicle_rental&vehicle=mountain-4wd-utility");
  });
});

describe("adminCarouselSlideInputSchema", () => {
  const base = { vehicleId: "6f1c1f9e-2a51-4a3f-9c11-0f6f1d6d2a10" };

  it("splits highlights by line and drops blanks", () => {
    const parsed = adminCarouselSlideInputSchema.parse({
      ...base,
      highlightsText: "Up to 7 guests\n\n  High clearance  \n",
    });
    expect(parsed.highlightsText).toEqual(["Up to 7 guests", "High clearance"]);
  });

  it("rejects more than four highlights", () => {
    const result = adminCarouselSlideInputSchema.safeParse({
      ...base,
      highlightsText: "a\nb\nc\nd\ne",
    });
    expect(result.success).toBe(false);
  });

  it("only accepts same-origin image paths", () => {
    for (const imageUrl of [
      "https://evil.example/x.png",
      "//evil.example/x.png",
      "/uploads/../secrets.png",
      "javascript:alert(1)",
      "/api/admin/uploads",
    ]) {
      expect(adminCarouselSlideInputSchema.safeParse({ ...base, imageUrl }).success).toBe(false);
    }
    for (const imageUrl of [
      "/uploads/carousel/0b8f.webp",
      "/assets/img/fleet-cutout-van.webp",
    ]) {
      expect(adminCarouselSlideInputSchema.safeParse({ ...base, imageUrl }).success).toBe(true);
    }
  });

  it("requires a vehicle", () => {
    expect(adminCarouselSlideInputSchema.safeParse({}).success).toBe(false);
  });
});

describe("DEFAULT_CAROUSEL_SLIDES", () => {
  it("fits within the carousel limit", () => {
    expect(DEFAULT_CAROUSEL_SLIDES.length).toBeLessThanOrEqual(MAX_CAROUSEL_SLIDES);
  });

  it("uses library images that exist on disk", () => {
    const library = new Set(CAROUSEL_IMAGE_LIBRARY.map((img) => img.url));
    for (const slide of DEFAULT_CAROUSEL_SLIDES) {
      expect(library.has(slide.image.url), slide.image.url).toBe(true);
      expect(fs.existsSync(path.join(process.cwd(), "public", slide.image.url))).toBe(true);
    }
  });

  it("passes the same validation as a slide saved in the CMS", () => {
    for (const slide of DEFAULT_CAROUSEL_SLIDES) {
      const result = adminCarouselSlideInputSchema.safeParse({
        vehicleId: "00000000-0000-4000-8000-000000000000",
        imageUrl: slide.image.url,
        imageAlt: slide.image.alt,
        title: slide.title,
        shortName: slide.shortName,
        description: slide.description,
        highlightsText: slide.highlights.join("\n"),
        sortOrder: slide.sortOrder,
        isPublished: true,
      });
      expect(result.success, slide.shortName).toBe(true);
    }
  });
});
