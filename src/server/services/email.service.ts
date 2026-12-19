import "server-only";
import { env } from "@/config/env";
import { formatAud } from "@/lib/formatters";
import type { PricingSnapshot } from "@/server/db/schema/booking";
import { getEmailProvider } from "@/server/integrations/email";
import { escapeHtml, singleLine } from "@/server/integrations/email/escape";
import {
  DEFAULT_BUSINESS_CONTACT,
  renderAdminBookingNotificationEmail,
  renderBookingInvoiceEmail,
  renderQuotationInvoiceEmail,
  type BusinessContactDetails,
} from "@/server/integrations/email/invoice-template";
import { getSiteSettings } from "@/server/services/cms.service";

export type BookingConfirmationEmailData = {
  reference: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  serviceType: string;
  pickupLocation: string;
  dropoffLocation: string;
  startAt: Date;
  endAt: Date;
  totalCents: number;
  amountPaidCents: number;
  secureBookingUrl: string;
  /** When false, the email suggests creating an account with this address. */
  customerHasAccount: boolean;
  passengers?: number;
  paymentMode?: "full" | "deposit";
  confirmedAt?: Date;
  vehicleName?: string | null;
  tourTitle?: string | null;
  notes?: string | null;
  pricingSnapshot?: PricingSnapshot;
};

export type InquiryQuotationEmailData = {
  inquiryId: string;
  customerName: string;
  customerEmail: string;
  summaryLabel: string;
  items?: ReadonlyArray<{ name: string; priceCents: number }>;
  amountCents: number;
  pickupLocation: string;
  dropoffLocation: string;
  startDate: string;
  endDate: string;
  passengers: number;
  notes?: string;
  quotedAt: string;
  validDays: number;
  quotationUrl: string;
};

function buildSignUpUrl(): string {
  return `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/sign-up?next=${encodeURIComponent("/account/bookings")}`;
}

async function getBusinessContactDetails(): Promise<BusinessContactDetails> {
  try {
    const settings = await getSiteSettings();
    return {
      contactEmail: settings.contactEmail,
      contactPhone: settings.contactPhone,
      businessAddress: settings.businessAddress,
    };
  } catch {
    return DEFAULT_BUSINESS_CONTACT;
  }
}

function accountNudge(customerHasAccount: boolean): { text: string[]; html: string } {
  if (customerHasAccount) return { text: [], html: "" };
  const signUpUrl = buildSignUpUrl();
  return {
    text: [
      "",
      "Create an account with this email to see all your bookings in one place:",
      signUpUrl,
    ],
    html: `<p style="margin:16px 0 0 0;font-size:13px;line-height:1.55;color:#475569;">Create an account with this email to see all your bookings in one place. <a href="${escapeHtml(signUpUrl)}" style="color:#3d8fce;font-weight:600;">Create an account</a></p>`,
  };
}

