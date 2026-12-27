import { describe, expect, it } from "vitest";
import {
  checkTransferCapacity,
  OVERSIZED_GROUP_MESSAGE,
  rentalCapacityMessage,
  type VehicleCapacity,
} from "@/lib/vehicle-capacity";

const fleet: VehicleCapacity[] = [
  { category: "sedan_suv", seatsMax: 4, bags: 2 },
  { category: "sedan_suv", seatsMax: 5, bags: 4 },
  { category: "jeep_4wd", seatsMax: 7, bags: 5 },
  { category: "jeep_4wd", seatsMax: 4, bags: 6 },
  { category: "van", seatsMax: 14, bags: 10 },
  { category: "bus", seatsMax: 26, bags: 20 },
];

describe("checkTransferCapacity", () => {
  it("accepts a group that exactly fills one vehicle in the class", () => {
    expect(
      checkTransferCapacity(fleet, { category: "sedan_suv", passengers: 5, bags: 4 }),
    ).toBeNull();
    expect(checkTransferCapacity(fleet, { category: "bus", passengers: 26, bags: 20 })).toBeNull();
  });

  it("names the seat limit and the smallest classes that fit", () => {
    expect(checkTransferCapacity(fleet, { category: "sedan_suv", passengers: 6, bags: 2 })).toEqual({
      kind: "class",
      field: "passengers",
      message: "Sedan / SUV fits up to 5 passengers. Choose Jeep / 4WD or Van instead.",
    });
  });

  it("needs one vehicle to fit both the passengers and the bags", () => {
    // The 7-seater takes 5 bags and the 4-seater takes 6: neither takes 7 people and 6 bags.
    expect(checkTransferCapacity(fleet, { category: "jeep_4wd", passengers: 7, bags: 6 })).toEqual({
      kind: "class",
      field: "bags",
      message: "With 7 passengers, Jeep / 4WD fits up to 5 large bags. Choose Van or Bus instead.",
    });
  });

  it("sends a group or luggage no vehicle can take to an enquiry", () => {
    const oversized = { kind: "oversized", message: OVERSIZED_GROUP_MESSAGE };
    expect(checkTransferCapacity(fleet, { category: "bus", passengers: 27, bags: 0 })).toEqual(
      oversized,
    );
    expect(checkTransferCapacity(fleet, { category: "sedan_suv", passengers: 1, bags: 21 })).toEqual(
      oversized,
    );
    expect(checkTransferCapacity([], { category: "van", passengers: 2, bags: 1 })).toEqual(
      oversized,
    );
  });

  it("offers another class when the chosen one has no active vehicle", () => {
    expect(checkTransferCapacity(fleet, { category: "ev", passengers: 2, bags: 1 })?.message).toBe(
      "Electric isn't available right now. Choose Sedan / SUV or Jeep / 4WD instead.",
    );
  });
});

describe("rentalCapacityMessage", () => {
  const van = { name: "Touring Van", seatsMax: 14 };

  it("checks the chosen vehicle's seats", () => {
    expect(rentalCapacityMessage(fleet, van, 14)).toBeNull();
    expect(rentalCapacityMessage(fleet, van, 15)).toBe(
      "Touring Van fits up to 14 passengers. Choose a larger vehicle.",
    );
    expect(rentalCapacityMessage(fleet, van, 27)).toBe(
      "Touring Van fits up to 14 passengers. Use Custom Trip for a larger group.",
    );
  });
});
