import { describe, expect, it } from "vitest";
import {
  adminCreateDirectQuotationSchema,
  adminCreateQuotePaymentLinkSchema,
  adminQuotationFilterSchema,
  buildQuotationPricingLines,
  calculateQuotationTotalCents,
  quotationItemInputSchema,
  quotationItemsListSchema,
} from "@/server/validators/admin";

const baseQuoteInput = {
  inquiryId: "11111111-1111-4111-8111-111111111111",
  pickupLocation: "Tribhuvan International Airport, Kathmandu",
  dropoffLocation: "Lakeside, Pokhara",
  startDate: "2027-02-10",
  endDate: "2027-02-15",
  passengers: 4,
  summaryLabel: "Toyota Land Cruiser 4WD — 5 Days with Driver",
  notes: "Includes local driver, fuel, and highway tolls.",
};

describe("quotation itemization helpers & validation", () => {
  it("calculates server-side total in integer AUD cents", () => {
    expect(
      calculateQuotationTotalCents([
        { name: "Private 4WD Land Cruiser (5 days)", priceCents: 75000 },
        { name: "Airport pickup", priceCents: 4500 },
        { name: "Driver & fuel (included)", priceCents: 0 },
      ]),
    ).toBe(79500);
    expect(calculateQuotationTotalCents([])).toBe(0);
  });

  it("maps itemized quotation items into booking pricingSnapshot lines and falls back for legacy quotes", () => {
    const itemizedLines = buildQuotationPricingLines({
      summaryLabel: "Pokhara Trip",
      amountCents: 79500,
      items: [
        { name: "Private 4WD Land Cruiser (5 days)", priceCents: 75000 },
        { name: "Airport pickup", priceCents: 4500 },
        { name: "Driver & fuel", priceCents: 0 },
      ],
    });

    expect(itemizedLines).toEqual([
      {
        label: "Private 4WD Land Cruiser (5 days)",
        quantity: 1,
        unitCents: 75000,
        totalCents: 75000,
      },
      {
        label: "Airport pickup",
        quantity: 1,
        unitCents: 4500,
        totalCents: 4500,
      },
      {
        label: "Driver & fuel",
        quantity: 1,
        unitCents: 0,
        totalCents: 0,
      },
    ]);

    const legacyLines = buildQuotationPricingLines({
      summaryLabel: "Legacy Custom Transfer",
      amountCents: 32000,
    });
    expect(legacyLines).toEqual([
      {
        label: "Legacy Custom Transfer",
        quantity: 1,
        unitCents: 32000,
        totalCents: 32000,
      },
    ]);

    const emptyItemsLines = buildQuotationPricingLines({
      summaryLabel: "Fallback Summary",
      amountCents: 15000,
      items: [],
    });
    expect(emptyItemsLines).toEqual([
      {
        label: "Fallback Summary",
        quantity: 1,
        unitCents: 15000,
        totalCents: 15000,
      },
    ]);
  });

  it("validates individual line items and enforces list bounds", () => {
    const valid = quotationItemInputSchema.safeParse({
      name: "  Chitwan safari transfer  ",
      priceCents: "18500",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data).toEqual({
        name: "Chitwan safari transfer",
        priceCents: 18500,
      });
    }

    expect(
      quotationItemInputSchema.safeParse({ name: "   ", priceCents: 5000 })
        .success,
    ).toBe(false);
    expect(
      quotationItemInputSchema.safeParse({ name: "Driver", priceCents: -1 })
        .success,
    ).toBe(false);
    expect(
      quotationItemInputSchema.safeParse({ name: "Driver", priceCents: 100.5 })
        .success,
    ).toBe(false);

    expect(quotationItemsListSchema.safeParse([]).success).toBe(false);
    const tooMany = Array.from({ length: 31 }, (_, i) => ({
      name: `Item ${i + 1}`,
      priceCents: 100,
    }));
    expect(quotationItemsListSchema.safeParse(tooMany).success).toBe(false);
  });

  it("computes amountCents server-side from items and ignores tampered client amountCents", () => {
    const items = [
      { name: "Private 4WD Land Cruiser (5 days)", priceCents: 75000 },
      { name: "Airport pickup", priceCents: 4500 },
      { name: "Driver & fuel", priceCents: 0 },
    ];

    for (const tampered of [undefined, 100, 1, 0, -500, 999_999]) {
      const res = adminCreateQuotePaymentLinkSchema.safeParse({
        ...baseQuoteInput,
        items,
        amountCents: tampered,
      });
      expect(res.success).toBe(true);
      if (res.success) {
        expect(res.data.amountCents).toBe(79500);
        expect(res.data.items).toEqual(items);
      }
    }
  });

  it("allows $0 included items when the combined invoice total is at least $1.00 AUD", () => {
    const res = adminCreateQuotePaymentLinkSchema.safeParse({
      ...baseQuoteInput,
      items: [
        { name: "Base vehicle hire", priceCents: 100 },
        { name: "Child seat (complimentary)", priceCents: 0 },
        { name: "Bottled water", priceCents: 0 },
      ],
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.amountCents).toBe(100);
      expect(res.data.items).toHaveLength(3);
    }
  });

  it("rejects empty items arrays, totals below 100 cents, and totals above 50,000,000 cents", () => {
    const emptyItems = adminCreateQuotePaymentLinkSchema.safeParse({
      ...baseQuoteInput,
      items: [],
      amountCents: 25000,
    });
    expect(emptyItems.success).toBe(false);

    const zeroTotal = adminCreateQuotePaymentLinkSchema.safeParse({
      ...baseQuoteInput,
      items: [{ name: "Complimentary transfer", priceCents: 0 }],
    });
    expect(zeroTotal.success).toBe(false);
    if (!zeroTotal.success) {
      expect(zeroTotal.error.issues[0]?.message).toContain("$1.00 AUD");
    }

    const belowDollar = adminCreateQuotePaymentLinkSchema.safeParse({
      ...baseQuoteInput,
      items: [
        { name: "Part A", priceCents: 40 },
        { name: "Part B", priceCents: 59 },
      ],
    });
    expect(belowDollar.success).toBe(false);

    const aboveMax = adminCreateQuotePaymentLinkSchema.safeParse({
      ...baseQuoteInput,
      items: [
        { name: "Charter A", priceCents: 30_000_000 },
        { name: "Charter B", priceCents: 25_000_000 },
      ],
    });
    expect(aboveMax.success).toBe(false);
  });

  it("rejects blank item names and negative prices inside quotation items", () => {
    const blankName = adminCreateQuotePaymentLinkSchema.safeParse({
      ...baseQuoteInput,
      items: [
        { name: "   ", priceCents: 5000 },
        { name: "Driver", priceCents: 5000 },
      ],
    });
    expect(blankName.success).toBe(false);

    const negativePrice = adminCreateQuotePaymentLinkSchema.safeParse({
      ...baseQuoteInput,
      items: [
        { name: "Vehicle hire", priceCents: 25000 },
        { name: "Negative discount", priceCents: -5000 },
      ],
    });
    expect(negativePrice.success).toBe(false);
  });

  it("remains backwards-compatible with legacy callers passing only amountCents", () => {
    const legacy = adminCreateQuotePaymentLinkSchema.safeParse({
      ...baseQuoteInput,
      amountCents: 42000,
    });
    expect(legacy.success).toBe(true);
    if (legacy.success) {
      expect(legacy.data.amountCents).toBe(42000);
      expect(legacy.data.items).toBeUndefined();
    }

    const missingBoth = adminCreateQuotePaymentLinkSchema.safeParse({
      ...baseQuoteInput,
    });
    expect(missingBoth.success).toBe(false);

    const legacyTooLow = adminCreateQuotePaymentLinkSchema.safeParse({
      ...baseQuoteInput,
      amountCents: 99,
    });
    expect(legacyTooLow.success).toBe(false);

    const legacyFloat = adminCreateQuotePaymentLinkSchema.safeParse({
      ...baseQuoteInput,
      amountCents: 120.5,
    });
    expect(legacyFloat.success).toBe(false);
  });
});