export async function sendBookingLinkEmail(data: {
  to: string;
  customerName: string;
  reference: string;
  secureBookingUrl: string;
  customerHasAccount: boolean;
}): Promise<void> {
  const nudge = accountNudge(data.customerHasAccount);
  const text = [
    `Hi ${data.customerName},`,
    "",
    `Here is the secure link to view or manage your Himalaya Wheels booking ${data.reference}:`,
    data.secureBookingUrl,
    "",
    "Anyone with this link can view and cancel the booking, so please don't share it.",
    ...nudge.text,
  ].join("\n");

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /></head>
<body style="margin:0;padding:24px 16px;background-color:#f4f6f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;margin:0 auto;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
    <tr>
      <td style="background-color:#1f2b4d;padding:18px 24px;border-bottom:4px solid #3d8fce;">
        <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:#7cc4fa;">HIMALAYA WHEELS</p>
        <h1 style="margin:4px 0 0 0;font-size:18px;font-weight:700;color:#ffffff;">Your Booking Access Link</h1>
      </td>
    </tr>
    <tr>
      <td style="padding:24px;">
        <p style="margin:0 0 12px 0;font-size:15px;">Hi <strong>${escapeHtml(data.customerName)}</strong>,</p>
        <p style="margin:0 0 18px 0;font-size:14px;line-height:1.6;color:#475569;">Here is the secure link to view or manage your Himalaya Wheels booking <strong style="color:#1f2b4d;">${escapeHtml(data.reference)}</strong>.</p>
        <p style="margin:0 0 18px 0;">
          <a href="${escapeHtml(data.secureBookingUrl)}" style="display:inline-block;padding:12px 22px;background-color:#3d8fce;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;border-radius:8px;">View Your Booking</a>
        </p>
        <p style="margin:0;font-size:12px;line-height:1.5;color:#64748b;">Anyone with this link can view and cancel the booking, so please don't share it.</p>
        ${nudge.html}
      </td>
    </tr>
  </table>
</body>
</html>`;

  await getEmailProvider().send({
    to: data.to,
    subject: singleLine(`Your booking link: ${data.reference} — Himalaya Wheels`),
    text,
    html,
  });
}

export async function sendBookingConfirmationEmails(
  data: BookingConfirmationEmailData,
): Promise<void> {
  const provider = getEmailProvider();
  const business = await getBusinessContactDetails();
  const paidLabel = formatAud(data.amountPaidCents);

  const customerEmail = renderBookingInvoiceEmail({
    ...data,
    signUpUrl: buildSignUpUrl(),
    business,
  });

  const adminEmail = renderAdminBookingNotificationEmail(data);

  await Promise.all([
    provider.send({
      to: data.customerEmail,
      subject: singleLine(`Booking Confirmed: ${data.reference} — Himalaya Wheels`),
      text: customerEmail.text,
      html: customerEmail.html,
    }),
    provider.send({
      to: env.ADMIN_NOTIFICATION_EMAIL,
      subject: singleLine(`[Admin] Confirmed Booking ${data.reference} (${paidLabel})`),
      text: adminEmail.text,
      html: adminEmail.html,
    }),
  ]);
}

export async function sendInquiryQuotationEmail(
  data: InquiryQuotationEmailData,
): Promise<void> {
  const provider = getEmailProvider();
  const business = await getBusinessContactDetails();
  const quotationEmail = renderQuotationInvoiceEmail({
    ...data,
    business,
  });

  await provider.send({
    to: data.customerEmail,
    subject: singleLine(`Your Himalaya Wheels Quotation — ${formatAud(data.amountCents)}`),
    text: quotationEmail.text,
    html: quotationEmail.html,
  });
}

export async function sendCustomQuoteNotifications(data: {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  startLocation: string;
  dropoffLocation?: string;
  startDate: string;
  placesToVisit: string;
  days: number;
  passengers: number;
}): Promise<void> {
  const provider = getEmailProvider();

  await Promise.all([
    provider.send({
      to: data.customerEmail,
      subject: "We received your custom Nepal trip request — Himalaya Wheels",
      text: `Hi ${data.customerName},\n\nThanks for reaching out about a ${data.days}-day trip from ${data.startLocation} (${data.placesToVisit}). Our team will review your route and send a transparent AUD quote shortly.\n`,
      html: `<p>Hi ${escapeHtml(data.customerName)},</p><p>Thanks for reaching out about a ${data.days}-day trip from ${escapeHtml(data.startLocation)} (${escapeHtml(data.placesToVisit)}). Our team will review your route and send a transparent AUD quote shortly.</p>`,
    }),
    provider.send({
      to: env.ADMIN_NOTIFICATION_EMAIL,
      subject: `[Admin] Custom Trip Request from ${data.customerName}`,
      text: `Customer: ${data.customerName} (${data.customerEmail}, ${data.customerPhone})\nFrom: ${data.startLocation}${data.dropoffLocation ? ` → ${data.dropoffLocation}` : ""} on ${data.startDate}\nDays: ${data.days}, Passengers: ${data.passengers}\nPlaces: ${data.placesToVisit}`,
      html: `<p><strong>Customer:</strong> ${escapeHtml(data.customerName)} (${escapeHtml(data.customerEmail)}, ${escapeHtml(data.customerPhone)})</p><p><strong>Trip:</strong> ${data.days} days from ${escapeHtml(data.startLocation)}${data.dropoffLocation ? ` to ${escapeHtml(data.dropoffLocation)}` : ""} starting ${escapeHtml(data.startDate)} (${data.passengers} guests)</p><p><strong>Places:</strong> ${escapeHtml(data.placesToVisit)}</p>`,
    }),
  ]);
}

export async function sendVehicleRentalInquiryNotifications(data: {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  vehicleName: string;
  pickupLocation: string;
  dropoffLocation: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  passengers: number;
  drivingArea: string;
  driverOption?: "with_driver" | "self_drive";
  transmissionPreference: string;
  notes?: string;
}): Promise<void> {
  const provider = getEmailProvider();
  const driverLabel =
    data.driverOption === "self_drive"
      ? "Self-drive (drive yourself)"
      : "With licensed local driver";

  const summary = [
    `Vehicle: ${data.vehicleName}`,
    `Driver option: ${driverLabel}`,
    `Dates: ${data.startDate} ${data.startTime} → ${data.endDate} ${data.endTime} (Nepal Time)`,
    `Pick-up: ${data.pickupLocation}`,
    `Drop-off: ${data.dropoffLocation}`,
    `Passengers: ${data.passengers} | Area: ${data.drivingArea.replace("_", " ")} | Transmission: ${data.transmissionPreference}`,
    data.notes ? `Notes: ${data.notes}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  await Promise.all([
    provider.send({
      to: data.customerEmail,
      subject: `Vehicle Rental Enquiry Received: ${data.vehicleName} — Himalaya Wheels`,
      text: `Hi ${data.customerName},\n\nThank you for your vehicle rental enquiry with Himalaya Wheels. Our team is checking availability and will follow up shortly with a tailored AUD quote.\n\n${summary}\n`,
      html: `<p>Hi ${escapeHtml(data.customerName)},</p><p>Thank you for your vehicle rental enquiry with Himalaya Wheels. Our team is checking availability and will follow up shortly with a tailored AUD quote.</p><pre>${escapeHtml(summary)}</pre>`,
    }),
    provider.send({
      to: env.ADMIN_NOTIFICATION_EMAIL,
      subject: `[Admin] Vehicle Rental Enquiry: ${data.vehicleName} (${data.customerName})`,
      text: `Customer: ${data.customerName} (${data.customerEmail}, ${data.customerPhone})\n\n${summary}`,
      html: `<p><strong>Customer:</strong> ${escapeHtml(data.customerName)} (${escapeHtml(data.customerEmail)}, ${escapeHtml(data.customerPhone)})</p><pre>${escapeHtml(summary)}</pre>`,
    }),
  ]);
}

