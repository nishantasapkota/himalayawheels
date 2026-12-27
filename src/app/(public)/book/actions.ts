"use server";

import { INVALID_COUPON_MESSAGE } from "@/lib/coupons";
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
import { previewCoupon, type AppliedCoupon } from "@/server/services/coupon.service";
import {
  createTransferInquiry,
  createVehicleRentalInquiry,
} from "@/server/services/inquiry.service";
import {
  NoFixedRateError,
  quoteBookingFromDb,
} from "@/server/services/pricing.service";
import {
  couponCodeField,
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
      /** Set when the requested coupon applies; the prices above already include it. */
      coupon?: AppliedCoupon;
      /** Why the requested coupon doesn't apply; the prices above are without it. */
      couponError?: string;
    }
  | { ok: false; error: string; requiresEnquiry?: boolean };

export async function previewPriceAction(
  input: PricePreviewInput,
  couponCode?: string,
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
    const price = {
      ok: true as const,
      snapshot: quoted.snapshot,
      amountDueNowCents: quoted.amountDueNowCents,
      paymentMode: quoted.paymentMode,
    };
    // Rentals are priced as an estimate only; coupons apply when their quotation is paid.
    if (!couponCode || parsed.data.serviceType === "rental") return price;

    const parsedCode = couponCodeField.safeParse(couponCode);
    if (!parsedCode.success || !parsedCode.data) {
      return { ...price, couponError: INVALID_COUPON_MESSAGE };
    }
    // Stops codes being guessed in bulk. The price itself is still returned.
    const rl = await enforceActionRateLimit("coupon_check", 60, 600);
    if (!rl.allowed) {
      return {
        ...price,
        couponError: "Too many coupon attempts. Please wait a few minutes and try again.",
      };
    }
    const session = await getSession();
    const applied = await previewCoupon({
      code: parsedCode.data,
      target: parsed.data.serviceType === "tour" ? "tour" : "transfer",
      snapshot: quoted.snapshot,
      paymentMode: quoted.paymentMode,
      depositPercent: quoted.settings.depositPercent,
      email: session?.user.email ?? null,
      userId: session?.user.id ?? null,
      browserHoldIds: await readBrowserHoldIds(),
    });
    if (!applied.ok) return { ...price, couponError: applied.error };
    return {
      ...price,
      snapshot: applied.snapshot,
      amountDueNowCents: applied.amountDueNowCents,
      coupon: applied.coupon,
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
