import { SERVICE_TYPE_LABELS, type ServiceType } from "@/lib/constants";
import { formatAud, formatNepalDateTime } from "@/lib/formatters";
import type { PricingSnapshot } from "@/server/db/schema/booking";
import { escapeHtml } from "./escape";

export type BusinessContactDetails = {
  contactEmail: string;
  contactPhone: string;
  businessAddress: string;
};

export const DEFAULT_BUSINESS_CONTACT: BusinessContactDetails = {
  contactEmail: "bookings@himalayawheels.com",
  contactPhone: "+61 400 000 000",
  businessAddress: "Perth, WA, Australia & Kathmandu, Nepal",
};

export type RenderedEmail = {
  html: string;
  text: string;
};

export type BookingInvoiceEmailInput = {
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
  customerHasAccount: boolean;
  signUpUrl?: string;
  passengers?: number;
  paymentMode?: "full" | "deposit";
  confirmedAt?: Date;
  vehicleName?: string | null;
  tourTitle?: string | null;
  notes?: string | null;
  pricingSnapshot?: PricingSnapshot;
  business?: Partial<BusinessContactDetails>;
};

export type QuotationInvoiceEmailInput = {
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
  business?: Partial<BusinessContactDetails>;
};

const FONT_STACK =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const MONO_STACK =
  "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', monospace";

function resolveBusinessContact(
  business?: Partial<BusinessContactDetails>,
): BusinessContactDetails {
  return {
    contactEmail: business?.contactEmail?.trim() || DEFAULT_BUSINESS_CONTACT.contactEmail,
    contactPhone: business?.contactPhone?.trim() || DEFAULT_BUSINESS_CONTACT.contactPhone,
    businessAddress:
      business?.businessAddress?.trim() || DEFAULT_BUSINESS_CONTACT.businessAddress,
  };
}

