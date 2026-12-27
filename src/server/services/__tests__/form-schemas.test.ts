import { describe, expect, it } from "vitest";
import type { ZodType } from "zod";
import {
  bookingFieldSchemas,
  flightInquiryFormSchema,
  matchingEmailSchema,
  optionalLocationSchema,
  passengersSchema,
  requiredLocationSchema,
  resetPasswordFormSchema,
  signUpFormSchema,
} from "@/lib/form-schemas";

/** The message a form shows: the first issue, optionally for one field. */
function message(schema: ZodType, value: unknown, field?: string): string | undefined {
  const issues = schema.safeParse(value).error?.issues ?? [];
  return (field ? issues.find((issue) => issue.path[0] === field) : issues[0])?.message;
}

const flight = {
  tripType: "return",
  from: "Sydney (SYD)",
  to: "Kathmandu (KTM)",
  departureDate: "2999-05-10",
  returnDate: "2999-05-20",
  adults: 2,
  children: 0,
  infants: 0,
  cabinClass: "economy",
  name: "Alex Sharma",
  email: "alex@example.com",
  phone: "+61 400 000 000",
};

describe("live form schemas", () => {
  it("validates booking fields one at a time", () => {
    expect(message(bookingFieldSchemas.customerPhone, "+61 ")).toMatch(/valid phone/);
    expect(message(bookingFieldSchemas.customerEmail, "alex@")).toMatch(/valid email/);
    expect(message(bookingFieldSchemas.customerName, "A")).toMatch(/full name/);
    expect(message(bookingFieldSchemas.luggageCount, 41)).toBe("Enter 40 bags or fewer");
    expect(message(bookingFieldSchemas.luggageCount, 0)).toBeUndefined();
    expect(message(passengersSchema(6), 0)).toBe("Enter at least 1 passenger");
    expect(message(passengersSchema(6), 7)).toBe("Enter 6 passengers or fewer");
    expect(message(passengersSchema(6), 6)).toBeUndefined();
  });

  it("only allows an empty address where it is optional", () => {
    expect(message(requiredLocationSchema, "")).toBe("Enter at least 2 characters");
    expect(message(optionalLocationSchema, "")).toBeUndefined();
  });

  it("compares confirmation emails without case or outer spaces", () => {
    expect(message(matchingEmailSchema("Alex@example.com"), "alex@example.com ")).toBeUndefined();
    expect(message(matchingEmailSchema("alex@example.com"), "alex@example.org")).toMatch(/don't match/);
  });

  it("checks flight dates even while other fields are still empty", () => {
    expect(message(flightInquiryFormSchema, flight)).toBeUndefined();
    const incomplete = { ...flight, name: "", email: "", returnDate: "2999-05-01" };
    expect(message(flightInquiryFormSchema, incomplete, "returnDate")).toMatch(/before departure/);
    expect(message(flightInquiryFormSchema, { ...incomplete, tripType: "one_way" }, "returnDate")).toBeUndefined();
    expect(message(flightInquiryFormSchema, { ...flight, departureDate: "" }, "departureDate")).toBe(
      "Choose a departure date",
    );
    expect(message(flightInquiryFormSchema, { ...flight, departureDate: "2020-01-01" }, "departureDate")).toMatch(
      /in the past/,
    );
  });

  it("enforces password rules and matching", () => {
    expect(message(signUpFormSchema, { name: "Alex", email: "alex@example.com", password: "short" })).toMatch(
      /at least 12/,
    );
    const mismatch = { newPassword: "a-long-password", confirmPassword: "another-password" };
    expect(message(resetPasswordFormSchema, mismatch, "confirmPassword")).toBe("Passwords do not match.");
  });
});
