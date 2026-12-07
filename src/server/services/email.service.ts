import "server-only";
import { env } from "@/config/env";
import { formatAud, formatNepalDateTime } from "@/lib/formatters";
import { getEmailProvider } from "@/server/integrations/email";
import { escapeHtml } from "@/server/integrations/email/escape";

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
};

export async function sendBookingConfirmationEmails(
  data: BookingConfirmationEmailData,
): Promise<void> {
  const provider = getEmailProvider();
  const startLabel = formatNepalDateTime(data.startAt);
  const totalLabel = formatAud(data.totalCents);
  const paidLabel = formatAud(data.amountPaidCents);
  const balanceCents = Math.max(0, data.totalCents - data.amountPaidCents);

  const customerText = [
    `Hi ${data.customerName},`,
    "",
    `Your Himalaya Wheels booking (${data.reference}) is confirmed!`,
    "",
    `Service: ${data.serviceType.replace("_", " ")}`,
    `Pick-up: ${data.pickupLocation}`,
    `Drop-off: ${data.dropoffLocation}`,
    `Schedule: ${startLabel}`,
    `Total: ${totalLabel}`,
    `Paid now: ${paidLabel}`,
    ...(balanceCents > 0 ? [`Remaining balance: ${formatAud(balanceCents)}`] : []),
    "",
    `View your booking receipt or manage your trip:`,
    data.secureBookingUrl,
    "",
    "Thank you for travelling with Himalaya Wheels.",
  ].join("\n");

  const customerHtml = `
    <p>Hi ${escapeHtml(data.customerName)},</p>
    <p>Your Himalaya Wheels booking <strong>${escapeHtml(data.reference)}</strong> is confirmed.</p>
    <ul>
      <li><strong>Service:</strong> ${escapeHtml(data.serviceType.replace("_", " "))}</li>
      <li><strong>Pick-up:</strong> ${escapeHtml(data.pickupLocation)}</li>
      <li><strong>Drop-off:</strong> ${escapeHtml(data.dropoffLocation)}</li>
      <li><strong>Schedule:</strong> ${escapeHtml(startLabel)}</li>
      <li><strong>Total:</strong> ${escapeHtml(totalLabel)}</li>
      <li><strong>Paid:</strong> ${escapeHtml(paidLabel)}</li>
      ${balanceCents > 0 ? `<li><strong>Remaining balance:</strong> ${escapeHtml(formatAud(balanceCents))}</li>` : ""}
    </ul>
    <p><a href="${escapeHtml(data.secureBookingUrl)}">View your booking and receipt</a></p>
  `;

  const adminText = [
    `New confirmed booking: ${data.reference}`,
    `Customer: ${data.customerName} (${data.customerEmail}, ${data.customerPhone})`,
    `Service: ${data.serviceType}`,
    `Route: ${data.pickupLocation} -> ${data.dropoffLocation}`,
    `Start: ${startLabel}`,
    `Paid: ${paidLabel} / Total: ${totalLabel}`,
  ].join("\n");

  await Promise.all([
    provider.send({
      to: data.customerEmail,
      subject: `Booking Confirmed: ${data.reference} — Himalaya Wheels`,
      text: customerText,
      html: customerHtml,
    }),
    provider.send({
      to: env.ADMIN_NOTIFICATION_EMAIL,
      subject: `[Admin] Confirmed Booking ${data.reference} (${paidLabel})`,
      text: adminText,
      html: `<pre>${escapeHtml(adminText)}</pre>`,
    }),
  ]);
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
  transmissionPreference: string;
  notes?: string;
}): Promise<void> {
  const provider = getEmailProvider();

  const summary = [
    `Vehicle: ${data.vehicleName}`,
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