export function formatServiceTypeLabel(serviceType: string): string {
  if (serviceType in SERVICE_TYPE_LABELS) {
    return SERVICE_TYPE_LABELS[serviceType as ServiceType];
  }
  return serviceType
    .replaceAll("_", " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function formatAdjustmentAmount(amountCents: number): string {
  if (amountCents < 0) return `-${formatAud(Math.abs(amountCents))}`;
  if (amountCents > 0) return `+${formatAud(amountCents)}`;
  return formatAud(0);
}

function formatMultilineHtml(value: string): string {
  return escapeHtml(value.trim()).replace(/\r?\n/g, "<br />");
}

function safeHref(url: string): string {
  const trimmed = url.trim();
  if (/^(https?:|mailto:)/i.test(trimmed)) {
    return escapeHtml(trimmed);
  }
  return "#";
}

function formatPassengerCount(count: number): string {
  return `${count} ${count === 1 ? "passenger" : "passengers"}`;
}

function formatQuotationDate(quotedAt: string): {
  quotedDate: Date | null;
  quotedLabel: string;
} {
  const parsed = new Date(quotedAt);
  if (Number.isNaN(parsed.getTime())) {
    return { quotedDate: null, quotedLabel: quotedAt };
  }
  return { quotedDate: parsed, quotedLabel: formatNepalDateTime(parsed) };
}

function renderStatusBadgeHtml(params: {
  label: string;
  bg: string;
  border: string;
  color: string;
}): string {
  return `<span style="display:inline-block;padding:5px 12px;border-radius:999px;background-color:${params.bg};border:1px solid ${params.border};color:${params.color};font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;line-height:1.2;">${escapeHtml(params.label)}</span>`;
}

function renderCtaButtonHtml(label: string, href: string): string {
  const escapedHref = safeHref(href);
  return `
    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">
      <tr>
        <td align="center" bgcolor="#3d8fce" style="border-radius:8px;">
          <a href="${escapedHref}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:14px 28px;font-family:${FONT_STACK};font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;background-color:#3d8fce;">
            ${escapeHtml(label)}
          </a>
        </td>
      </tr>
    </table>`;
}

function renderBusinessFooterHtml(business: BusinessContactDetails): string {
  return `
    <tr>
      <td style="padding:20px 28px 24px 28px;background-color:#f8fafc;border-top:1px solid #e2e8f0;font-family:${FONT_STACK};font-size:12px;line-height:1.6;color:#64748b;text-align:center;">
        <p style="margin:0 0 4px 0;font-weight:700;color:#1f2b4d;font-size:13px;">Himalaya Wheels</p>
        <p style="margin:0 0 6px 0;">${escapeHtml(business.businessAddress)}</p>
        <p style="margin:0;">
          <a href="${safeHref(`mailto:${business.contactEmail}`)}" style="color:#3d8fce;text-decoration:none;">${escapeHtml(business.contactEmail)}</a>
          &nbsp;&middot;&nbsp;
          <span>${escapeHtml(business.contactPhone)}</span>
        </p>
      </td>
    </tr>`;
}

function wrapInvoiceDocumentHtml(params: {
  previewText: string;
  documentTypeLabel: string;
  metaLeftLabel: string;
  metaLeftValue: string;
  metaLeftMono?: boolean;
  metaRightLabel: string;
  metaRightValue: string;
  badgeHtml: string;
  bodyRowsHtml: string;
  business: BusinessContactDetails;
}): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(params.documentTypeLabel)} — Himalaya Wheels</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f6f9;font-family:${FONT_STACK};color:#0f172a;-webkit-font-smoothing:antialiased;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${escapeHtml(params.previewText)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f4f6f9;">
    <tr>
      <td align="center" style="padding:28px 16px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:620px;width:100%;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;border-collapse:separate;">
          <!-- Brand Header -->
          <tr>
            <td style="background-color:#1f2b4d;padding:24px 28px 20px 28px;border-bottom:4px solid #3d8fce;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td valign="top" style="font-family:${FONT_STACK};">
                    <p style="margin:0;font-size:12px;font-weight:700;letter-spacing:0.16em;color:#7cc4fa;text-transform:uppercase;">
                      HIMALAYA WHEELS
                    </p>
                    <h1 style="margin:6px 0 0 0;font-size:20px;font-weight:700;letter-spacing:0.03em;color:#ffffff;line-height:1.25;">
                      ${escapeHtml(params.documentTypeLabel)}
                    </h1>
                  </td>
                  <td valign="top" align="right" style="padding-left:12px;">
                    ${params.badgeHtml}
                  </td>
                </tr>
              </table>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:18px;border-top:1px solid #33436e;padding-top:14px;">
                <tr>
                  <td valign="top" width="50%" style="padding-top:12px;font-family:${FONT_STACK};">
                    <p style="margin:0;font-size:10px;font-weight:600;letter-spacing:0.12em;text-transform:uppercase;color:#94a3b8;">
                      ${escapeHtml(params.metaLeftLabel)}
                    </p>
                    <p style="margin:4px 0 0 0;font-size:14px;font-weight:700;color:#ffffff;${params.metaLeftMono ? `font-family:${MONO_STACK};letter-spacing:0.04em;` : ""}">
                      ${escapeHtml(params.metaLeftValue)}
                    </p>
                  </td>
                  <td valign="top" width="50%" align="right" style="padding-top:12px;font-family:${FONT_STACK};">
                    <p style="margin:0;font-size:10px;font-weight:600;letter-spacing:0.12em;text-transform:uppercase;color:#94a3b8;">
                      ${escapeHtml(params.metaRightLabel)}
                    </p>
                    <p style="margin:4px 0 0 0;font-size:13px;font-weight:600;color:#e2e8f0;">
                      ${escapeHtml(params.metaRightValue)}
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          ${params.bodyRowsHtml}
          ${renderBusinessFooterHtml(params.business)}
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function renderBookingInvoiceEmail(input: BookingInvoiceEmailInput): RenderedEmail {
  const business = resolveBusinessContact(input.business);
  const serviceLabel = formatServiceTypeLabel(input.serviceType);
  const startLabel = formatNepalDateTime(input.startAt);
  const endLabel = formatNepalDateTime(input.endAt);
  const issueDateLabel = formatNepalDateTime(input.confirmedAt ?? new Date());
  const balanceCents = Math.max(0, input.totalCents - input.amountPaidCents);
  const isPaidInFull = balanceCents === 0;
  const statusLabel = isPaidInFull ? "PAID IN FULL" : "DEPOSIT PAID";

  const badgeHtml = isPaidInFull
    ? renderStatusBadgeHtml({
        label: statusLabel,
        bg: "#ecfdf5",
        border: "#6ee7b7",
        color: "#065f46",
      })
    : renderStatusBadgeHtml({
        label: statusLabel,
        bg: "#fffbeb",
        border: "#fcd34d",
        color: "#92400e",
      });

  const snapshotLines = input.pricingSnapshot?.lines ?? [];
  const snapshotAdjustments = input.pricingSnapshot?.adjustments ?? [];
  const hasSnapshotLines = snapshotLines.length > 0;

  const fallbackLabel = input.vehicleName
    ? `${serviceLabel} — ${input.vehicleName}`
    : input.tourTitle
      ? `${serviceLabel} — ${input.tourTitle}`
      : serviceLabel;

  const lineRowsHtml = hasSnapshotLines
    ? snapshotLines
        .map((line) => {
          const qtySubtext =
            line.quantity > 1
              ? `<div style="margin-top:2px;font-size:12px;color:#64748b;">Qty: ${escapeHtml(line.quantity)} &times; ${escapeHtml(formatAud(line.unitCents))}</div>`
              : "";
          return `
            <tr>
              <td style="padding:11px 14px;border-bottom:1px solid #e2e8f0;font-size:14px;color:#0f172a;vertical-align:top;">
                <div style="font-weight:500;">${escapeHtml(line.label)}</div>
                ${qtySubtext}
              </td>
              <td align="right" style="padding:11px 14px;border-bottom:1px solid #e2e8f0;font-size:14px;font-weight:600;color:#1f2b4d;white-space:nowrap;vertical-align:top;">
                ${escapeHtml(formatAud(line.totalCents))}
              </td>
            </tr>`;
        })
        .join("")
    : `
      <tr>
        <td style="padding:11px 14px;border-bottom:1px solid #e2e8f0;font-size:14px;color:#0f172a;font-weight:500;vertical-align:top;">
          ${escapeHtml(fallbackLabel)}
        </td>
        <td align="right" style="padding:11px 14px;border-bottom:1px solid #e2e8f0;font-size:14px;font-weight:600;color:#1f2b4d;white-space:nowrap;vertical-align:top;">
          ${escapeHtml(formatAud(input.totalCents))}
        </td>
      </tr>`;

  const adjustmentRowsHtml = snapshotAdjustments
    .map((adj) => {
      const amountColor = adj.amountCents < 0 ? "#047857" : "#1f2b4d";
      return `
        <tr>
          <td style="padding:9px 14px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#475569;vertical-align:top;">
            ${escapeHtml(adj.label)}
          </td>
          <td align="right" style="padding:9px 14px;border-bottom:1px solid #e2e8f0;font-size:13px;font-weight:600;color:${amountColor};white-space:nowrap;vertical-align:top;">
            ${escapeHtml(formatAdjustmentAmount(adj.amountCents))}
          </td>
        </tr>`;
    })
    .join("");

  const tripDetailRows: Array<{ label: string; value: string }> = [
    { label: "Service", value: serviceLabel },
    ...(input.vehicleName ? [{ label: "Vehicle", value: input.vehicleName }] : []),
    ...(input.tourTitle ? [{ label: "Tour", value: input.tourTitle }] : []),
    {
      label: "Route",
      value: `${input.pickupLocation} → ${input.dropoffLocation}`,
    },
    { label: "Start", value: startLabel },
    { label: "End", value: endLabel },
    ...(typeof input.passengers === "number"
      ? [{ label: "Passengers", value: formatPassengerCount(input.passengers) }]
      : []),
  ];

  const tripSummaryHtml = tripDetailRows
    .map(
      (row) => `
        <tr>
          <td style="padding:3px 0;font-size:12px;color:#64748b;width:82px;vertical-align:top;">${escapeHtml(row.label)}:</td>
          <td style="padding:3px 0;font-size:13px;color:#0f172a;font-weight:500;vertical-align:top;">${escapeHtml(row.value)}</td>
        </tr>`,
    )
    .join("");

  const balanceRowHtml =
    balanceCents > 0
      ? `
        <tr>
          <td colspan="2" style="padding-top:10px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#fffbeb;border:1px solid #fde68a;border-radius:8px;">
              <tr>
                <td style="padding:11px 14px;font-size:14px;font-weight:700;color:#92400e;">
                  Remaining Balance Due
                </td>
                <td align="right" style="padding:11px 14px;font-size:15px;font-weight:700;color:#b45309;white-space:nowrap;">
                  ${escapeHtml(formatAud(balanceCents))}
                </td>
              </tr>
            </table>
          </td>
        </tr>`
      : `
        <tr>
          <td style="padding:6px 0 0 0;font-size:13px;color:#64748b;">Remaining Balance Due</td>
          <td align="right" style="padding:6px 0 0 0;font-size:13px;font-weight:600;color:#065f46;white-space:nowrap;">
            ${escapeHtml(formatAud(0))}
          </td>
        </tr>`;

  const notesHtml = input.notes?.trim()
    ? `
      <tr>
        <td style="padding:0 28px 20px 28px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f8fafc;border:1px solid #e2e8f0;border-left:3px solid #3d8fce;border-radius:8px;">
            <tr>
              <td style="padding:12px 14px;font-family:${FONT_STACK};">
                <p style="margin:0 0 4px 0;font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#1f2b4d;">
                  Booking Notes
                </p>
                <p style="margin:0;font-size:13px;line-height:1.55;color:#334155;">
                  ${formatMultilineHtml(input.notes)}
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>`
    : "";

  const accountNudgeHtml =
    !input.customerHasAccount && input.signUpUrl
      ? `
        <tr>
          <td style="padding:0 28px 24px 28px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f0f7fd;border:1px solid #bfdbfe;border-radius:8px;">
              <tr>
                <td style="padding:14px 16px;font-family:${FONT_STACK};font-size:13px;line-height:1.55;color:#1e3a5f;">
                  <strong style="color:#1f2b4d;">Manage all your trips in one place</strong><br />
                  Create a free Himalaya Wheels account using <strong>${escapeHtml(input.customerEmail)}</strong> to view receipts and manage your bookings anytime.
                  <a href="${safeHref(input.signUpUrl)}" style="color:#3d8fce;font-weight:600;text-decoration:underline;margin-left:4px;">Create an account &rarr;</a>
                </td>
              </tr>
            </table>
          </td>
        </tr>`
      : "";

  const bodyRowsHtml = `
    <!-- Greeting -->
    <tr>
      <td style="padding:24px 28px 16px 28px;font-family:${FONT_STACK};">
        <p style="margin:0;font-size:15px;line-height:1.55;color:#0f172a;">
          Hi <strong>${escapeHtml(input.customerName)}</strong>,
        </p>
        <p style="margin:8px 0 0 0;font-size:14px;line-height:1.6;color:#475569;">
          Thank you for booking with Himalaya Wheels. Your booking is confirmed and your payment receipt is summarized below.
        </p>
      </td>
    </tr>

    <!-- Bill To & Trip Summary -->
    <tr>
      <td style="padding:0 28px 20px 28px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;">
          <tr>
            <td valign="top" width="42%" style="padding:16px;border-right:1px solid #e2e8f0;font-family:${FONT_STACK};">
              <p style="margin:0 0 8px 0;font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#3d8fce;">
                Bill To
              </p>
              <p style="margin:0;font-size:14px;font-weight:700;color:#1f2b4d;">
                ${escapeHtml(input.customerName)}
              </p>
              <p style="margin:4px 0 0 0;font-size:13px;color:#475569;word-break:break-word;">
                ${escapeHtml(input.customerEmail)}
              </p>
              <p style="margin:4px 0 0 0;font-size:13px;color:#475569;">
                ${escapeHtml(input.customerPhone)}
              </p>
            </td>
            <td valign="top" width="58%" style="padding:16px;font-family:${FONT_STACK};">
              <p style="margin:0 0 8px 0;font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#3d8fce;">
                Trip Summary
              </p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                ${tripSummaryHtml}
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- Itemized Charges -->
    <tr>
      <td style="padding:0 28px 20px 28px;font-family:${FONT_STACK};">
        <p style="margin:0 0 10px 0;font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#1f2b4d;">
          Itemized Charges
        </p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid #e2e8f0;border-radius:10px;border-collapse:separate;overflow:hidden;">
          <tr style="background-color:#f8fafc;">
            <th align="left" style="padding:10px 14px;border-bottom:1px solid #e2e8f0;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#64748b;">
              Description
            </th>
            <th align="right" style="padding:10px 14px;border-bottom:1px solid #e2e8f0;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#64748b;white-space:nowrap;">
              Amount (AUD)
            </th>
          </tr>
          ${lineRowsHtml}
          ${adjustmentRowsHtml}
        </table>
      </td>
    </tr>

    <!-- Totals Summary -->
    <tr>
      <td style="padding:0 28px 22px 28px;font-family:${FONT_STACK};">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:2px solid #1f2b4d;padding-top:12px;">
          <tr>
            <td style="padding:10px 0 4px 0;font-size:15px;font-weight:700;color:#1f2b4d;">
              Total (AUD)
            </td>
            <td align="right" style="padding:10px 0 4px 0;font-size:16px;font-weight:700;color:#1f2b4d;white-space:nowrap;">
              ${escapeHtml(formatAud(input.totalCents))}
            </td>
          </tr>
          <tr>
            <td style="padding:4px 0;font-size:14px;color:#475569;">
              Amount Paid
            </td>
            <td align="right" style="padding:4px 0;font-size:14px;font-weight:700;color:#065f46;white-space:nowrap;">
              ${escapeHtml(formatAud(input.amountPaidCents))}
            </td>
          </tr>
          ${balanceRowHtml}
        </table>
      </td>
    </tr>

    ${notesHtml}

    <!-- CTA -->
    <tr>
      <td align="center" style="padding:4px 28px 24px 28px;font-family:${FONT_STACK};">
        ${renderCtaButtonHtml("View Booking Receipt & Manage Trip", input.secureBookingUrl)}
        <p style="margin:12px 0 0 0;font-size:12px;line-height:1.5;color:#64748b;word-break:break-all;">
          Or copy this link into your browser:<br />
          <a href="${safeHref(input.secureBookingUrl)}" style="color:#3d8fce;text-decoration:underline;">${escapeHtml(input.secureBookingUrl)}</a>
        </p>
      </td>
    </tr>

    ${accountNudgeHtml}
  `;

  const html = wrapInvoiceDocumentHtml({
    previewText: `Booking ${input.reference} confirmed — ${formatAud(input.amountPaidCents)} paid (${statusLabel}).`,
    documentTypeLabel: "BOOKING INVOICE & RECEIPT",
    metaLeftLabel: "Invoice / Reference",
    metaLeftValue: input.reference,
    metaLeftMono: true,
    metaRightLabel: "Issue Date (Nepal Time)",
    metaRightValue: issueDateLabel,
    badgeHtml,
    bodyRowsHtml,
    business,
  });

  const textLines: string[] = [
    "HIMALAYA WHEELS — BOOKING INVOICE & RECEIPT",
    "============================================================",
    `Reference:  ${input.reference}`,
    `Issue Date: ${issueDateLabel}`,
    `Status:     ${statusLabel}`,
    "",
    `Hi ${input.customerName},`,
    "",
    "Thank you for booking with Himalaya Wheels. Your booking is confirmed.",
    "",
    "BILL TO",
    "------------------------------------------------------------",
    `Name:  ${input.customerName}`,
    `Email: ${input.customerEmail}`,
    `Phone: ${input.customerPhone}`,
    "",
    "TRIP SUMMARY",
    "------------------------------------------------------------",
    ...tripDetailRows.map((row) => `${row.label}: ${row.value}`),
    "",
    "ITEMIZED CHARGES (AUD)",
    "------------------------------------------------------------",
    ...(hasSnapshotLines
      ? snapshotLines.map((line) =>
          line.quantity > 1
            ? `- ${line.label} (Qty: ${line.quantity} x ${formatAud(line.unitCents)}): ${formatAud(line.totalCents)}`
            : `- ${line.label}: ${formatAud(line.totalCents)}`,
        )
      : [`- ${fallbackLabel}: ${formatAud(input.totalCents)}`]),
    ...snapshotAdjustments.map(
      (adj) => `- ${adj.label}: ${formatAdjustmentAmount(adj.amountCents)}`,
    ),
    "------------------------------------------------------------",
    `Total (AUD):           ${formatAud(input.totalCents)}`,
    `Amount Paid:           ${formatAud(input.amountPaidCents)}`,
    `Remaining Balance Due: ${formatAud(balanceCents)}`,
  ];

  if (input.notes?.trim()) {
    textLines.push("", "BOOKING NOTES", "------------------------------------------------------------", input.notes.trim());
  }

  textLines.push(
    "",
    "View Booking Receipt & Manage Trip:",
    input.secureBookingUrl,
  );

  if (!input.customerHasAccount && input.signUpUrl) {
    textLines.push(
      "",
      `Create an account with ${input.customerEmail} to see all your bookings in one place:`,
      input.signUpUrl,
    );
  }

  textLines.push(
    "",
    "------------------------------------------------------------",
    "Himalaya Wheels",
    business.businessAddress,
    `${business.contactEmail} | ${business.contactPhone}`,
  );

  return { html, text: textLines.join("\n") };
}

