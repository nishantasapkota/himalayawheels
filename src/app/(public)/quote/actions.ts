"use server";

import { z } from "zod";
import { getSession } from "@/server/auth/session";
import {
  readBrowserHoldIds,
  rememberBrowserHold,
} from "@/server/checkout-hold-cookie";
import { enforceActionRateLimit } from "@/server/integrations/ratelimit";
import { createCheckoutFromGuestQuotation } from "@/server/services/customer.service";

const guestQuotationCheckoutSchema = z.object({
  inquiryId: z.string().uuid("Invalid inquiry reference."),
  token: z.string().trim().min(1).max(128),
  customerPhone: z.string().trim().max(30).optional(),
});

export async function checkoutGuestQuotationAction(
  input: unknown,
): Promise<
  | { ok: true; checkoutUrl: string; reference: string }
  | { ok: false; error: string }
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
  });
  if (!result.ok) return result;
  await rememberBrowserHold(result.bookingId);
  return {
    ok: true,
    checkoutUrl: result.checkoutUrl,
    reference: result.reference,
  };
}
