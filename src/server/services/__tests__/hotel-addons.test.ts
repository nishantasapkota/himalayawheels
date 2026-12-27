import { describe, expect, it } from "vitest";
import {
  type HotelAddon,
  type HotelStay,
  minRoomsFor,
  priceHotelStay,
  resolveHotelStay,
  toggleHotelExtra,
} from "@/lib/hotel-addons";
import { parseNepalDateTime, toNepalDateString } from "@/lib/nepal-time";
import { calculateTransferPrice } from "@/server/services/pricing.service";
import { adminHotelAddonInputSchema } from "@/server/validators/admin";
import { checkoutBookingInputSchema, pricePreviewInputSchema } from "@/server/validators/booking";
import { transferInquirySchema } from "@/server/validators/inquiry";

const hotel: HotelAddon = {
  id: "0b8f7a52-6d0e-4c59-9a43-0f2f3f1f7c11",
  roomTypes: [
    { name: "Normal", priceCents: 4000 },
    { name: "Deluxe", priceCents: 7000 },
  ],
  extras: [
    { name: "Breakfast", priceCents: 0, group: "Meals" },
    { name: "Half board", priceCents: 1500, group: "Meals" },
    { name: "Late checkout", priceCents: 1000, group: null },
  ],
};

const stay: HotelStay = {
  hotelId: hotel.id,
  roomType: "Deluxe",
  rooms: 2,
  nights: 3,
  extras: ["Half board", "Late checkout"],
};

const startDate = toNepalDateString(new Date(Date.now() + 5 * 24 * 60 * 60 * 1000));

describe("hotel stay rules", () => {
  it("fits three people to a room", () => {
    expect([1, 3, 4, 6, 7].map(minRoomsFor)).toEqual([1, 1, 2, 2, 3]);
    expect(minRoomsFor(0)).toBe(1);
    expect(minRoomsFor(Number.NaN)).toBe(1);
  });

  it("charges rooms per night and extras once", () => {
    const priced = priceHotelStay(hotel, stay);
    expect(priced.ok && priced.lines.map((l) => l.totalCents)).toEqual([42_000, 1500, 1000]);
    expect(priced.ok && priced.totalCents).toBe(44_500);
    expect(priced.ok && priced.lines[0].label).toBe(
      "Hotel stay: Deluxe room, 2 rooms × 3 nights at $70 per room per night",
    );
  });

  it("keeps free extras as a line and never charges a repeated one twice", () => {
    const priced = priceHotelStay(hotel, { ...stay, extras: ["Breakfast", "Breakfast"] });
    expect(priced.ok && priced.lines).toHaveLength(2);
    expect(priced.ok && priced.totalCents).toBe(42_000);
  });

  it("refuses two extras from one group", () => {
    const priced = priceHotelStay(hotel, { ...stay, extras: ["Breakfast", "Half board"] });
    expect(priced).toEqual({ ok: false, error: "Choose only one option from Meals." });
  });

  it("refuses a room type or extra the hotel no longer has", () => {
    expect(priceHotelStay(hotel, { ...stay, roomType: "Suite" }).ok).toBe(false);
    expect(priceHotelStay(hotel, { ...stay, extras: ["Spa"] }).ok).toBe(false);
  });

  it("swaps within a group and leaves other extras alone", () => {
    expect(toggleHotelExtra(hotel.extras, ["Breakfast", "Late checkout"], "Half board")).toEqual([
      "Late checkout",
      "Half board",
    ]);
    expect(toggleHotelExtra(hotel.extras, ["Half board"], "Half board")).toEqual([]);
  });

  it("raises rooms to fit passengers and drops rooms that aren't on offer", () => {
    expect(resolveHotelStay(hotel, { ...stay, rooms: 1 }, 7)?.rooms).toBe(3);
    expect(resolveHotelStay(hotel, { ...stay, rooms: 5 }, 2)?.rooms).toBe(5);
    expect(resolveHotelStay(undefined, stay, 2)).toBeNull();
    expect(resolveHotelStay({ ...hotel, id: "another-area" }, stay, 2)).toBeNull();
    expect(resolveHotelStay(hotel, { ...stay, roomType: "Suite" }, 2)).toBeNull();
    expect(resolveHotelStay(hotel, { ...stay, extras: ["Spa", "Breakfast"] }, 2)?.extras).toEqual([
      "Breakfast",
    ]);
  });
});