export function renderQuotationInvoiceEmail(
  input: QuotationInvoiceEmailInput,
): RenderedEmail {
  const business = resolveBusinessContact(input.business);
  const { quotedDate, quotedLabel } = formatQuotationDate(input.quotedAt);
  const quoteRef = `QT-${input.inquiryId.replace(/[^a-zA-Z0-9]/g, "").slice(0, 8).toUpperCase() || "QUOTE"}`;
  const validUntilDate = quotedDate
    ? new Date(quotedDate.getTime() + input.validDays * 86_400_000)
    : null;
  const validityLabel = validUntilDate
    ? `${input.validDays} days (until ${formatNepalDateTime(validUntilDate)})`
    : `${input.validDays} days`;

  const statusLabel = "AWAITING PAYMENT";
  const badgeHtml = renderStatusBadgeHtml({
    label: statusLabel,
    bg: "#eff6ff",
    border: "#93c5fd",
    color: "#1e40af",
  });

  const hasItems = Boolean(input.items && input.items.length > 0);
  const displayItems = hasItems
    ? input.items!
    : [{ name: input.summaryLabel, priceCents: input.amountCents }];

  const itemRowsHtml = displayItems
    .map(
      (item) => `
        <tr>
          <td style="padding:11px 14px;border-bottom:1px solid #e2e8f0;font-size:14px;font-weight:500;color:#0f172a;vertical-align:top;">
            ${escapeHtml(item.name)}
          </td>
          <td align="right" style="padding:11px 14px;border-bottom:1px solid #e2e8f0;font-size:14px;font-weight:600;color:#1f2b4d;white-space:nowrap;vertical-align:top;">
            ${escapeHtml(formatAud(item.priceCents))}
          </td>
        </tr>`,
    )
    .join("");

  const datesDisplay =
    input.endDate && input.endDate !== input.startDate
      ? `${input.startDate} → ${input.endDate}`
      : input.startDate;

  const tripDetailRows: Array<{ label: string; value: string }> = [
    { label: "Service", value: input.summaryLabel },
    {
      label: "Route",
      value: `${input.pickupLocation} → ${input.dropoffLocation}`,
    },
    { label: "Dates", value: datesDisplay },
    { label: "Passengers", value: formatPassengerCount(input.passengers) },
    { label: "Validity", value: validityLabel },
  ];

  const tripDetailsHtml = tripDetailRows
    .map(
      (row) => `
        <tr>
          <td style="padding:3px 0;font-size:12px;color:#64748b;width:82px;vertical-align:top;">${escapeHtml(row.label)}:</td>
          <td style="padding:3px 0;font-size:13px;color:#0f172a;font-weight:500;vertical-align:top;">${escapeHtml(row.value)}</td>
        </tr>`,
    )
    .join("");

  const notesHtml = input.notes?.trim()
    ? `
      <tr>
        <td style="padding:0 28px 22px 28px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f8fafc;border:1px solid #e2e8f0;border-left:3px solid #3d8fce;border-radius:8px;">
            <tr>
              <td style="padding:14px 16px;font-family:${FONT_STACK};">
                <p style="margin:0 0 6px 0;font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:#1f2b4d;">
                  Inclusions &amp; Notes
                </p>
                <p style="margin:0;font-size:13px;line-height:1.6;color:#334155;">
                  ${formatMultilineHtml(input.notes)}
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>`
    : "";

  const bodyRowsHtml = `
    <!-- Greeting -->
    <tr>
      <td style="padding:24px 28px 16px 28px;font-family:${FONT_STACK};">
        <p style="margin:0;font-size:15px;line-height:1.55;color:#0f172a;">
          Hi <strong>${escapeHtml(input.customerName)}</strong>,
        </p>
        <p style="margin:8px 0 0 0;font-size:14px;line-height:1.6;color:#475569;">
          Your tailored quotation from Himalaya Wheels is ready. Review the itemized breakdown below and complete payment online to confirm your trip.
        </p>
      </td>
    </tr>

    <!-- Prepared For & Trip Details -->
    <tr>
      <td style="padding:0 28px 20px 28px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;">
          <tr>
            <td valign="top" width="40%" style="padding:16px;border-right:1px solid #e2e8f0;font-family:${FONT_STACK};">
              <p style="margin:0 0 8px 0;font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#3d8fce;">
                Prepared For
              </p>
              <p style="margin:0;font-size:14px;font-weight:700;color:#1f2b4d;">
                ${escapeHtml(input.customerName)}
              </p>
              <p style="margin:4px 0 0 0;font-size:13px;color:#475569;word-break:break-word;">
                ${escapeHtml(input.customerEmail)}
              </p>
            </td>
            <td valign="top" width="60%" style="padding:16px;font-family:${FONT_STACK};">
              <p style="margin:0 0 8px 0;font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#3d8fce;">
                Trip Details
              </p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                ${tripDetailsHtml}
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- Itemized Quotation Table -->
    <tr>
      <td style="padding:0 28px 20px 28px;font-family:${FONT_STACK};">
        <p style="margin:0 0 10px 0;font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#1f2b4d;">
          Quotation Breakdown
        </p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid #e2e8f0;border-radius:10px;border-collapse:separate;overflow:hidden;">
          <tr style="background-color:#f8fafc;">
            <th align="left" style="padding:10px 14px;border-bottom:1px solid #e2e8f0;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#64748b;">
              Item / Description
            </th>
            <th align="right" style="padding:10px 14px;border-bottom:1px solid #e2e8f0;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#64748b;white-space:nowrap;">
              Amount (AUD)
            </th>
          </tr>
          ${itemRowsHtml}
          <tr style="background-color:#f8fafc;">
            <td style="padding:13px 14px;font-size:15px;font-weight:700;color:#1f2b4d;">
              Total (AUD)
            </td>
            <td align="right" style="padding:13px 14px;font-size:17px;font-weight:700;color:#1f2b4d;white-space:nowrap;">
              ${escapeHtml(formatAud(input.amountCents))}
            </td>
          </tr>
        </table>
      </td>
    </tr>

    ${notesHtml}

    <!-- CTA -->
    <tr>
      <td align="center" style="padding:4px 28px 24px 28px;font-family:${FONT_STACK};">
        ${renderCtaButtonHtml("Review Quotation & Pay Online", input.quotationUrl)}
        <p style="margin:14px 0 0 0;font-size:12px;line-height:1.6;color:#475569;">
          No account needed to pay online. This quotation is valid for <strong>${escapeHtml(input.validDays)} days</strong>.
          You can also sign in with <strong>${escapeHtml(input.customerEmail)}</strong> to view it in your account.
        </p>
        <p style="margin:10px 0 0 0;font-size:12px;line-height:1.5;color:#64748b;word-break:break-all;">
          Direct link: <a href="${safeHref(input.quotationUrl)}" style="color:#3d8fce;text-decoration:underline;">${escapeHtml(input.quotationUrl)}</a>
        </p>
      </td>
    </tr>
  `;

  const html = wrapInvoiceDocumentHtml({
    previewText: `Official quotation from Himalaya Wheels — ${formatAud(input.amountCents)} (${input.summaryLabel}).`,
    documentTypeLabel: "OFFICIAL QUOTATION",
    metaLeftLabel: "Quotation Reference",
    metaLeftValue: quoteRef,
    metaLeftMono: true,
    metaRightLabel: "Quote Date (Nepal Time)",
    metaRightValue: quotedLabel,
    badgeHtml,
    bodyRowsHtml,
    business,
  });

  const textLines: string[] = [
    "HIMALAYA WHEELS — OFFICIAL QUOTATION",
    "============================================================",
    `Quotation Ref: ${quoteRef}`,
    `Quote Date:    ${quotedLabel}`,
    `Valid For:     ${validityLabel}`,
    `Status:        ${statusLabel}`,
    "",
    `Hi ${input.customerName},`,
    "",
    "Your tailored quotation from Himalaya Wheels is ready.",
    "",
    "PREPARED FOR",
    "------------------------------------------------------------",
    `Name:  ${input.customerName}`,
    `Email: ${input.customerEmail}`,
    "",
    "TRIP DETAILS",
    "------------------------------------------------------------",
    ...tripDetailRows.map((row) => `${row.label}: ${row.value}`),
    "",
    "QUOTATION BREAKDOWN (AUD)",
    "------------------------------------------------------------",
    ...displayItems.map((item) => `- ${item.name}: ${formatAud(item.priceCents)}`),
    "------------------------------------------------------------",
    `Total (AUD): ${formatAud(input.amountCents)}`,
  ];

  if (input.notes?.trim()) {
    textLines.push(
      "",
      "INCLUSIONS & NOTES",
      "------------------------------------------------------------",
      input.notes.trim(),
    );
  }

  textLines.push(
    "",
    "Review Quotation & Pay Online:",
    input.quotationUrl,
    "",
    `No account needed. This quotation is valid for ${input.validDays} days. You can also sign in with ${input.customerEmail} to see it in your account.`,
    "",
    "------------------------------------------------------------",
    "Himalaya Wheels",
    business.businessAddress,
    `${business.contactEmail} | ${business.contactPhone}`,
  );

  return { html, text: textLines.join("\n") };
}