export async function sendTransferInquiryNotifications(data: {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  serviceLabel: string;
  routeSummary: string;
  summaryText: string;
}): Promise<void> {
  const provider = getEmailProvider();

  await Promise.all([
    provider.send({
      to: data.customerEmail,
      subject: `${data.serviceLabel} Enquiry Received: ${data.routeSummary} — Himalaya Wheels`,
      text: `Hi ${data.customerName},\n\nThank you for your ${data.serviceLabel.toLowerCase()} enquiry with Himalaya Wheels. Our Kathmandu team will review your route and follow up shortly with a tailored AUD quote.\n\n${data.summaryText}\n`,
      html: `<p>Hi ${escapeHtml(data.customerName)},</p><p>Thank you for your ${escapeHtml(data.serviceLabel.toLowerCase())} enquiry with Himalaya Wheels. Our Kathmandu team will review your route and follow up shortly with a tailored AUD quote.</p><pre>${escapeHtml(data.summaryText)}</pre>`,
    }),
    provider.send({
      to: env.ADMIN_NOTIFICATION_EMAIL,
      subject: `[Admin] ${data.serviceLabel} Enquiry: ${data.routeSummary} (${data.customerName})`,
      text: `Customer: ${data.customerName} (${data.customerEmail}, ${data.customerPhone})\n\n${data.summaryText}`,
      html: `<p><strong>Customer:</strong> ${escapeHtml(data.customerName)} (${escapeHtml(data.customerEmail)}, ${escapeHtml(data.customerPhone)})</p><pre>${escapeHtml(data.summaryText)}</pre>`,
    }),
  ]);
}
