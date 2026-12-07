ALTER TABLE "inquiry" DROP CONSTRAINT IF EXISTS "inquiry_metadata_matches_type";--> statement-breakpoint
ALTER TABLE "inquiry" ADD CONSTRAINT "inquiry_metadata_matches_type" CHECK (("inquiry"."type" NOT IN ('contact', 'quote')) = ("inquiry"."metadata" IS NOT NULL));--> statement-breakpoint
ALTER TABLE "booking" DROP CONSTRAINT IF EXISTS "booking_service_target";--> statement-breakpoint
ALTER TABLE "booking" ADD CONSTRAINT "booking_service_target" CHECK ((
        ("booking"."service_type" = 'rental' AND "booking"."vehicle_id" IS NOT NULL AND "booking"."tour_id" IS NULL AND "booking"."driving_area" IS NOT NULL)
        OR ("booking"."service_type" = 'airport_transfer' AND "booking"."vehicle_id" IS NOT NULL AND "booking"."tour_id" IS NULL AND "booking"."transfer_direction" IS NOT NULL AND "booking"."airport_code" IS NOT NULL)
        OR ("booking"."service_type" NOT IN ('rental', 'airport_transfer', 'tour', 'custom') AND "booking"."vehicle_id" IS NOT NULL AND "booking"."tour_id" IS NULL)
        OR ("booking"."service_type" = 'tour' AND "booking"."tour_id" IS NOT NULL)
        OR ("booking"."service_type" = 'custom')
      ));