const baseDirectQuoteInput = {
  customerName: "  Sita Gurung  ",
  customerEmail: "  Sita.Gurung@Example.COM ",
  customerPhone: " +61 412 345 678 ",
  summaryLabel: "Private 4WD Kathmandu → Pokhara",
  pickupLocation: "Tribhuvan International Airport, Kathmandu",
  dropoffLocation: "Lakeside, Pokhara",
  startDate: "2027-03-10",
  endDate: "2027-03-14",
  passengers: 3,
  items: [
    { name: "Toyota Land Cruiser 4WD (4 days)", priceCents: 60000 },
    { name: "Airport meet & greet", priceCents: 3500 },
    { name: "Driver & fuel (included)", priceCents: 0 },
  ],
  notes: "Includes driver accommodation and highway tolls.",
  adminNotes: "Phone enquiry from Sydney caller.",
};

describe("direct quotation validation & filter schema", () => {
  it("normalizes customer fields and calculates amountCents server-side (ignoring tampered amountCents)", () => {
    const res = adminCreateDirectQuotationSchema.safeParse({
      ...baseDirectQuoteInput,
      amountCents: 100,
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.customerName).toBe("Sita Gurung");
      expect(res.data.customerEmail).toBe("sita.gurung@example.com");
      expect(res.data.customerPhone).toBe("+61 412 345 678");
      expect(res.data.amountCents).toBe(63500);
      expect(res.data.items).toHaveLength(3);
      expect(res.data.notes).toBe("Includes driver accommodation and highway tolls.");
      expect(res.data.adminNotes).toBe("Phone enquiry from Sydney caller.");
    }
  });

  it("allows optional blank phone, notes, and adminNotes and coerces them to undefined", () => {
    const res = adminCreateDirectQuotationSchema.safeParse({
      ...baseDirectQuoteInput,
      customerPhone: "   ",
      notes: "",
      adminNotes: "  ",
      endDate: baseDirectQuoteInput.startDate,
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.customerPhone).toBeUndefined();
      expect(res.data.notes).toBeUndefined();
      expect(res.data.adminNotes).toBeUndefined();
    }
  });

  it("rejects invalid email, short phone, endDate before startDate, and invalid item totals", () => {
    expect(
      adminCreateDirectQuotationSchema.safeParse({
        ...baseDirectQuoteInput,
        customerEmail: "not-an-email",
      }).success,
    ).toBe(false);

    expect(
      adminCreateDirectQuotationSchema.safeParse({
        ...baseDirectQuoteInput,
        customerPhone: "123",
      }).success,
    ).toBe(false);

    const badDates = adminCreateDirectQuotationSchema.safeParse({
      ...baseDirectQuoteInput,
      startDate: "2027-03-15",
      endDate: "2027-03-14",
    });
    expect(badDates.success).toBe(false);
    if (!badDates.success) {
      expect(badDates.error.issues[0]?.path).toEqual(["endDate"]);
    }

    expect(
      adminCreateDirectQuotationSchema.safeParse({
        ...baseDirectQuoteInput,
        items: [],
      }).success,
    ).toBe(false);

    expect(
      adminCreateDirectQuotationSchema.safeParse({
        ...baseDirectQuoteInput,
        items: [{ name: "Included", priceCents: 0 }],
      }).success,
    ).toBe(false);

    expect(
      adminCreateDirectQuotationSchema.safeParse({
        ...baseDirectQuoteInput,
        items: [
          { name: "Charter A", priceCents: 30_000_000 },
          { name: "Charter B", priceCents: 25_000_000 },
        ],
      }).success,
    ).toBe(false);
  });

  it("validates admin quotation filters and defaults page to 1", () => {
    const defaults = adminQuotationFilterSchema.parse({});
    expect(defaults).toEqual({ page: 1 });

    const filtered = adminQuotationFilterSchema.parse({
      status: "quoted",
      q: "  Pokhara  ",
      page: "3",
    });
    expect(filtered).toEqual({ status: "quoted", q: "Pokhara", page: 3 });

    expect(
      adminQuotationFilterSchema.safeParse({ status: "new" }).success,
    ).toBe(false);
  });
});
