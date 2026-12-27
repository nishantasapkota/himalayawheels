-- Holidays and peak seasons, and an optional holiday price on each service.
-- A null holiday price means the normal price applies on every date.
CREATE TABLE IF NOT EXISTS "holiday" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"starts_on" date NOT NULL,
	"ends_on" date NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "holiday_kind_valid" CHECK ("holiday"."kind" IN ('holiday', 'peak_season')),
	CONSTRAINT "holiday_date_order" CHECK ("holiday"."ends_on" >= "holiday"."starts_on")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "holiday_dates_idx" ON "holiday" USING btree ("starts_on","ends_on");
--> statement-breakpoint
ALTER TABLE "vehicle" ADD COLUMN IF NOT EXISTS "holiday_price_cents" integer CONSTRAINT "vehicle_holiday_price_non_negative" CHECK ("holiday_price_cents" >= 0);
--> statement-breakpoint
ALTER TABLE "tour" ADD COLUMN IF NOT EXISTS "holiday_price_cents" integer CONSTRAINT "tour_holiday_price_non_negative" CHECK ("holiday_price_cents" >= 0);
--> statement-breakpoint
ALTER TABLE "transfer_rate" ADD COLUMN IF NOT EXISTS "holiday_price_cents" integer CONSTRAINT "transfer_rate_holiday_price_non_negative" CHECK ("holiday_price_cents" >= 0);
