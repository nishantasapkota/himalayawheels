-- Replace boolean allow_self_drive with three-state driver_mode ('with_driver', 'self_drive', 'both').
ALTER TABLE "vehicle" ADD COLUMN IF NOT EXISTS "driver_mode" text DEFAULT 'with_driver' NOT NULL;
--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'vehicle'
      AND column_name = 'allow_self_drive'
  ) THEN
    UPDATE "vehicle"
    SET "driver_mode" = 'both'
    WHERE "allow_self_drive" = true AND "driver_mode" = 'with_driver';
  END IF;
END $$;
--> statement-breakpoint
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'vehicle_driver_mode_valid'
  ) THEN
    ALTER TABLE "vehicle"
      ADD CONSTRAINT "vehicle_driver_mode_valid"
      CHECK ("driver_mode" IN ('with_driver', 'self_drive', 'both'));
  END IF;
END $$;
--> statement-breakpoint
ALTER TABLE "vehicle" DROP COLUMN IF EXISTS "allow_self_drive";
