import { describe, expect, it, vi } from "vitest";
import type { PricingSnapshot } from "@/server/db/schema/booking";
import * as emailIntegration from "@/server/integrations/email";
import {
  DEFAULT_BUSINESS_CONTACT,
  renderBookingInvoiceEmail,
  renderQuotationInvoiceEmail,
} from "@/server/integrations/email/invoice-template";
import * as cmsService from "@/server/services/cms.service";
import {
  sendBookingConfirmationEmails,
  sendInquiryQuotationEmail,
  type BookingConfirmationEmailData,
  type InquiryQuotationEmailData,
} from "@/server/services/email.service";

const sampleSnapshot: PricingSnapshot = {
  version: 1,
  currency: "AUD",
  lines: [
    {
      label: "Toyota Land Cruiser Prado (with driver)",
      quantity: 3,
      unitCents: 18000,
      totalCents: 54000,
    },
    {
      label: "Kathmandu Airport Meet & Greet",
      quantity: 1,
      unitCents: 4500,
      totalCents: 4500,
    },
  ],
  adjustments: [
    {
      ruleId: "rule-outside-valley",
      label: "Outside Valley Surcharge (15%)",
      amountCents: 8100,
    },
    {
      ruleId: "rule-early-bird",
      label: "Early Bird Discount",
      amountCents: -2600,
    },
  ],
  totalCents: 64000,
  depositCents: 19200,
  computedAt: "2026-10-01T03:15:00.000Z",
};

function makeBookingData(
  overrides: Partial<BookingConfirmationEmailData> = {},
): BookingConfirmationEmailData {
  return {
    reference: "HW-7K3M9QX2",
    customerName: "Maya Gurung",
    customerEmail: "maya@example.com",
    customerPhone: "+61 412 345 678",
    serviceType: "rental",
    pickupLocation: "Tribhuvan International Airport, Kathmandu",
    dropoffLocation: "Lakeside, Pokhara",
    startAt: new Date("2026-10-10T03:15:00Z"),
    endAt: new Date("2026-10-13T03:15:00Z"),
    totalCents: 64000,
    amountPaidCents: 64000,
    secureBookingUrl: "http://localhost:3000/booking/HW-7K3M9QX2?token=secret-token",
    customerHasAccount: true,
    passengers: 4,
    paymentMode: "full",
    confirmedAt: new Date("2026-10-01T04:15:00Z"),
    vehicleName: "Toyota Land Cruiser Prado",
    tourTitle: null,
    notes: "Child seat requested\nFlight arrives 09:00 NPT",
    pricingSnapshot: sampleSnapshot,
    ...overrides,
  };
}

function makeQuotationData(
  overrides: Partial<InquiryQuotationEmailData> = {},
): InquiryQuotationEmailData {
  return {
    inquiryId: "8d91ab23-4c56-47e8-9101-abcdef123456",
    customerName: "Liam Patel",
    customerEmail: "liam@example.com",
    summaryLabel: "5-Day Upper Mustang 4WD Expedition",
    items: [
      { name: "Private 4WD Land Cruiser (5 days)", priceCents: 120000 },
      { name: "Licensed local mountain driver & fuel", priceCents: 0 },
      { name: "Airport pickup & drop-off", priceCents: 7500 },
    ],
    amountCents: 127500,
    pickupLocation: "Kathmandu (Thamel)",
    dropoffLocation: "Pokhara Airport",
    startDate: "2026-11-05",
    endDate: "2026-11-10",
    passengers: 3,
    notes: "Includes fuel, road tolls, and driver accommodation.\nExcludes national park permits.",
    quotedAt: "2026-10-15T06:30:00.000Z",
    validDays: 30,
    quotationUrl: "http://localhost:3000/quote/8d91ab23-4c56-47e8-9101-abcdef123456?token=qt-tok",
    ...overrides,
  };
}

