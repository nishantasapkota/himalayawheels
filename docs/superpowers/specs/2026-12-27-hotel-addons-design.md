# Hotel add-ons for airport transfers: design

Status: approved in conversation on 2026-12-27, with rooms priced per night. Corrected the same day:
the setup lives on the Airport Transfers admin page, and hotels have no name anywhere.

## Intent

A customer booking an airport transfer can add a hotel stay and pay for both together. Hotels are
set up in admin, separately from the per-tour add-ons, which don't change.

## Goals

- **Admin, on the Airport Transfers page (staff and admin):** a hotel add-on has the destination
  areas it is offered in and an on/off switch. No hotel name. Each area has at most one.
  - Room types (Normal, Deluxe...): a name and a price per room per night.
  - Extras: a free-form name and price ($0 allowed), and an optional group name.
- **Customer, airport transfer form:** choose one room type, rooms, nights and extras.
- The stay shows in the price summary, Stripe amount, booking page, admin booking and emails.

## Rules

- A room holds up to 3 people. Rooms can't go below passengers / 3, rounded up.
- Only one extra from each group. Ungrouped extras can be combined freely.
- Extras are charged once per booking, not per room or night.
- Offered on arrivals and round trips, never on departure-only transfers.
- One room type per booking. Check-in is the travel date.
- The customer gives no address when they add a room: the transfer says "Hotel booked by Himalaya
  Wheels", and the team tells them which hotel.
- The round-trip discount and pricing rules apply to the transfer only. Coupons and deposits apply
  to the whole total, as they do for tour add-ons.
- With no fixed transfer price, the choice goes to the team with the enquiry.
- If the add-on, a room type or an extra is switched off or removed before checkout, checkout stops with a
  reason. Nothing is silently dropped or repriced.
- Changes in admin never affect existing bookings.

## Non-goals

- Room availability or hotel confirmation. Payment is taken before the hotel confirms.
- Mixing room types, hotel stays on tours, city transfers or rentals, deleting hotels.

## Approaches

1. **One `hotel_addon` table with room types and extras stored on the hotel (chosen).** Matches how
   tour add-ons are stored; a hotel is always edited and read as a whole.
2. **Separate tables for hotels, room types and extras.** Better for reporting or live room stock,
   neither of which is wanted now.
3. **Reuse the tour add-on list with extra fields.** It has no quantities or groups, and the user
   asked for a separate add-on.

The stay is stored on the booking as price lines in the existing pricing snapshot, which every
booking screen and email already shows. (Builder's call.)

The `name` and `description` columns from migration 0014 stay in the table but are unused, so the
correction needed no further migration.
