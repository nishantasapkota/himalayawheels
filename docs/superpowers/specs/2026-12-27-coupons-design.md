# Discount coupons: design

Status: approved in conversation on 2026-12-27, with quotations added to the original proposal.

## Intent

Admins create discount codes (for example `DASHAIN10`) that customers type in before paying
online. Assumed purpose: public marketing codes that bring in more direct bookings. The user has
not corrected that reading.

## Goals

- A coupon box wherever a customer pays online:
  - the booking form, for tours and fixed-rate airport and city transfers;
  - the quotation page, both the emailed guest link and the signed-in account page.
- An admin-only Coupons page: create, edit, switch on or off, and see how often each was used.
- The discount shows in the price summary, Stripe amount, booking page, admin booking detail and
  confirmation email.

## Non-goals

- Coupons on enquiry forms (rental, flight, custom trip). They apply once the quotation is paid.
- Coupons on payment links that staff generate, or on balance payments.
- Stacking codes, automatic discounts, referral or agent tracking.
- Deleting coupons. Switching one off is enough and keeps history.

## Rules

- A code is a whole percentage (1-99) or a fixed AUD amount.
- Optional limits: first and last day (Nepal dates, inclusive, judged on the day of checkout, not
  the travel date), minimum spend before the discount, and total uses.
- Each code applies to one or more of: tours, transfers, quotations.
- Codes are not case sensitive.
- One code per booking, and one use per customer email. A guest can get around this with a second
  email; that is accepted.
- The code applies after existing discounts such as round trip. A deposit is worked out from the
  discounted total.
- Starting checkout reserves a use. An unpaid checkout that expires or is cancelled releases it.
  Once money has been taken the use stays spent, even if the booking is later cancelled.
- A customer who leaves checkout and retries in the same browser or account is not blocked by
  their own unfinished checkout. It is closed in Stripe first.
- A code cannot take the amount due now below AUD 0.50, Stripe's minimum.
- If a code stops being valid before checkout, checkout stops with a reason. The customer is never
  silently charged the full price.
- Editing or switching off a code never changes existing bookings.

## Approaches

1. **Our own coupons, with uses counted from bookings (chosen).** The booking stores the coupon,
   the code and the discount. "Used" is a count of bookings that are live or have taken money.
   Every existing path that expires or cancels a booking releases the use without extra code.
2. **Our own coupons with a separate redemption table or counter.** Allows quick counts, but the
   app expires bookings in about eight places. Missing one would leak a use for good.
3. **Stripe promotion codes.** Little code, but the discount would only appear on Stripe's page.
   Our totals, deposits, quotation checks and refund limits would disagree with what was paid.

The user approved the design as a whole. The storage choice between 1 and 2 is the builder's call.

## Constraints found in the code

- `isQuoteBookingSuperseded` compares the booking total with the quoted amount. It must compare
  the total before the discount, or every discounted quotation is flagged "Refund required".
- The total-use limit and per-email limit need a row lock on the coupon in the same transaction
  that inserts the booking.
- Coupon lookups are rate limited so codes can't be guessed in bulk.
- Guest previews don't say whether an email has used a code. That is only checked at checkout.
- Needs a new migration, `0013_coupons`, before the code is deployed.
