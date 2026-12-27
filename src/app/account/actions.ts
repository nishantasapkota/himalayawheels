"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSession, requireUser } from "@/server/auth/session";
import {
  readBrowserHoldIds,
  rememberBrowserHold,
} from "@/server/checkout-hold-cookie";
import { enforceActionRateLimit } from "@/server/integrations/ratelimit";
import {
  cancelBookingByCustomer,
  createCheckoutFromInquiryQuotation,
  updateCustomerProfileName,
} from "@/server/services/customer.service";
import { couponCodeField } from "@/server/validators/booking";

const cancelSchema = z.object({
  reference: z.string().trim().min(5).max(30),
  guestToken: z.string().trim().max(128).optional(),
  reason: z.string().trim().max(300).optional(),
});

const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(80, "Name must be 80 characters or fewer."),
});

export async function updateCustomerProfileAction(
  input: unknown,
): Promise<{ ok: true; name: string } | { ok: false; error: string }> {
  const rl = await enforceActionRateLimit("update_profile", 15, 600);
  if (!rl.allowed) {
    return {
      ok: false,
      error: "Too many requests. Please try again in a few minutes.",
    };
  }

  const parsed = updateProfileSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Please enter a valid name.",
    };
  }

  let session;
  try {
    session = await requireUser();
  } catch {
    return { ok: false, error: "Please sign in again to update your profile." };
  }

  const updated = await updateCustomerProfileName(
    session.user.id,
    parsed.data.name,
  );
  if (!updated) {
    return { ok: false, error: "Could not find your account." };
  }

  revalidatePath("/account", "layout");
  revalidatePath("/account");
  revalidatePath("/account/profile");
  return { ok: true, name: updated.name };
}

export async function cancelCustomerBookingAction(
  input: unknown,
): Promise<
  { ok: true; freeCancellationEligible: boolean } | { ok: false; error: string }
> {
  const rl = await enforceActionRateLimit("cancel_booking", 10, 600);
  if (!rl.allowed) {
    return {
      ok: false,
      error: "Too many requests. Please try again in a few minutes.",
    };
  }

  const parsed = cancelSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid cancellation request." };
  }

  const session = await getSession();
  const result = await cancelBookingByCustomer({
    reference: parsed.data.reference,
    actorUserId: session?.user.id,
    actorEmail: session?.user.email,
    guestToken: parsed.data.guestToken,
    reason: parsed.data.reason,
  });

  if (result.ok) {
    revalidatePath("/account");
    revalidatePath(`/booking/${parsed.data.reference}`);
  }

  return result;
}

const quotationCheckoutSchema = z.object({
  inquiryId: z.string().uuid("Invalid inquiry reference."),
  customerPhone: z.string().trim().max(30).optional(),
  couponCode: couponCodeField,
});

export async function checkoutInquiryQuotationAction(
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

  const parsed = quotationCheckoutSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid quotation request." };
  }

  let session;
  try {
    session = await requireUser();
  } catch {
    return { ok: false, error: "Please sign in to proceed to checkout." };
  }

  const result = await createCheckoutFromInquiryQuotation({
    inquiryId: parsed.data.inquiryId,
    userId: session.user.id,
    userEmail: session.user.email,
    customerPhone: parsed.data.customerPhone,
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