describe("renderBookingInvoiceEmail", () => {
  it("renders itemized lines, adjustments, PAID IN FULL badge, and trip details in HTML and text", () => {
    const rendered = renderBookingInvoiceEmail({
      ...makeBookingData(),
      signUpUrl: "http://localhost:3000/sign-up?next=%2Faccount%2Fbookings",
    });

    // Header & status badge
    expect(rendered.html).toContain("HIMALAYA WHEELS");
    expect(rendered.html).toContain("BOOKING INVOICE &amp; RECEIPT");
    expect(rendered.html).toContain("HW-7K3M9QX2");
    expect(rendered.html).toContain("PAID IN FULL");
    expect(rendered.html).not.toContain("DEPOSIT PAID");
    expect(rendered.html).toContain("NPT");

    // Bill To & Trip Summary
    expect(rendered.html).toContain("Maya Gurung");
    expect(rendered.html).toContain("maya@example.com");
    expect(rendered.html).toContain("+61 412 345 678");
    expect(rendered.html).toContain("Vehicle Rental");
    expect(rendered.html).toContain("Toyota Land Cruiser Prado");
    expect(rendered.html).toContain("4 passengers");
    expect(rendered.html).toContain("Tribhuvan International Airport, Kathmandu");
    expect(rendered.html).toContain("Lakeside, Pokhara");

    // Itemized lines: Qty shown for qty > 1, omitted for qty === 1
    expect(rendered.html).toContain("Toyota Land Cruiser Prado (with driver)");
    expect(rendered.html).toContain("Qty: 3 &times; AUD $180");
    expect(rendered.html).toContain("AUD $540");
    expect(rendered.html).toContain("Kathmandu Airport Meet &amp; Greet");
    expect(rendered.html).not.toContain("Qty: 1");
    expect(rendered.html).toContain("AUD $45");

    // Adjustments (surcharge + discount)
    expect(rendered.html).toContain("Outside Valley Surcharge (15%)");
    expect(rendered.html).toContain("+AUD $81");
    expect(rendered.html).toContain("Early Bird Discount");
    expect(rendered.html).toContain("-AUD $26");

    // Totals & CTA
    expect(rendered.html).toContain("AUD $640");
    expect(rendered.html).toContain("View Booking Receipt &amp; Manage Trip");
    expect(rendered.html).toContain(
      "http://localhost:3000/booking/HW-7K3M9QX2?token=secret-token",
    );

    // No account nudge when customerHasAccount is true
    expect(rendered.html).not.toContain("Create an account");

    // Notes with preserved line break
    expect(rendered.html).toContain("Child seat requested<br />Flight arrives 09:00 NPT");

    // Plain text parity
    expect(rendered.text).toContain("HIMALAYA WHEELS — BOOKING INVOICE & RECEIPT");
    expect(rendered.text).toContain("Status:     PAID IN FULL");
    expect(rendered.text).toContain("Toyota Land Cruiser Prado (with driver) (Qty: 3 x AUD $180): AUD $540");
    expect(rendered.text).toContain("- Kathmandu Airport Meet & Greet: AUD $45");
    expect(rendered.text).toContain("- Outside Valley Surcharge (15%): +AUD $81");
    expect(rendered.text).toContain("- Early Bird Discount: -AUD $26");
    expect(rendered.text).toContain("Total (AUD):           AUD $640");
    expect(rendered.text).toContain("Amount Paid:           AUD $640");
    expect(rendered.text).toContain("Remaining Balance Due: AUD $0");
    expect(rendered.text).not.toContain("Create an account");
  });

  it("renders DEPOSIT PAID badge, highlighted amber balance due, and account nudge for guest deposits", () => {
    const rendered = renderBookingInvoiceEmail({
      ...makeBookingData({
        paymentMode: "deposit",
        amountPaidCents: 19200,
        customerHasAccount: false,
        tourTitle: "Pokhara Himalayan Sunrise Tour",
        vehicleName: null,
        serviceType: "tour",
      }),
      signUpUrl: "http://localhost:3000/sign-up?next=%2Faccount%2Fbookings",
    });

    expect(rendered.html).toContain("DEPOSIT PAID");
    expect(rendered.html).not.toContain("PAID IN FULL");
    expect(rendered.html).toContain("Remaining Balance Due");
    expect(rendered.html).toContain("AUD $448");
    expect(rendered.html).toContain("background-color:#fffbeb");
    expect(rendered.html).toContain("Pokhara Himalayan Sunrise Tour");
    expect(rendered.html).toContain("Create an account");
    expect(rendered.html).toContain("http://localhost:3000/sign-up?next=%2Faccount%2Fbookings");

    expect(rendered.text).toContain("Status:     DEPOSIT PAID");
    expect(rendered.text).toContain("Amount Paid:           AUD $192");
    expect(rendered.text).toContain("Remaining Balance Due: AUD $448");
    expect(rendered.text).toContain("Create an account with maya@example.com");
  });

  it("falls back gracefully to a single line item when pricingSnapshot is omitted or empty", () => {
    const omitted = renderBookingInvoiceEmail(
      makeBookingData({
        serviceType: "airport_transfer",
        vehicleName: null,
        tourTitle: null,
        totalCents: 5500,
        amountPaidCents: 5500,
        pricingSnapshot: undefined,
      }),
    );

    expect(omitted.html).toContain("Airport Transfer");
    expect(omitted.html).toContain("AUD $55");
    expect(omitted.text).toContain("- Airport Transfer: AUD $55");

    const emptyLines = renderBookingInvoiceEmail(
      makeBookingData({
        serviceType: "city_transfer",
        vehicleName: null,
        tourTitle: null,
        totalCents: 21000,
        amountPaidCents: 21000,
        pricingSnapshot: {
          version: 1,
          currency: "AUD",
          lines: [],
          adjustments: [],
          totalCents: 21000,
          depositCents: 0,
          computedAt: "2026-10-01T03:15:00.000Z",
        },
      }),
    );

    expect(emptyLines.html).toContain("One-Way / City Transfer");
    expect(emptyLines.html).toContain("AUD $210");
    expect(emptyLines.text).toContain("- One-Way / City Transfer: AUD $210");
  });

  it("HTML-escapes untrusted characters across customer, route, notes, and line item fields", () => {
    const xss = '<script>alert("xss")</script>';
    const imgPayload = '<img src=x onerror="steal()">';
    const rendered = renderBookingInvoiceEmail(
      makeBookingData({
        customerName: `Alice ${xss}`,
        pickupLocation: `Kathmandu ${imgPayload}`,
        dropoffLocation: `Pokhara & "Lakeside"`,
        vehicleName: `4WD <b>Prado</b>`,
        notes: `Bring <svg onload=alert(1)>`,
        pricingSnapshot: {
          version: 1,
          currency: "AUD",
          lines: [
            {
              label: `Custom Line ${xss}`,
              quantity: 2,
              unitCents: 5000,
              totalCents: 10000,
            },
          ],
          adjustments: [
            {
              ruleId: null,
              label: `Fee ${imgPayload}`,
              amountCents: 500,
            },
          ],
          totalCents: 10500,
          depositCents: 0,
          computedAt: "2026-10-01T03:15:00.000Z",
        },
      }),
    );

    expect(rendered.html).not.toContain("<script>");
    expect(rendered.html).not.toContain("<img ");
    expect(rendered.html).not.toContain("<svg ");
    expect(rendered.html).not.toContain("<b>Prado</b>");
    expect(rendered.html).toContain("&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;");
    expect(rendered.html).toContain("&lt;img src=x onerror=&quot;steal()&quot;&gt;");
    expect(rendered.html).toContain("Pokhara &amp; &quot;Lakeside&quot;");
    expect(rendered.html).toContain("4WD &lt;b&gt;Prado&lt;/b&gt;");
  });
});

