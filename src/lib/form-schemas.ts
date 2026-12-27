import { z } from "zod";
import { CUSTOM_ADDRESS_OPTION } from "@/lib/constants";
import { toNepalDateString } from "@/lib/nepal-time";
import { airportTransferBookingInputSchema } from "@/server/validators/booking";
import { flightInquirySchema } from "@/server/validators/inquiry";

/**
 * Schemas for live, in-browser form validation. They build on the server validators so the two
 * agree on the rules; the server still validates every submission itself.
 */

function countField(min: number, max: number, minMessage: string, maxMessage: string) {
  return z.coerce
    .number("Enter a number")
    .int("Enter a whole number")
    .min(min, minMessage)
    .max(max, maxMessage);
}

const { customerName, customerEmail, customerPhone } = airportTransferBookingInputSchema.shape;

export const bookingFieldSchemas = {
  customerName,
  customerEmail,
  customerPhone,
  luggageCount: countField(0, 40, "Bags can't be negative", "Enter 40 bags or fewer"),
  tripDays: countField(1, 60, "Enter at least 1 day", "Enter 60 days or fewer"),
  adults: countField(1, 20, "Enter at least 1 adult", "Enter 20 adults or fewer"),
  children: countField(0, 20, "Children can't be negative", "Enter 20 children or fewer"),
  infants: countField(0, 10, "Infants can't be negative", "Enter 10 infants or fewer"),
};

export function passengersSchema(max: number) {
  return countField(1, max, "Enter at least 1 passenger", `Enter ${max} passengers or fewer`);
}

/** Adds an error worked out from other fields, such as the chosen vehicle's limit. */
export function withFieldError(schema: z.ZodType, message: string | undefined): z.ZodType {
  return message ? schema.refine(() => false, message) : schema;
}

const locationSchema = z
  .string()
  .trim()
  .min(2, "Enter at least 2 characters")
  .max(200, "Enter 200 characters or fewer")
  .refine((v) => v !== CUSTOM_ADDRESS_OPTION, "Enter a custom address");

export const requiredLocationSchema = locationSchema;
export const optionalLocationSchema = z.union([z.literal(""), locationSchema]);

export function matchingEmailSchema(email: string) {
  return z
    .string()
    .min(1, "Type your email address again")
    .refine(
      (v) => v.trim().toLowerCase() === email.trim().toLowerCase(),
      "The email addresses don't match.",
    );
}

export const flightInquiryFormSchema = flightInquirySchema
  .extend({
    departureDate: z.string().min(1, "Choose a departure date"),
    adults: bookingFieldSchemas.adults,
    children: bookingFieldSchemas.children,
    infants: bookingFieldSchemas.infants,
  })
  .superRefine((data, ctx) => {
    if (data.departureDate && data.departureDate < toNepalDateString(new Date())) {
      ctx.addIssue({
        code: "custom",
        path: ["departureDate"],
        message: "Departure date cannot be in the past.",
      });
    }
    if (
      data.tripType === "return" &&
      data.returnDate &&
      data.departureDate &&
      data.returnDate < data.departureDate
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["returnDate"],
        message: "Return date cannot be before departure date.",
      });
    }
  });

// Same limits as `emailAndPassword` in src/server/auth/index.ts.
const newPasswordField = z
  .string()
  .min(12, "Password must be at least 12 characters long.")
  .max(128, "Password must be 128 characters or fewer.");

export const signUpFormSchema = z.object({
  name: z.string().trim().min(1, "Please enter your name"),
  email: z.email("Please enter a valid email address"),
  password: newPasswordField,
});

export const resetPasswordFormSchema = z
  .object({
    newPassword: newPasswordField,
    confirmPassword: z.string().min(1, "Type your new password again."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });
