-- Prevent overlapping active vehicle holds/bookings at the database level.
-- Uses half-open intervals [start_at, end_at) so back-to-back bookings
-- touching at the exact same timestamp do not conflict.
CREATE EXTENSION IF NOT EXISTS btree_gist;
--> statement-breakpoint
ALTER TABLE "booking"
  ADD CONSTRAINT "booking_no_vehicle_overlap"
  EXCLUDE USING gist (
    "vehicle_id" WITH =,
    tstzrange("start_at", "end_at", '[)') WITH &&
  )
  WHERE ("vehicle_id" IS NOT NULL AND "status" IN ('pending_payment', 'confirmed'));