describe("renderQuotationInvoiceEmail", () => {
  it("renders itemized quotation lines, total, notes box, validity, and CTA in HTML and text", () => {
    const rendered = renderQuotationInvoiceEmail(makeQuotationData());

    expect(rendered.html).toContain("HIMALAYA WHEELS");
    expect(rendered.html).toContain("OFFICIAL QUOTATION");
    expect(rendered.html).toContain("AWAITING PAYMENT");
    expect(rendered.html).toContain("QT-8D91AB23");
    expect(rendered.html).toContain("30 days");

    expect(rendered.html).toContain("Liam Patel");
    expect(rendered.html).toContain("liam@example.com");
    expect(rendered.html).toContain("5-Day Upper Mustang 4WD Expedition");
    expect(rendered.html).toContain("Kathmandu (Thamel)");
    expect(rendered.html).toContain("Pokhara Airport");
    expect(rendered.html).toContain("2026-11-05");
    expect(rendered.html).toContain("2026-11-10");
    expect(rendered.html).toContain("3 passengers");

    expect(rendered.html).toContain("Private 4WD Land Cruiser (5 days)");
    expect(rendered.html).toContain("AUD $1,200");
    expect(rendered.html).toContain("Licensed local mountain driver &amp; fuel");
    expect(rendered.html).toContain("AUD $0");
    expect(rendered.html).toContain("Airport pickup &amp; drop-off");
    expect(rendered.html).toContain("AUD $75");
    expect(rendered.html).toContain("AUD $1,275");

    expect(rendered.html).toContain("Inclusions &amp; Notes");
    expect(rendered.html).toContain(
      "Includes fuel, road tolls, and driver accommodation.<br />Excludes national park permits.",
    );
    expect(rendered.html).toContain("Review Quotation &amp; Pay Online");
    expect(rendered.html).toContain(
      "http://localhost:3000/quote/8d91ab23-4c56-47e8-9101-abcdef123456?token=qt-tok",
    );

    expect(rendered.text).toContain("HIMALAYA WHEELS — OFFICIAL QUOTATION");
    expect(rendered.text).toContain("Status:        AWAITING PAYMENT");
    expect(rendered.text).toContain("- Private 4WD Land Cruiser (5 days): AUD $1,200");
    expect(rendered.text).toContain("- Licensed local mountain driver & fuel: AUD $0");
    expect(rendered.text).toContain("- Airport pickup & drop-off: AUD $75");
    expect(rendered.text).toContain("Total (AUD): AUD $1,275");
    expect(rendered.text).toContain("INCLUSIONS & NOTES");
    expect(rendered.text).toContain("sign in with liam@example.com");
  });

  it("falls back to a single summaryLabel line when items are omitted or empty and omits notes box when absent", () => {
    const rendered = renderQuotationInvoiceEmail(
      makeQuotationData({
        items: undefined,
        notes: undefined,
        summaryLabel: "Kathmandu to Pokhara Private SUV",
        amountCents: 21000,
      }),
    );

    expect(rendered.html).toContain("Kathmandu to Pokhara Private SUV");
    expect(rendered.html).toContain("AUD $210");
    expect(rendered.html).not.toContain("Inclusions &amp; Notes");
    expect(rendered.text).toContain("- Kathmandu to Pokhara Private SUV: AUD $210");
    expect(rendered.text).not.toContain("INCLUSIONS & NOTES");

    const emptyItems = renderQuotationInvoiceEmail(
      makeQuotationData({
        items: [],
        summaryLabel: "Chitwan Safari Transfer",
        amountCents: 19000,
      }),
    );
    expect(emptyItems.text).toContain("- Chitwan Safari Transfer: AUD $190");
  });

  it("HTML-escapes malicious content in quotation customer, items, locations, and notes", () => {
    const payload = `<script>alert('pwn')</script>`;
    const rendered = renderQuotationInvoiceEmail(
      makeQuotationData({
        customerName: `Bob ${payload}`,
        summaryLabel: `Trip ${payload}`,
        pickupLocation: `Start <img src=x onerror=alert(1)>`,
        dropoffLocation: `End <b>Now</b>`,
        notes: `Note ${payload}`,
        items: [{ name: `Line ${payload}`, priceCents: 15000 }],
        amountCents: 15000,
      }),
    );

    expect(rendered.html).not.toContain("<script>");
    expect(rendered.html).not.toContain("<img ");
    expect(rendered.html).not.toContain("<b>Now</b>");
    expect(rendered.html).toContain("&lt;script&gt;alert(&#39;pwn&#39;)&lt;/script&gt;");
    expect(rendered.html).toContain("&lt;img src=x onerror=alert(1)&gt;");
  });
});

