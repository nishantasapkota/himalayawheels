-- The business is not limited by fleet size: when its own vehicles are busy it sources one
-- from partner rental services. Overlapping bookings on the same vehicle record are allowed.
-- The btree_gist extension is left installed (harmless, and dropping it needs extra rights).
ALTER TABLE "booking" DROP CONSTRAINT IF EXISTS "booking_no_vehicle_overlap";
