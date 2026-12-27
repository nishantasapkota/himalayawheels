import { describe, expect, it } from "vitest";
import {
  adminHolidayInputSchema,
  adminTourInputSchema,
  adminTransferRateInputSchema,
  adminVehicleInputSchema,
} from "@/server/validators/admin";

const holiday = { name: "Dashain", kind: "holiday", startsOn: "2027-10-08", endsOn: "2027-10-12" };

const vehicle = {
  slug: "jimny",
  name: "Suzuki Jimny",
  category: "jeep_4wd",
  seatsMin: 1,
  seatsMax: 4,
  bags: 2,
  transmission: "manual",
  fuelType: "petrol",
  dailyPriceAud: "100",
};
const tour = {
  slug: "pokhara",
  title: "Pokhara Drive",
  summary: "A scenic private drive.",
  description: "A scenic private drive to Pokhara.",
  durationDays: 5,
  vehicleType: "jeep_4wd",
  maxPassengers: 4,
  basePriceAud: "1000",
};
const rate = {
  airportZoneId: "7f1c2f0e-3a52-4c5e-9c1e-0a4f5c1d2e3f",
  destinationZoneId: "8f1c2f0e-3a52-4c5e-9c1e-0a4f5c1d2e3f",
  vehicleCategory: "sedan_suv",
  priceAud: "40",
  estimatedDurationMinutes: 30,
};

describe("holiday dates typed in admin", () => {
  it("accepts one-day entries and dates far in the future", () => {
    expect(adminHolidayInputSchema.safeParse({ ...holiday, endsOn: holiday.startsOn }).success).toBe(
      true,
    );
    expect(
      adminHolidayInputSchema.safeParse({
        ...holiday,
        startsOn: "2099-10-08",
        endsOn: "2100-01-12",
      }).success,
    ).toBe(true);
  });

  it("refuses reversed, missing and impossible dates", () => {
    const reversed = adminHolidayInputSchema.safeParse({ ...holiday, endsOn: "2027-10-07" });
    expect(reversed.error?.issues[0]?.message).toBe("The last day can't be before the first day.");
    for (const startsOn of ["", null, "2027-02-30", "12027-01-01"]) {
      expect(adminHolidayInputSchema.safeParse({ ...holiday, startsOn }).success).toBe(false);
    }
  });
});

describe("holiday price typed in admin", () => {
  const cases = [
    ["vehicle", adminVehicleInputSchema, vehicle, "99.99", "150.50"],
    ["tour", adminTourInputSchema, tour, "999.99", "1500"],
    ["transfer rate", adminTransferRateInputSchema, rate, "39.99", "60"],
  ] as const;

  it.each(cases)("is optional and never below the normal price: %s", (_, schema, input, low, ok) => {
    expect(schema.safeParse({ ...input, holidayPriceAud: ok }).success).toBe(true);
    for (const blank of ["", " ", null, undefined]) {
      expect(schema.safeParse({ ...input, holidayPriceAud: blank }).success).toBe(true);
    }
    const tooLow = schema.safeParse({ ...input, holidayPriceAud: low });
    expect(tooLow.error?.issues[0]?.message).toBe(
      "The holiday price can't be lower than the normal price.",
    );
  });

  it("stores cents, and null when blank", () => {
    expect(
      adminVehicleInputSchema.parse({ ...vehicle, holidayPriceAud: "150.50" }).holidayPriceCents,
    ).toBe(15050);
    expect(adminVehicleInputSchema.parse({ ...vehicle, holidayPriceAud: "" }).holidayPriceCents).toBe(
      null,
    );
    expect(adminTourInputSchema.parse(tour).holidayPriceCents).toBe(null);
  });
});