export function renderAdminBookingNotificationEmail(
  input: Omit<BookingInvoiceEmailInput, "customerHasAccount" | "signUpUrl" | "business">,
): RenderedEmail {
  const serviceLabel = formatServiceTypeLabel(input.serviceType);
  const startLabel = formatNepalDateTime(input.startAt);
  const endLabel = formatNepalDateTime(input.endAt);
  const balanceCents = Math.max(0, input.totalCents - input.amountPaidCents);
  const statusLabel = balanceCents === 0 ? "PAID IN FULL" : "DEPOSIT PAID";

  const rows: Array<{ label: string; value: string }> = [
    { label: "Reference", value: input.reference },
    { label: "Status", value: statusLabel },
    {
      label: "Customer",
      value: `${input.customerName} (${input.customerEmail}, ${input.customerPhone})`,
    },
    { label: "Service", value: serviceLabel },
    ...(input.vehicleName ? [{ label: "Vehicle", value: input.vehicleName }] : []),
    ...(input.tourTitle ? [{ label: "Tour", value: input.tourTitle }] : []),
    {
      label: "Route",
      value: `${input.pickupLocation} → ${input.dropoffLocation}`,
    },
    { label: "Schedule", value: `${startLabel} → ${endLabel}` },
    ...(typeof input.passengers === "number"
      ? [{ label: "Passengers", value: formatPassengerCount(input.passengers) }]
      : []),
    { label: "Total", value: formatAud(input.totalCents) },
    { label: "Amount Paid", value: formatAud(input.amountPaidCents) },
    ...(balanceCents > 0
      ? [{ label: "Balance Due", value: formatAud(balanceCents) }]
      : []),
    ...(input.notes?.trim() ? [{ label: "Notes", value: input.notes.trim() }] : []),
  ];

  const rowsHtml = rows
    .map(
      (row) => `
        <tr>
          <td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;font-size:13px;font-weight:600;color:#475569;width:130px;vertical-align:top;">
            ${escapeHtml(row.label)}
          </td>
          <td style="padding:8px 12px;border-bottom:1px solid #e2e8f0;font-size:13px;color:#0f172a;vertical-align:top;">
            ${escapeHtml(row.value)}
          </td>
        </tr>`,
    )
    .join("");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Confirmed Booking ${escapeHtml(input.reference)}</title>
</head>
<body style="margin:0;padding:20px;background-color:#f4f6f9;font-family:${FONT_STACK};color:#0f172a;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;margin:0 auto;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">
    <tr>
      <td style="background-color:#1f2b4d;padding:16px 20px;border-bottom:3px solid #3d8fce;">
        <p style="margin:0;font-size:11px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#7cc4fa;">
          Himalaya Wheels Admin
        </p>
        <h1 style="margin:4px 0 0 0;font-size:18px;font-weight:700;color:#ffffff;">
          Confirmed Booking ${escapeHtml(input.reference)}
        </h1>
      </td>
    </tr>
    <tr>
      <td style="padding:16px 20px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">
          ${rowsHtml}
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    `New confirmed booking: ${input.reference} (${statusLabel})`,
    ...rows.slice(2).map((row) => `${row.label}: ${row.value}`),
  ].join("\n");

  return { html, text };
}
