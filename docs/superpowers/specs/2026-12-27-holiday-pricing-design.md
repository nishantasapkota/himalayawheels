# Holiday and peak-season pricing: design

Status: approved in conversation on 2026-12-27, with two changes from the user: public prices read
"Starting from", and holidays can be added as far ahead as the admin likes.

## Intent

Staff list holidays and peak seasons in admin and give each service a normal and a holiday price.
Customers whose dates fall in one see and pay the holiday price, without anyone editing prices.

## Goals

- **Admin, "Holidays & Seasons" menu item (separate from the fleet Calendar):** a month calendar and
  a list. An entry has a name, a type (holiday or peak season), inclusive start and end dates, and an
  on/off switch. Entries can be added, edited and deleted. There is no limit on how far ahead.
- **Admin, vehicles, tours and airport transfer rates:** an optional holiday price beside the normal
  price. Blank means the normal price always applies.
- **Customer:** the booking summary shows the holiday price and why ("Dashain"). It carries through
  to Stripe, the booking page, admin booking and emails.
- **Public vehicle and tour prices** read "Starting from" the normal price. Where a holiday price is
  set, the detail page also states it.

## Rules

- Dates are Nepal calendar dates, start and end inclusive.
- Rentals: each billed 24-hour block is priced by the Nepal date it starts on.
- Tours: the start date decides the flat price. Add-ons don't change.
- Airport transfers: the travel date decides the price of both legs. Hotel lines don't change.
- Holidays and peak seasons use the same holiday price. Overlapping entries charge it once.
- The outside-valley allowance, round-trip discount, coupons and deposits apply to the resulting
  total as they do today.
- The holiday price can't be lower than the normal price.
- Existing bookings keep their stored price. Staff-written quotations are not affected.

## Non-goals

- City transfers: their prices are fixed in code. They need an admin pricing page first.
- Different prices per holiday, automatic public-holiday import, repeating entries.
- Raising how far ahead customers can book (365 days).

## Approaches

1. **A holiday date list plus a holiday price on each service (chosen).** It is what the user
   described: exact prices, set where the normal price is set.
2. **Turn on the existing Pricing Rules feature.** It adjusts by a percentage or amount per rule, so
   there is no holiday price on the service, and a rental touching one holiday day is raised in full.
3. **One price per service per holiday.** The most control, but a price to fill in for every pair.

## Left to the builder

Price breakdowns use the existing pricing snapshot: a rental with both kinds of day has two lines.