describe("transfer price with a hotel stay", () => {
  it("discounts only the transfer and takes the deposit from the whole total", () => {
    const priced = priceHotelStay(hotel, stay);
    if (!priced.ok) throw new Error(priced.error);
    const snapshot = calculateTransferPrice({
      routeLabel: "KTM ↔ Thamel",
      vehicleCategory: "sedan_suv",
      oneWayPriceCents: 3500,
      direction: "round_trip",
      roundTripDiscountPercent: 10,
      hotelLines: priced.lines,
      startAt: parseNepalDateTime(startDate, "14:00"),
      paymentMode: "deposit",
      depositPercent: 30,
      rules: [],
    });
    // Transfer 7000 - 10% = 6300; hotel 44500
    expect(snapshot.adjustments[0].amountCents).toBe(-700);
    expect(snapshot.totalCents).toBe(50_800);
    expect(snapshot.depositCents).toBe(15_240);
    expect(snapshot.lines).toHaveLength(4);
  });
});

describe("hotel stay input", () => {
  const checkout = {
    serviceType: "airport_transfer",
    transferDirection: "arrival",
    airportSlug: "ktm",
    destinationSlug: "thamel",
    vehicleCategory: "sedan_suv",
    hotelAddress: "Hotel booked by Himalaya Wheels",
    startDate,
    startTime: "14:00",
    passengers: 5,
    customerName: "Test Customer",
    customerEmail: "customer@example.com",
    customerPhone: "+61 400 000 000",
  };

  it("is optional, and needs enough rooms", () => {
    expect(checkoutBookingInputSchema.safeParse(checkout).success).toBe(true);
    expect(checkoutBookingInputSchema.safeParse({ ...checkout, hotelStay: stay }).success).toBe(true);
    const tooFew = checkoutBookingInputSchema.safeParse({
      ...checkout,
      hotelStay: { ...stay, rooms: 1 },
    });
    expect(tooFew.error?.issues[0].message).toBe("5 passengers need at least 2 rooms.");
  });

  it("is refused on drop-off only transfers", () => {
    const departure = { ...checkout, transferDirection: "departure", hotelStay: stay };
    expect(checkoutBookingInputSchema.safeParse(departure).success).toBe(false);
    expect(pricePreviewInputSchema.safeParse(departure).success).toBe(false);
    expect(pricePreviewInputSchema.safeParse({ ...checkout, hotelStay: stay }).success).toBe(true);
  });

  it("follows the same rules on enquiries", () => {
    const enquiry = {
      transferKind: "airport_transfer",
      tripType: "arrival",
      fromLocation: "Tribhuvan Airport",
      toLocation: "Thamel",
      vehicleCategory: "sedan_suv",
      startDate,
      passengers: 5,
      customerName: "Test Customer",
      customerEmail: "customer@example.com",
      customerPhone: "+61 400 000 000",
      hotelStay: stay,
    };
    expect(transferInquirySchema.safeParse(enquiry).success).toBe(true);
    expect(
      transferInquirySchema.safeParse({ ...enquiry, hotelStay: { ...stay, rooms: 1 } }).success,
    ).toBe(false);
    expect(
      transferInquirySchema.safeParse({ ...enquiry, transferKind: "city_transfer", tripType: "round_trip" })
        .success,
    ).toBe(false);
  });
});

describe("admin hotel add-on input", () => {
  const input = {
    zoneIds: ["5b0f8a51-52f3-4b8e-8f8e-6a0f6f0a1c22"],
    roomTypes: [{ name: "Normal", priceCents: 4000 }],
    extras: [
      { name: "Breakfast", priceCents: 0, group: "Meals" },
      { name: "Half board", priceCents: 1500, group: " meals " },
      { name: "Late checkout", priceCents: 1000, group: "" },
    ],
  };

  it("treats the same group name in different case as one group", () => {
    expect(adminHotelAddonInputSchema.parse(input).extras.map((e) => e.group)).toEqual([
      "Meals",
      "Meals",
      null,
    ]);
  });

  it("needs an area, a priced room type and unique names", () => {
    const fails = (change: object) =>
      !adminHotelAddonInputSchema.safeParse({ ...input, ...change }).success;
    expect(fails({ zoneIds: [] })).toBe(true);
    expect(fails({ roomTypes: [] })).toBe(true);
    expect(fails({ roomTypes: [{ name: "Normal", priceCents: 0 }] })).toBe(true);
    expect(fails({ extras: [{ name: "Breakfast", priceCents: -1, group: null }] })).toBe(true);
    expect(
      fails({
        roomTypes: [
          { name: "Normal", priceCents: 4000 },
          { name: "normal", priceCents: 5000 },
        ],
      }),
    ).toBe(true);
  });
});
