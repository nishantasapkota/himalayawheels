import { describe, expect, it } from "vitest";
import { parseNepalDateTime, toNepalDateString } from "@/lib/nepal-time";
import {
  calculateCityTransferPrice,
  calculateRentalPrice,
  calculateTourPrice,
  getTourEndAt,
  calculateTransferPrice,
  computeRentalDays,
  selectBestPricingRule,
  type PricingRuleCandidate,
} from "@/server/services/pricing.service";

function makeRule(overrides: Partial<PricingRuleCandidate> & { id: string }): PricingRuleCandidate {
  return {
    name: "Test Rule",
    scope: "all",
    serviceType: null,
    vehicleCategory: null,
    vehicleId: null,
    tourId: null,
    startsOn: "2026-10-01",
    endsOn: "2026-11-30",
    adjustmentType: "percent",
    adjustmentValue: 1500,
    priority: 10,
    isActive: true,
    ...overrides,
  };
}

describe("pricing.service", () => {
  it("computes rental days in 24-hour blocks rounded up (minimum 1 day)", () => {
    const start = parseNepalDateTime("2026-10-10", "09:00");
    expect(computeRentalDays(start, parseNepalDateTime("2026-10-10", "17:00"))).toBe(1);
    expect(computeRentalDays(start, parseNepalDateTime("2026-10-11", "09:00"))).toBe(1);
    expect(computeRentalDays(start, parseNepalDateTime("2026-10-11", "09:01"))).toBe(2);
    expect(computeRentalDays(start, parseNepalDateTime("2026-10-13", "09:00"))).toBe(3);

    expect(() => computeRentalDays(start, start)).toThrow();
  });

  it("calculates rental price with outside-valley surcharge and deposit mode in integer cents", () => {
    const snapshot = calculateRentalPrice({
      vehicleName: "Mountain 4WD Utility",
      vehicleId: "veh-1",
      vehicleCategory: "jeep_4wd",
      dailyPriceCents: 12500,
      startAt: parseNepalDateTime("2026-06-10", "09:00"),
      endAt: parseNepalDateTime("2026-06-12", "09:00"), // 2 days
      drivingArea: "outside_valley",
      outsideValleySurchargePercent: 15,
      paymentMode: "deposit",
      depositPercent: 30,
      rules: [],
    });

    // Base: 12500 * 2 = 25000; +15% = 3750 -> 28750; 30% deposit = 8625
    expect(snapshot.totalCents).toBe(28750);
    expect(snapshot.depositCents).toBe(8625);
    expect(snapshot.lines).toHaveLength(1);
    expect(snapshot.adjustments).toHaveLength(1);
    expect(Number.isInteger(snapshot.totalCents)).toBe(true);
    expect(Number.isInteger(snapshot.depositCents)).toBe(true);
  });

  it("calculates airport transfer one-way and round-trip discount", () => {
    const oneWay = calculateTransferPrice({
      routeLabel: "KTM ↔ Thamel",
      vehicleCategory: "sedan_suv",
      oneWayPriceCents: 3500,
      direction: "arrival",
      roundTripDiscountPercent: 10,
      startAt: parseNepalDateTime("2026-07-05", "14:00"),
      paymentMode: "full",
      depositPercent: 30,
      rules: [],
    });
    expect(oneWay.totalCents).toBe(3500);
    expect(oneWay.depositCents).toBe(0);

    const roundTrip = calculateTransferPrice({
      routeLabel: "KTM ↔ Thamel",
      vehicleCategory: "sedan_suv",
      oneWayPriceCents: 3500,
      direction: "round_trip",
      roundTripDiscountPercent: 10,
      startAt: parseNepalDateTime("2026-07-05", "14:00"),
      paymentMode: "full",
      depositPercent: 30,
      rules: [],
    });
    // 7000 - 10% (700) = 6300
    expect(roundTrip.totalCents).toBe(6300);
  });

  it("picks highest-priority pricing rule and breaks ties by most specific scope", () => {
    const ctx = {
      serviceType: "rental" as const,
      vehicleCategory: "jeep_4wd" as const,
      vehicleId: "veh-4wd",
      startDateNepal: "2026-10-15",
      endDateNepal: "2026-10-18",
    };

    const globalPeak = makeRule({
      id: "r-all",
      name: "Autumn Peak",
      scope: "all",
      priority: 10,
      adjustmentValue: 1500,
    });
    const serviceRule = makeRule({
      id: "r-svc",
      name: "Rental Peak",
      scope: "service_type",
      serviceType: "rental",
      priority: 10,
      adjustmentValue: 1200,
    });
    const categoryRule = makeRule({
      id: "r-cat",
      name: "4WD Peak",
      scope: "vehicle_category",
      vehicleCategory: "jeep_4wd",
      priority: 10,
      adjustmentValue: 2000,
    });
    const vehiclePromo = makeRule({
      id: "r-veh",
      name: "Specific 4WD Promo",
      scope: "vehicle",
      vehicleId: "veh-4wd",
      priority: 10,
      adjustmentValue: -1000,
    });
    const higherPriorityAll = makeRule({
      id: "r-override",
      name: "Festival Override",
      scope: "all",
      priority: 50,
      adjustmentValue: 2500,
    });

    // Same priority (10): vehicle scope beats category > service_type > all
    expect(
      selectBestPricingRule([globalPeak, serviceRule, categoryRule, vehiclePromo], ctx)?.id,
    ).toBe("r-veh");

    // Without vehicle rule, category beats service_type and all
    expect(selectBestPricingRule([globalPeak, serviceRule, categoryRule], ctx)?.id).toBe("r-cat");

    // Higher priority always wins regardless of scope
    expect(
      selectBestPricingRule([globalPeak, vehiclePromo, higherPriorityAll], ctx)?.id,
    ).toBe("r-override");
  });

  it("applies fixed-cent tour pricing rule without stacking", () => {
    const peakTourRule = makeRule({
      id: "r-tour",
      name: "Peak Season Surcharge",
      scope: "tour",
      tourId: "tour-1",
      adjustmentType: "fixed",
      adjustmentValue: 15000,
      priority: 20,
    });

    const snapshot = calculateTourPrice({
      tourId: "tour-1",
      tourTitle: "Pokhara Scenic Drive",
      vehicleCategory: "jeep_4wd",
      durationDays: 5,
      basePriceCents: 125000,
      startAt: parseNepalDateTime("2026-10-12", "08:00"),
      paymentMode: "full",
      depositPercent: 30,
      rules: [peakTourRule],
    });

    expect(snapshot.totalCents).toBe(140000);
    expect(snapshot.adjustments).toEqual([
      { ruleId: "r-tour", label: "Peak Season Surcharge", amountCents: 15000 },
    ]);
  });

  it("counts the start date as day 1 of a tour", () => {
    const end = (date: string, time: string, days: number) =>
      getTourEndAt(parseNepalDateTime(date, time), days);

    expect(end("2026-12-30", "09:00", 5)).toEqual(parseNepalDateTime("2027-01-03", "17:00"));
    expect(end("2026-12-30", "09:00", 1)).toEqual(parseNepalDateTime("2026-12-30", "17:00"));
    // Early and late Nepal times fall on a different UTC date.
    expect(end("2026-12-30", "00:30", 5)).toEqual(parseNepalDateTime("2027-01-03", "17:00"));
    expect(end("2026-12-30", "23:30", 5)).toEqual(parseNepalDateTime("2027-01-03", "17:00"));
  });

  it("keeps a late one-day tour ending after it starts, on the same day", () => {
    for (const time of ["17:00", "20:00", "23:59"]) {
      const startAt = parseNepalDateTime("2026-12-30", time);
      const endAt = getTourEndAt(startAt, 1);
      expect(endAt.getTime()).toBeGreaterThan(startAt.getTime());
      expect(toNepalDateString(endAt)).toBe("2026-12-30");
    }
  });

  it("includes selected tour add-ons in line items, total, and deposit", () => {
    const snapshot = calculateTourPrice({
      tourId: "tour-1",
      tourTitle: "Pokhara Scenic Drive",
      vehicleCategory: "jeep_4wd",
      durationDays: 5,
      basePriceCents: 120000,
      selectedAddons: [
        { name: "Pokhara Paragliding", priceCents: 12500 },
        { name: "Local Guide", priceCents: 17500 },
      ],
      startAt: parseNepalDateTime("2026-10-12", "08:00"),
      paymentMode: "deposit",
      depositPercent: 20,
      rules: [],
    });

    expect(snapshot.lines).toHaveLength(3);
    expect(snapshot.lines[1]).toEqual({
      label: "Add-on: Pokhara Paragliding",
      quantity: 1,
      unitCents: 12500,
      totalCents: 12500,
    });
    expect(snapshot.lines[2]).toEqual({
      label: "Add-on: Local Guide",
      quantity: 1,
      unitCents: 17500,
      totalCents: 17500,
    });
    // 120000 + 12500 + 17500 = 150000; 20% deposit = 30000
    expect(snapshot.totalCents).toBe(150000);
    expect(snapshot.depositCents).toBe(30000);
  });

  it("calculates fixed-price one-way city transfer with optional seasonal rule and deposit", () => {
    const cityRule = makeRule({
      id: "r-city",
      name: "Holiday City Transfer Discount",
      scope: "service_type",
      serviceType: "city_transfer",
      adjustmentType: "percent",
      adjustmentValue: -1000,
      priority: 15,
    });

    const snapshot = calculateCityTransferPrice({
      routeLabel: "Kathmandu → Pokhara (one-way transfer)",
      vehicleCategory: "jeep_4wd",
      priceCents: 26000,
      startAt: parseNepalDateTime("2026-10-20", "08:00"),
      paymentMode: "deposit",
      depositPercent: 30,
      rules: [cityRule],
    });

    // 26000 - 10% (2600) = 23400; 30% deposit = 7020
    expect(snapshot.totalCents).toBe(23400);
    expect(snapshot.depositCents).toBe(7020);
    expect(snapshot.lines).toHaveLength(1);
    expect(snapshot.adjustments).toEqual([
      { ruleId: "r-city", label: "Holiday City Transfer Discount", amountCents: -2600 },
    ]);
  });

  it("labels rental pricing line item according to driverOption", () => {
    const withDriver = calculateRentalPrice({
      vehicleName: "Suzuki Jimny 4WD",
      vehicleId: "veh-jimny",
      vehicleCategory: "jeep_4wd",
      dailyPriceCents: 11000,
      startAt: parseNepalDateTime("2026-06-10", "09:00"),
      endAt: parseNepalDateTime("2026-06-11", "09:00"),
      drivingArea: "within_valley",
      outsideValleySurchargePercent: 15,
      paymentMode: "full",
      depositPercent: 30,
      rules: [],
    });
    expect(withDriver.lines[0]?.label).toBe("Suzuki Jimny 4WD (driver included)");

    const selfDrive = calculateRentalPrice({
      vehicleName: "Suzuki Jimny 4WD",
      vehicleId: "veh-jimny",
      vehicleCategory: "jeep_4wd",
      dailyPriceCents: 11000,
      startAt: parseNepalDateTime("2026-06-10", "09:00"),
      endAt: parseNepalDateTime("2026-06-11", "09:00"),
      drivingArea: "within_valley",
      driverOption: "self_drive",
      outsideValleySurchargePercent: 15,
      paymentMode: "full",
      depositPercent: 30,
      rules: [],
    });
    expect(selfDrive.lines[0]?.label).toBe("Suzuki Jimny 4WD (self-drive)");
  });
});