describe("email.service invoice delivery", () => {
  it("sends customer invoice and formatted admin summary, falling back cleanly when getSiteSettings fails", async () => {
    const sendMock = vi.fn().mockResolvedValue(undefined);
    const providerSpy = vi.spyOn(emailIntegration, "getEmailProvider").mockReturnValue({
      send: sendMock,
    });
    const settingsSpy = vi
      .spyOn(cmsService, "getSiteSettings")
      .mockRejectedValue(new Error("database unavailable in unit test"));

    try {
      await sendBookingConfirmationEmails(makeBookingData());

      expect(sendMock).toHaveBeenCalledTimes(2);
      const [customerMsg, adminMsg] = sendMock.mock.calls.map((call) => call[0]);

      expect(customerMsg.to).toBe("maya@example.com");
      expect(customerMsg.subject).toBe("Booking Confirmed: HW-7K3M9QX2 — Himalaya Wheels");
      expect(customerMsg.html).toContain("BOOKING INVOICE &amp; RECEIPT");
      expect(customerMsg.html).toContain("Perth, WA, Australia &amp; Kathmandu, Nepal");
      expect(customerMsg.html).toContain(DEFAULT_BUSINESS_CONTACT.contactEmail);
      expect(customerMsg.text).toContain(DEFAULT_BUSINESS_CONTACT.businessAddress);
      expect(customerMsg.text).toContain("PAID IN FULL");

      expect(adminMsg.to).toBe("admin@example.com");
      expect(adminMsg.subject).toContain("[Admin] Confirmed Booking HW-7K3M9QX2");
      expect(adminMsg.html).toContain("Himalaya Wheels Admin");
      expect(adminMsg.html).not.toContain("<pre>");
      expect(adminMsg.text).toContain("HW-7K3M9QX2");
    } finally {
      providerSpy.mockRestore();
      settingsSpy.mockRestore();
    }
  });

  it("sends official quotation email with business settings from CMS", async () => {
    const sendMock = vi.fn().mockResolvedValue(undefined);
    const providerSpy = vi.spyOn(emailIntegration, "getEmailProvider").mockReturnValue({
      send: sendMock,
    });
    const settingsSpy = vi.spyOn(cmsService, "getSiteSettings").mockResolvedValue({
      paymentMode: "full",
      depositPercent: 30,
      freeCancellationHours: 24,
      holdMinutes: 30,
      outsideValleySurchargePercent: 15,
      roundTripDiscountPercent: 10,
      contactEmail: "hello@himalayawheels.com.au",
      contactPhone: "+61 8 6000 1234",
      whatsappNumber: "+61400000000",
      businessAddress: "Thamel, Kathmandu & Perth, WA",
    });

    try {
      await sendInquiryQuotationEmail(makeQuotationData());

      expect(sendMock).toHaveBeenCalledTimes(1);
      const msg = sendMock.mock.calls[0][0];
      expect(msg.to).toBe("liam@example.com");
      expect(msg.subject).toBe("Your Himalaya Wheels Quotation — AUD $1,275");
      expect(msg.html).toContain("OFFICIAL QUOTATION");
      expect(msg.html).toContain("hello@himalayawheels.com.au");
      expect(msg.html).toContain("+61 8 6000 1234");
      expect(msg.html).toContain("Thamel, Kathmandu &amp; Perth, WA");
      expect(msg.text).toContain("Private 4WD Land Cruiser (5 days): AUD $1,200");
    } finally {
      providerSpy.mockRestore();
      settingsSpy.mockRestore();
    }
  });
});
