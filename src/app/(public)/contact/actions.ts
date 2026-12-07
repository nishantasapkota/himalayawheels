"use server";

import { staffEnquiryBlockedError } from "@/server/auth/session";
import {
  enforceActionRateLimit,
  enforcePublicInquiryEmailLimits,
} from "@/server/integrations/ratelimit";
import { createContactInquiry, createFlightInquiry } from "@/server/services/inquiry.service";
import type { ContactInquiryInput, FlightInquiryInput } from "@/server/validators/inquiry";

export async function submitContactInquiryAction(
  input: ContactInquiryInput,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const staffBlocked = await staffEnquiryBlockedError();
  if (staffBlocked) return { ok: false, error: staffBlocked };
  const rl = await enforceActionRateLimit("contact_inquiry", 5, 600);
  if (!rl.allowed) {
    return { ok: false, error: "Too many messages sent recently. Please try again in a few minutes." };
  }
  const shared = await enforcePublicInquiryEmailLimits(null);
  if (!shared.allowed) {
    return { ok: false, error: "Too many messages sent recently. Please try again in a few minutes." };
  }
  return createContactInquiry(input);
}

export async function submitFlightInquiryAction(
  input: FlightInquiryInput,
): Promise<{ ok: true; inquiryId: string } | { ok: false; error: string }> {
  const staffBlocked = await staffEnquiryBlockedError();
  if (staffBlocked) return { ok: false, error: staffBlocked };
  const rl = await enforceActionRateLimit("flight_inquiry", 5, 600);
  if (!rl.allowed) {
    return { ok: false, error: "Too many inquiries sent recently. Please try again in a few minutes." };
  }
  const shared = await enforcePublicInquiryEmailLimits(input?.email);
  if (!shared.allowed) {
    return { ok: false, error: "Too many inquiries sent recently. Please try again in a few minutes." };
  }
  return createFlightInquiry(input);
}
