"use server";

import { z } from "zod";
import { INVALID_COUPON_MESSAGE } from "@/lib/coupons";
import { getSession } from "@/server/auth/session";
import {
  readBrowserHoldIds,
  rememberBrowserHold,
} from "@/server/checkout-hold-cookie";
import { enforceActionRateLimit } from "@/server/integrations/ratelimit";
import type { AppliedCoupon } from "@/server/services/coupon.service";
import {
  createCheckoutFromGuestQuotation,
  previewQuotationCoupon,
} from "@/server/services/customer.service";
import { couponCodeField } from "@/server/validators/booking";

const guestQuotationCheckoutSchema = z.object({
  inquiryId: z.string().uuid("Invalid inquiry reference."),
  token: z.string().trim().min(1).max(128),
  customerPhone: z.string().trim().max(30).optional(),
  couponCode: couponCodeField,
});

const previewCouponSchema = z.object({
  inquiryId: z.string().uuid(),
  /** Omitted on the account page, where the signed-in email must match the enquiry. */
  token: z.string().trim().min(1).max(128).optional(),
  couponCode: z.string().trim().min(1).max(40),
});

/** Checks a coupon against a quotation, for the guest link or the signed-in customer. */
export async function previewQuotationCouponAction(
  input: unknown,
): Promise<
  | { ok: true; coupon: AppliedCoupon; totalCents: number }
  | { ok: false; error: string }
> {
  const rl = await enforceActionRateLimit("coupon_check", 60, 600);
  if (!rl.allowed) {
    return {
      ok: false,
      error: "Too many coupon attempts. Please wait a few minutes and try again.",
    };
  }

  const parsed = previewCouponSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: INVALID_COUPON_MESSAGE };

  const session = await getSession();
  return previewQuotationCoupon({
    inquiryId: parsed.data.inquiryId,
    couponCode: parsed.data.couponCode,
    guestToken: parsed.data.token,
    userId: session?.user.id ?? null,
    userEmail: session?.user.email ?? null,
    browserHoldIds: await readBrowserHoldIds(),
  });
}

export async function checkoutGuestQuotationAction(
  input: unknown,
): Promise<
  | { ok: true; checkoutUrl: string; reference: string }
  | { ok: false; error: string; couponRejected?: boolean }
> {
  const rl = await enforceActionRateLimit("quotation_checkout", 10, 600);
  if (!rl.allowed) {
    return {
      ok: false,
      error: "Too many checkout attempts. Please wait a few minutes.",
    };
  }

  const parsed = guestQuotationCheckoutSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid quotation request." };
  }

  // A signed-in visitor whose email matches still gets the booking linked to their account;
  // the service checks the email, so passing the id here grants nothing on its own.
  const session = await getSession();

  const result = await createCheckoutFromGuestQuotation({
    inquiryId: parsed.data.inquiryId,
    token: parsed.data.token,
    customerPhone: parsed.data.customerPhone,
    userId: session?.user.id ?? null,
    userEmail: session?.user.email ?? null,
    browserHoldIds: await readBrowserHoldIds(),
    couponCode: parsed.data.couponCode,
  });
  if (!result.ok) return result;
  await rememberBrowserHold(result.bookingId);
  return {
    ok: true,
    checkoutUrl: result.checkoutUrl,
    reference: result.reference,
  };
}
