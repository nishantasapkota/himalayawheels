# Holiday Pricing Implementation Plan

**Goal:** Admins list holidays and peak seasons, set a holiday price per service, and customers travelling on those dates are quoted and charged it.

**Architecture:** A `holiday` table holds date ranges. `vehicle`, `tour` and `transfer_rate` gain a nullable `holiday_price_cents`. Pure date rules live in `src/lib/holidays.ts`; database work in `src/server/services/holiday.service.ts`. The pricing service picks the unit price per date and writes it into the existing snapshot lines, which every booking screen and email already renders.

**Tech Stack:** Next.js 16, Drizzle/Postgres, Zod, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-27-holiday-pricing-design.md`

## Global Constraints

- Money is integer AUD cents. Dates are inclusive Nepal calendar dates (`YYYY-MM-DD`).
- No limit on how far ahead a holiday can be added.
- Rentals are priced per 24-hour block; tours and transfers by their start date.
- Never run migrations or the app against the `.env` database (it is the server, through a tunnel).
- Do not commit; the user decides when.

## Review Focus

- A pick-up just after midnight in Nepal is still the previous day in UTC: the Nepal date decides.
- A rental that starts before a holiday and ends inside it: only the holiday days cost more.
- Two entries cover the same day: it is charged once.
- A holiday price of blank, not zero, means "same as normal".
- The normal price is raised above the holiday price: saving is refused with a reason.

## Task 1: Schema and date rules

**Files:** create `src/lib/holidays.ts`, `src/server/db/schema/holiday.ts`, `src/server/db/migrations/0015_holiday_pricing.sql`, `src/server/services/__tests__/holidays.test.ts`; modify the journal, `schema/index.ts`, `schema/catalog.ts`, `schema/pricing.ts`.

**Produces:** `HolidayPeriod`, `findHoliday(periods, date)`, `holidayPriceLabel(period)`, `shiftMonth(month, delta)`, `monthDays(month)`.

- [ ] Failing tests for inclusive ends, overlaps, month grids, leap years; implement until green

## Task 2: Pricing

**Files:** create `holiday.service.ts` (`listHolidaysBetween(from, to)`); modify `pricing.service.ts`, `pricing.service.test.ts`.

- [ ] Failing tests for each Review Focus pricing line, round trips, tour add-ons, deposits
- [ ] `calculateRentalPrice`, `calculateTourPrice`, `calculateTransferPrice` take `holidayPriceCents` and `holidays`
- [ ] The rental line item counts days across all lines, not only the first

## Task 3: Admin

**Files:** create `admin/holidays/page.tsx`, `holiday-form-fields.tsx`, `holiday-row-actions.tsx`; modify `validators/admin.ts`, `admin/actions.ts`, `admin.service.ts`, `admin-sidebar.tsx`, and the vehicle, tour and transfer forms.

- [ ] Failing validator tests: blank is null, lower than normal is refused, far-future dates accepted
- [ ] Admin-only page with month calendar, list, add, edit, on/off, delete, all audit logged
- [ ] Optional "Holiday price" on all six price forms

## Task 4: Public prices

- [ ] "Starting from" on vehicle, tour and transfer prices; holiday price stated on detail pages

## Task 5: Verify

- [ ] `pnpm typecheck`, `pnpm test`, `pnpm build`, lint on changed files
- [ ] Migrate and seed a throwaway local Postgres; check admin and the booking form in the browser
