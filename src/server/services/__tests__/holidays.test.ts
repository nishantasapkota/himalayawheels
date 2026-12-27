import { describe, expect, it } from "vitest";
import {
  findHoliday,
  holidayPriceLabel,
  isMonth,
  monthDays,
  shiftMonth,
  type HolidayPeriod,
} from "@/lib/holidays";
import { parseNepalDateTime } from "@/lib/nepal-time";
import {
  calculateRentalPrice,
  calculateTourPrice,
  calculateTransferPrice,
} from "@/server/services/pricing.service";

const dashain: HolidayPeriod = {
  name: "Dashain",
  kind: "holiday",
  startsOn: "2027-10-08",
  endsOn: "2027-10-12",
};
const autumn: HolidayPeriod = {
  name: "Autumn trekking",
  kind: "peak_season",
  startsOn: "2027-10-01",
  endsOn: "2027-11-30",
};

describe("holiday dates", () => {
  it("includes the first and last day", () => {
    expect(findHoliday([dashain], "2027-10-07")).toBeNull();
    expect(findHoliday([dashain], "2027-10-08")).toBe(dashain);
    expect(findHoliday([dashain], "2027-10-12")).toBe(dashain);
    expect(findHoliday([dashain], "2027-10-13")).toBeNull();
  });

  it("names the holiday, not the season around it", () => {
    expect(findHoliday([autumn, dashain], "2027-10-10")).toBe(dashain);
    expect(findHoliday([autumn, dashain], "2027-10-20")).toBe(autumn);
  });

  it("labels the price with its reason", () => {
    expect(holidayPriceLabel(dashain)).toBe("holiday price, Dashain");
    expect(holidayPriceLabel(autumn)).toBe("peak season price, Autumn trekking");
  });

  it("moves between months in either direction", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2027-01", -1)).toBe("2026-12");
    expect(shiftMonth("2027-06", 120)).toBe("2037-06");
  });

  it("lays out a month from Sunday, including leap years", () => {
    expect(monthDays("2028-02").dates).toHaveLength(29);
    expect(monthDays("2027-02")).toMatchObject({ leadingBlanks: 1 });
    expect(monthDays("2027-02").dates.at(-1)).toBe("2027-02-28");
  });

  it("rejects a month that isn't one", () => {
    expect(isMonth("2027-10")).toBe(true);
    for (const bad of [undefined, "", "2027-13", "2027-1", "abc"]) expect(isMonth(bad)).toBe(false);
  });
});

const rental = (
  from: [string, string],
  to: [string, string],
  overrides: Partial<Parameters<typeof calculateRentalPrice>[0]> = {},
) =>
  calculateRentalPrice({
    vehicleName: "Suzuki Jimny",
    vehicleId: "veh-1",
    vehicleCategory: "jeep_4wd",
    dailyPriceCents: 10000,
    holidayPriceCents: 15000,
    holidays: [dashain],
    startAt: parseNepalDateTime(...from),
    endAt: parseNepalDateTime(...to),
    drivingArea: "within_valley",
    outsideValleySurchargePercent: 10,
    paymentMode: "full",
    depositPercent: 30,
    rules: [],
    ...overrides,
  });

