"use server";

import crypto from "node:crypto";
import { after } from "next/server";
import { z } from "zod";
import { enforceActionRateLimit, getRateLimiter } from "@/server/integrations/ratelimit";
import { resendGuestBookingLinkIfMatch } from "@/server/services/customer.service";

const findBookingSchema = z.object({
  reference: z.string().trim().min(5).max(30),
  email: z.email("Please enter a valid email address").max(180),
  // Honeypot field: real users never see or fill this.
  website: z.string().max(0).optional(),
});

const SAME_ANSWER =
  "If that reference and email match a booking, we've sent the booking link to that email. It can take a few minutes to arrive.";

export async function requestBookingLinkAction(
  input: unknown,
): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const rl = await enforceActionRateLimit("find_booking", 5, 600);
  if (!rl.allowed) {
    return { ok: false, error: "Too many requests. Please wait a few minutes and try again." };
  }

  const parsed = findBookingSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the details." };
  }
  if (parsed.data.website) return { ok: true, message: SAME_ANSWER };

  const email = parsed.data.email.trim().toLowerCase();
  const recipientHash = crypto.createHash("sha256").update(email).digest("hex");
  const perRecipient = await getRateLimiter().limit(
    `booking_link_recipient:${recipientHash}`,
    3,
    3600,
  );
  if (!perRecipient.allowed) return { ok: true, message: SAME_ANSWER };

  // Look up and send after the response, so the reply takes the same time whether or not
  // the details matched a booking.
  const { reference } = parsed.data;
  after(async () => {
    try {
      await resendGuestBookingLinkIfMatch({ reference, email });
    } catch (err) {
      console.error("[find-booking] Failed to resend booking link:", err);
    }
  });

  return { ok: true, message: SAME_ANSWER };
}
