"use server";

import { getSession, staffEnquiryBlockedError } from "@/server/auth/session";
import {
  readBrowserHoldIds,
  rememberBrowserHold,
} from "@/server/checkout-hold-cookie";
import type { PricingSnapshot } from "@/server/db/schema";
import {
  enforceActionRateLimit,
  enforcePublicInquiryEmailLimits,
} from "@/server/integrations/ratelimit";
import {
  createBookingAndCheckout,
  createCustomQuoteInquiry,
  type CreateBookingResult,
} from "@/server/services/booking.service";
import {
  createTransferInquiry,
  createVehicleRentalInquiry,
} from "@/server/services/inquiry.service";
import {
  NoFixedRateError,
  quoteBookingFromDb,
} from "@/server/services/pricing.service";
import {
  pricePreviewInputSchema,
  type CheckoutBookingInput,
  type CustomTripQuoteInput,
  type PricePreviewInput,
} from "@/server/validators/booking";
import type {
  TransferInquiryInput,
  VehicleRentalInquiryInput,
} from "@/server/validators/inquiry";

export type PricePreviewActionResult =
  | {
      ok: true;
      snapshot: PricingSnapshot;
      amountDueNowCents: number;
      paymentMode: "full" | "deposit";
    }
  | { ok: false; error: string; requiresEnquiry?: boolean };

export async function previewPriceAction(
  input: PricePreviewInput,
): Promise<PricePreviewActionResult> {
  const parsed = pricePreviewInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        "Select valid dates and options to calculate pricing.",
    };
  }

  try {
    const quoted = await quoteBookingFromDb(parsed.data);
    return {
      ok: true,
      snapshot: quoted.snapshot,
      amountDueNowCents: quoted.amountDueNowCents,
      paymentMode: quoted.paymentMode,
    };
  } catch (err) {
    if (err instanceof NoFixedRateError) {
      return {
        ok: false,
        error: err.message,
        requiresEnquiry: true,
      };
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Could not calculate price.",
    };
  }
}

export type CheckoutBookingActionResult =
  | { ok: true; reference: string; checkoutUrl: string }
  | Extract<CreateBookingResult, { ok: false }>;

/**
 * Starts Stripe Checkout for a fixed-price booking. Signing in is optional: guests pay
 * with the email they type, signed-in customers always book under their account email.
 */
export async function createCheckoutBookingAction(
  input: CheckoutBookingInput,
): Promise<CheckoutBookingActionResult> {
  const rl = await enforceActionRateLimit("booking_checkout", 10, 600);
  if (!rl.allowed) {
    return {
      ok: false,
      error:
        "Too many booking attempts. Please wait a few minutes and try again.",
    };
  }
  const session = await getSession();
  const browserHoldIds = await readBrowserHoldIds();
  const result = session?.user
    ? await createBookingAndCheckout(
        input,
        session.user.id,
        session.user.email,
        browserHoldIds,
      )
    : await createBookingAndCheckout(input, null, null, browserHoldIds);
  if (!result.ok) return result;
  await rememberBrowserHold(result.bookingId);
  return {
    ok: true,
    reference: result.reference,
    checkoutUrl: result.checkoutUrl,
  };
}

export async function submitCustomQuoteAction(
  input: CustomTripQuoteInput,
): Promise<{ ok: true; inquiryId: string } | { ok: false; error: string }> {
  const staffBlocked = await staffEnquiryBlockedError();
  if (staffBlocked) return { ok: false, error: staffBlocked };
  const rl = await enforceActionRateLimit("custom_quote", 5, 600);
  if (!rl.allowed) {
    return {
      ok: false,
      error:
        "Too many quote requests. Please wait a few minutes and try again.",
    };
  }
  const shared = await enforcePublicInquiryEmailLimits(input?.customerEmail);
  if (!shared.allowed) {
    return {
      ok: false,
      error:
        "Too many quote requests. Please wait a few minutes and try again.",
    };
  }
  return createCustomQuoteInquiry(input);
}

export async function submitVehicleRentalInquiryAction(
  input: VehicleRentalInquiryInput,
): Promise<{ ok: true; inquiryId: string } | { ok: false; error: string }> {
  const staffBlocked = await staffEnquiryBlockedError();
  if (staffBlocked) return { ok: false, error: staffBlocked };
  const rl = await enforceActionRateLimit("vehicle_rental_inquiry", 5, 600);
  if (!rl.allowed) {
    return {
      ok: false,
      error:
        "Too many rental enquiries submitted recently. Please wait a few minutes and try again.",
    };
  }
  const shared = await enforcePublicInquiryEmailLimits(input?.customerEmail);
  if (!shared.allowed) {
    return {
      ok: false,
      error:
        "Too many rental enquiries submitted recently. Please wait a few minutes and try again.",
    };
  }
  return createVehicleRentalInquiry(input);
}

export async function submitTransferInquiryAction(
  input: TransferInquiryInput,
): Promise<{ ok: true; inquiryId: string } | { ok: false; error: string }> {
  const staffBlocked = await staffEnquiryBlockedError();
  if (staffBlocked) return { ok: false, error: staffBlocked };
  const rl = await enforceActionRateLimit("transfer_inquiry", 5, 600);
  if (!rl.allowed) {
    return {
      ok: false,
      error:
        "Too many transfer enquiries submitted recently. Please wait a few minutes and try again.",
    };
  }
  const shared = await enforcePublicInquiryEmailLimits(input?.customerEmail);
  if (!shared.allowed) {
    return {
      ok: false,
      error:
        "Too many transfer enquiries submitted recently. Please wait a few minutes and try again.",
    };
  }
  return createTransferInquiry(input);
}