describe("holiday price on rentals", () => {
  it("charges the holiday price only for the days inside the holiday", () => {
    // Days start on 5, 6, 7, 8 and 9 October; the last two are Dashain.
    const snapshot = rental(["2027-10-05", "09:00"], ["2027-10-10", "09:00"]);
    expect(snapshot.lines).toEqual([
      {
        label: "Suzuki Jimny (driver included)",
        quantity: 3,
        unitCents: 10000,
        totalCents: 30000,
      },
      {
        label: "Suzuki Jimny (driver included), holiday price, Dashain",
        quantity: 2,
        unitCents: 15000,
        totalCents: 30000,
      },
    ]);
    expect(snapshot.totalCents).toBe(60000);
  });

  it("goes back to the normal price after the holiday", () => {
    const snapshot = rental(["2027-10-12", "09:00"], ["2027-10-14", "09:00"]);
    expect(snapshot.totalCents).toBe(25000);
  });

  it("uses the Nepal date for a pick-up just after midnight", () => {
    // 00:30 on 8 October in Nepal is still 7 October in UTC.
    expect(rental(["2027-10-08", "00:30"], ["2027-10-08", "20:00"]).totalCents).toBe(15000);
    expect(rental(["2027-10-13", "00:30"], ["2027-10-13", "20:00"]).totalCents).toBe(10000);
  });

  it("charges overlapping entries once", () => {
    const snapshot = rental(["2027-10-10", "09:00"], ["2027-10-11", "09:00"], {
      holidays: [autumn, dashain],
    });
    expect(snapshot.totalCents).toBe(15000);
    expect(snapshot.lines).toHaveLength(1);
  });

  it("keeps the normal price when the vehicle has no holiday price", () => {
    for (const holidayPriceCents of [null, undefined]) {
      const snapshot = rental(["2027-10-08", "09:00"], ["2027-10-10", "09:00"], {
        holidayPriceCents,
      });
      expect(snapshot.totalCents).toBe(20000);
      expect(snapshot.lines).toHaveLength(1);
      expect(snapshot.lines[0].label).toBe("Suzuki Jimny (driver included)");
    }
  });

  it("takes the outside-valley allowance and deposit from the holiday total", () => {
    const snapshot = rental(["2027-10-07", "09:00"], ["2027-10-09", "09:00"], {
      drivingArea: "outside_valley",
      paymentMode: "deposit",
    });
    // 10000 + 15000 = 25000, +10% = 27500, 30% deposit = 8250
    expect(snapshot.totalCents).toBe(27500);
    expect(snapshot.depositCents).toBe(8250);
  });
});

describe("holiday price on tours", () => {
  const tour = (startDate: string) =>
    calculateTourPrice({
      tourId: "tour-1",
      tourTitle: "Pokhara Drive",
      vehicleCategory: "jeep_4wd",
      durationDays: 5,
      basePriceCents: 100000,
      holidayPriceCents: 130000,
      holidays: [dashain],
      selectedAddons: [{ name: "Guide", priceCents: 5000 }],
      startAt: parseNepalDateTime(startDate, "08:00"),
      paymentMode: "full",
      depositPercent: 30,
      rules: [],
    });

  it("goes by the start date and leaves add-ons alone", () => {
    const inside = tour("2027-10-12");
    expect(inside.lines[0]).toEqual({
      label: "Pokhara Drive (5 days, private group), holiday price, Dashain",
      quantity: 1,
      unitCents: 130000,
      totalCents: 130000,
    });
    expect(inside.totalCents).toBe(135000);
  });

  it("keeps the normal price for a tour that only runs into the holiday", () => {
    expect(tour("2027-10-06").totalCents).toBe(105000);
  });
});

describe("holiday price on airport transfers", () => {
  const transfer = (startDate: string, direction: "arrival" | "round_trip") =>
    calculateTransferPrice({
      routeLabel: "KTM → Thamel",
      vehicleCategory: "sedan_suv",
      oneWayPriceCents: 4000,
      holidayPriceCents: 6000,
      holidays: [dashain],
      direction,
      roundTripDiscountPercent: 10,
      hotelLines: [{ label: "Hotel", quantity: 1, unitCents: 9000, totalCents: 9000 }],
      startAt: parseNepalDateTime(startDate, "14:00"),
      paymentMode: "full",
      depositPercent: 30,
      rules: [],
    });

  it("applies to the transfer and not the hotel stay", () => {
    expect(transfer("2027-10-09", "arrival").totalCents).toBe(15000);
    expect(transfer("2027-10-20", "arrival").totalCents).toBe(13000);
  });

  it("applies to both legs before the round-trip discount", () => {
    // 6000 × 2 = 12000, -10% = 10800, + 9000 hotel
    const snapshot = transfer("2027-10-09", "round_trip");
    expect(snapshot.totalCents).toBe(19800);
    expect(snapshot.lines[0]).toMatchObject({
      label: "KTM → Thamel, holiday price, Dashain",
      quantity: 2,
      unitCents: 6000,
    });
  });
});
