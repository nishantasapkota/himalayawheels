import { BUSINESS_TIME_ZONE, CURRENCY } from "./constants";

const audFormatterWhole = new Intl.NumberFormat("en-AU", {
  style: "currency",
  currency: CURRENCY,
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const audFormatterCents = new Intl.NumberFormat("en-AU", {
  style: "currency",
  currency: CURRENCY,
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Formats an integer AUD cent amount for display (e.g. 6500 -> "AUD $65", 6550 -> "AUD $65.50").
 * Never accepts floats in domain code; callers always pass integer cents.
 */
export function formatAud(cents: number, options?: { showCode?: boolean; alwaysShowCents?: boolean }): string {
  const showCode = options?.showCode ?? true;
  const hasCents = cents % 100 !== 0;
  const formatted =
    options?.alwaysShowCents || hasCents
      ? audFormatterCents.format(cents / 100)
      : audFormatterWhole.format(cents / 100);
  return showCode ? `AUD ${formatted}` : formatted;
}

/** Integer cents as the plain AUD number an input shows (e.g. 12500 -> "125", 6550 -> "65.50"). */
export function centsToAudInput(cents: number): string {
  return (cents / 100).toFixed(cents % 100 === 0 ? 0 : 2);
}

const nepalDateFormatter = new Intl.DateTimeFormat("en-AU", {
  timeZone: BUSINESS_TIME_ZONE,
  day: "numeric",
  month: "short",
  year: "numeric",
});

const nepalDateTimeFormatter = new Intl.DateTimeFormat("en-AU", {
  timeZone: BUSINESS_TIME_ZONE,
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: true,
});

export function formatNepalDate(date: Date | string): string {
  return nepalDateFormatter.format(typeof date === "string" ? new Date(date) : date);
}

export function formatNepalDateTime(date: Date | string): string {
  return `${nepalDateTimeFormatter.format(typeof date === "string" ? new Date(date) : date)} NPT`;
}

export function formatDurationMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  return rem === 0 ? `${hours} hr${hours === 1 ? "" : "s"}` : `${hours} hr ${rem} min`;
}

export function formatSeatRange(min: number, max: number): string {
  if (min === max) return `${max} seats`;
  if (min === 1) return `Up to ${max} seats`;
  return `${min}–${max} seats`;
}

export function buildWhatsAppUrl(phoneNumber: string, text?: string): string {
  const digits = phoneNumber.replace(/[^\d]/g, "");
  const base = `https://wa.me/${digits}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}
