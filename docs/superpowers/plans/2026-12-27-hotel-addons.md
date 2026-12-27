# Hotel Add-ons Implementation Plan

**Goal:** Customers can add a hotel stay, priced per room per night, to an airport transfer.

**Architecture:** A `hotel_addon` table holds each hotel with its room types and extras. Pure rules and pricing live in `src/lib/hotel-addons.ts`, shared by form and server. The server prices the stay from the database and appends lines to the existing `pricingSnapshot`.

**Tech Stack:** Next.js 16, Drizzle/Postgres, Zod, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-27-hotel-addons-design.md`

> Superseded in part: the admin setup moved to the Airport Transfers page and hotel names were removed. See the spec.

## Global Constraints

- Money is integer AUD cents. Room capacity is 3. At most 30 rooms and 30 nights.
- Never run migrations or the app against the `.env` database (it is the server, through a tunnel).
- Do not commit; the user decides when.

## Review Focus

- Passengers go up after rooms are chosen: rooms rise to fit.
- The area or direction changes after choosing a hotel: the stay leaves the total.
- Two extras from one group are sent to the server directly: refused.
- A room type is renamed between preview and checkout: checkout stops with a reason.
- An admin leaves a price blank: refused, not saved as free.

## Task 1: Rules and pricing

**Files:** create `src/lib/hotel-addons.ts`, `src/server/validators/hotel-stay.ts`, `src/server/db/schema/hotel.ts`, `src/server/db/migrations/0014_hotel_addons.sql`, `src/server/services/hotel-addon.service.ts`, `src/server/services/__tests__/hotel-addons.test.ts`; modify the journal, `schema/index.ts`, `pricing.service.ts`, `validators/admin.ts`.

**Produces:**
- `minRoomsFor(passengers: number): number`
- `toggleHotelExtra(extras, selected: string[], name: string): string[]`
- `resolveHotelStay(hotels, choice, passengers)`: the choice as the form can use it, or null
- `priceHotelStay(hotel, stay): { ok: true; lines; totalCents; summary } | { ok: false; error }`
- `calculateTransferPrice({ ..., hotelLines? })`

- [ ] Failing tests for each rule, then implement

## Task 2: Admin page

**Files:** create `src/app/admin/hotel-addons/page.tsx`, `hotel-addon-form-fields.tsx`, `hotel-addon-row-actions.tsx`; modify `actions.ts`, sidebar, audit log filter.

- [ ] `saveHotelAddonAction(formData)`, `setHotelAddonActiveAction({ hotelId, isActive })`

## Task 3: Checkout and enquiries

- [ ] `hotelStay` optional on the airport checkout, price preview and transfer enquiry inputs
- [ ] Checkout passes it to `quoteBookingFromDb`; enquiries add it to the message

## Task 4: Booking form

**Files:** create `src/components/forms/hotel-stay-fields.tsx`; modify `booking-wizard.tsx`, `book/page.tsx`.

- [ ] Section shows only when the chosen area has hotels; a chosen hotel replaces the address field

## Task 5: Verify

- [ ] Typecheck, unit tests, build; admin and checkout in the browser on a scratch database
