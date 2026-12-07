import { BUSINESS_TIME_ZONE } from "./constants";

const NEPAL_OFFSET = "+05:45";

/**
 * Converts a Nepal local date ("YYYY-MM-DD") and time ("HH:mm") into an exact UTC Date.
 * Nepal (Asia/Kathmandu) is permanently UTC+05:45 with no daylight saving transitions.
 */
export function parseNepalDateTime(dateStr: string, timeStr = "09:00"): Date {
  const iso = `${dateStr}T${timeStr}:00${NEPAL_OFFSET}`;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid Nepal date/time: ${dateStr} ${timeStr}`);
  }
  return parsed;
}

const nepalIsoDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: BUSINESS_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/**
 * Returns the Nepal calendar date ("YYYY-MM-DD") for a given UTC Date.
 */
export function toNepalDateString(date: Date): string {
  return nepalIsoDateFormatter.format(date);
}
