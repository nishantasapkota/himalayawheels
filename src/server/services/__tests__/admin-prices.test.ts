import { describe, expect, it } from "vitest";
import { auditMetadataForDisplay } from "@/lib/audit-metadata";
import { centsToAudInput } from "@/lib/formatters";
import {
  adminPricingRuleInputSchema,
  adminTourInputSchema,
  adminVehicleInputSchema,
} from "@/server/validators/admin";

const vehicle = {
  slug: "touring-van",
  name: "Touring Van",
  category: "van",
  seatsMin: "6",
  seatsMax: "14",
  bags: "10",
  transmission: "manual",
  fuelType: "diesel",
};
const tour = {
  slug: "valley-tour",
  title: "Valley Tour",
  summary: "A short tour of the valley.",
  description: "A short tour of the valley.",
  durationDays: "4",
  vehicleType: "van",
  maxPassengers: "4",
};
const rule = {
  name: "Peak",
  scope: "all",
  startsOn: "2027-01-01",
  endsOn: "2027-01-31",
};

describe("admin prices are typed in AUD and stored in cents", () => {
  it("converts vehicle and tour prices", () => {
    expect(adminVehicleInputSchema.parse({ ...vehicle, dailyPriceAud: "125" }).dailyPriceCents).toBe(
      12500,
    );
    // 19.99 * 100 is 1998.9999999999998 in floating point.
    expect(
      adminVehicleInputSchema.parse({ ...vehicle, dailyPriceAud: "19.99" }).dailyPriceCents,
    ).toBe(1999);
    expect(adminTourInputSchema.parse({ ...tour, basePriceAud: "1250.50" }).basePriceCents).toBe(
      125050,
    );
  });

  it("refuses a missing price instead of saving zero", () => {
    // A page opened before this change still sends the old cents field.
    for (const input of [{}, { dailyPriceAud: null }, { dailyPriceAud: " " }, { dailyPriceCents: "12500" }]) {
      const result = adminVehicleInputSchema.safeParse({ ...vehicle, ...input });
      expect(result.error?.issues[0]?.message).toBe("Enter a price in AUD.");
    }
    expect(adminTourInputSchema.safeParse({ ...tour, basePriceAud: null }).success).toBe(false);
    expect(adminVehicleInputSchema.parse({ ...vehicle, dailyPriceAud: "0" }).dailyPriceCents).toBe(0);
  });

  it("stores rule percentages as basis points and fixed amounts as cents", () => {
    const parse = (adjustmentType: string, adjustmentAmount: string) =>
      adminPricingRuleInputSchema.parse({ ...rule, adjustmentType, adjustmentAmount })
        .adjustmentValue;
    expect(parse("percent", "15")).toBe(1500);
    expect(parse("percent", "-7.5")).toBe(-750);
    expect(parse("fixed", "150")).toBe(15000);
  });

  it("shows a stored price in an input so saving it again changes nothing", () => {
    for (const cents of [0, 5, 1999, 12500, 125050]) {
      const dailyPriceAud = centsToAudInput(cents);
      expect(adminVehicleInputSchema.parse({ ...vehicle, dailyPriceAud }).dailyPriceCents).toBe(
        cents,
      );
    }
  });
});

describe("auditMetadataForDisplay", () => {
  it("shows money in AUD and leaves everything else alone", () => {
    expect(
      auditMetadataForDisplay({
        slug: "touring-van",
        dailyPriceCents: 12500,
        amountCents: null,
        items: [{ name: "Guide", priceCents: 5050 }],
        addonsCount: 2,
      }),
    ).toEqual({
      slug: "touring-van",
      dailyPrice: "AUD $125",
      amountCents: null,
      items: [{ name: "Guide", price: "AUD $50.50" }],
      addonsCount: 2,
    });
    expect(auditMetadataForDisplay({ discountType: "fixed", discountValue: 2000 })).toMatchObject({
      discountValue: "AUD $20",
    });
    expect(auditMetadataForDisplay({ discountType: "percent", discountValue: 10 })).toMatchObject({
      discountValue: "10%",
    });
    expect(
      auditMetadataForDisplay({ adjustmentType: "percent", adjustmentValue: 1500 }),
    ).toMatchObject({ adjustmentValue: "15%" });
  });
});
