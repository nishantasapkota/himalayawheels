-- CMS-managed slides for the homepage fleet carousel. Each slide points at a vehicle;
-- price and specs are read live from that vehicle, text fields are optional overrides.
CREATE TABLE IF NOT EXISTS "fleet_carousel_slide" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"image" jsonb,
	"title" text,
	"short_name" text,
	"description" text,
	"highlights" text[] DEFAULT '{}'::text[] NOT NULL,
	"price_note" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_published" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fleet_carousel_slide_vehicle_id_vehicle_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicle"("id") ON DELETE cascade ON UPDATE no action
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "fleet_carousel_slide_published_sort_idx" ON "fleet_carousel_slide" USING btree ("is_published","sort_order");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "fleet_carousel_slide_vehicle_idx" ON "fleet_carousel_slide" USING btree ("vehicle_id");
