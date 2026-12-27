-- Discount codes customers enter before paying online. Bookings keep the code and discount
-- they were created with; uses are counted from those bookings.
CREATE TABLE IF NOT EXISTS "coupon" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"description" text,
	"discount_type" "pricing_adjustment_type" NOT NULL,
	"discount_value" integer NOT NULL,
	"starts_on" date,
	"ends_on" date,
	"min_spend_cents" integer,
	"max_uses" integer,
	"applies_to" text[] NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "coupon_code_format" CHECK ("coupon"."code" ~ '^[A-Z0-9][A-Z0-9_-]{2,29}$'),
	CONSTRAINT "coupon_discount_range" CHECK (("coupon"."discount_type" = 'percent' AND "coupon"."discount_value" BETWEEN 1 AND 99) OR ("coupon"."discount_type" = 'fixed' AND "coupon"."discount_value" > 0)),
	CONSTRAINT "coupon_date_order" CHECK ("coupon"."starts_on" IS NULL OR "coupon"."ends_on" IS NULL OR "coupon"."ends_on" >= "coupon"."starts_on"),
	CONSTRAINT "coupon_min_spend_positive" CHECK ("coupon"."min_spend_cents" IS NULL OR "coupon"."min_spend_cents" > 0),
	CONSTRAINT "coupon_max_uses_positive" CHECK ("coupon"."max_uses" IS NULL OR "coupon"."max_uses" > 0),
	CONSTRAINT "coupon_applies_to_valid" CHECK (cardinality("coupon"."applies_to") > 0 AND "coupon"."applies_to" <@ ARRAY['tour', 'transfer', 'quotation']::text[])
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "coupon_code_idx" ON "coupon" USING btree ("code");
--> statement-breakpoint
ALTER TABLE "booking" ADD COLUMN IF NOT EXISTS "coupon_id" uuid CONSTRAINT "booking_coupon_id_coupon_id_fk" REFERENCES "public"."coupon"("id") ON DELETE restrict;
--> statement-breakpoint
ALTER TABLE "booking" ADD COLUMN IF NOT EXISTS "coupon_code" text;
--> statement-breakpoint
ALTER TABLE "booking" ADD COLUMN IF NOT EXISTS "discount_cents" integer DEFAULT 0 NOT NULL CONSTRAINT "booking_discount_non_negative" CHECK ("discount_cents" >= 0);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "booking_coupon_idx" ON "booking" USING btree ("coupon_id") WHERE "coupon_id" IS NOT NULL;
