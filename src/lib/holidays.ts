export const HOLIDAY_KINDS = ["holiday", "peak_season"] as const;
export type HolidayKind = (typeof HOLIDAY_KINDS)[number];

export const HOLIDAY_KIND_LABELS: Record<HolidayKind, string> = {
  holiday: "Holiday",
  peak_season: "Peak season",
};

/** Dates are inclusive Nepal calendar dates ("YYYY-MM-DD"), so they compare as strings. */
export type HolidayPeriod = {
  name: string;
  kind: HolidayKind;
  startsOn: string;
  endsOn: string;
};

/**
 * The entry that names a date's holiday price, or null on a normal day. Entries can overlap
 * without charging twice: a holiday is named ahead of the season around it.
 */
export function findHoliday<T extends HolidayPeriod>(
  periods: readonly T[],
  dateNepal: string,
): T | null {
  const matches = periods.filter((p) => p.startsOn <= dateNepal && p.endsOn >= dateNepal);
  return matches.find((p) => p.kind === "holiday") ?? matches[0] ?? null;
}

/** "holiday price, Dashain", added to a price line so the customer sees why it is higher. */
export function holidayPriceLabel(period: Pick<HolidayPeriod, "name" | "kind">): string {
  return `${HOLIDAY_KIND_LABELS[period.kind].toLowerCase()} price, ${period.name}`;
}

const MONTH_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function isMonth(value: string | undefined): value is string {
  return value !== undefined && MONTH_PATTERN.test(value);
}

/** Moves a "YYYY-MM" month by whole months. */
export function shiftMonth(month: string, delta: number): string {
  const [year, monthNumber] = month.split("-").map(Number);
  const index = year * 12 + (monthNumber - 1) + delta;
  const shiftedYear = Math.min(9999, Math.max(0, Math.floor(index / 12)));
  return `${String(shiftedYear).padStart(4, "0")}-${String((index % 12) + 1).padStart(2, "0")}`;
}

/** The dates of a "YYYY-MM" month and how many blank cells come before a Sunday-first grid. */
export function monthDays(month: string): { leadingBlanks: number; dates: string[] } {
  const first = new Date(`${month}-01T00:00:00Z`);
  const last = new Date(first);
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  return {
    leadingBlanks: first.getUTCDay(),
    dates: Array.from(
      { length: last.getUTCDate() },
      (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`,
    ),
  };
}
