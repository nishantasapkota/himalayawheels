-- Hotels customers can add to an airport transfer, with room types priced per night and extras.
CREATE TABLE IF NOT EXISTS "hotel_addon" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"zone_ids" uuid[] NOT NULL,
	"room_types" jsonb NOT NULL,
	"extras" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "hotel_addon_has_zone" CHECK (cardinality("hotel_addon"."zone_ids") > 0),
	CONSTRAINT "hotel_addon_has_room_type" CHECK (jsonb_typeof("hotel_addon"."room_types") = 'array' AND "hotel_addon"."room_types" <> '[]'::jsonb)
);
