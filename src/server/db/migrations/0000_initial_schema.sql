CREATE TYPE "public"."booking_status" AS ENUM('pending_payment', 'confirmed', 'completed', 'cancelled', 'refunded', 'expired');--> statement-breakpoint
CREATE TYPE "public"."cancelled_by" AS ENUM('customer', 'staff', 'system');--> statement-breakpoint
CREATE TYPE "public"."driving_area" AS ENUM('within_valley', 'outside_valley');--> statement-breakpoint
CREATE TYPE "public"."fuel_type" AS ENUM('petrol', 'diesel', 'electric', 'hybrid');--> statement-breakpoint
CREATE TYPE "public"."guide_post_status" AS ENUM('draft', 'published');--> statement-breakpoint
CREATE TYPE "public"."inquiry_status" AS ENUM('new', 'in_progress', 'quoted', 'converted', 'closed', 'spam');--> statement-breakpoint
CREATE TYPE "public"."inquiry_type" AS ENUM('contact', 'flight_inquiry', 'custom_trip', 'quote');--> statement-breakpoint
CREATE TYPE "public"."payment_mode" AS ENUM('full', 'deposit');--> statement-breakpoint
CREATE TYPE "public"."payment_request_status" AS ENUM('open', 'paid', 'expired', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."payment_request_type" AS ENUM('balance', 'quote');--> statement-breakpoint
CREATE TYPE "public"."payment_status" AS ENUM('pending', 'succeeded', 'failed');--> statement-breakpoint
CREATE TYPE "public"."payment_type" AS ENUM('deposit', 'balance', 'full', 'refund');--> statement-breakpoint
CREATE TYPE "public"."pricing_adjustment_type" AS ENUM('percent', 'fixed');--> statement-breakpoint
CREATE TYPE "public"."pricing_rule_scope" AS ENUM('all', 'service_type', 'vehicle_category', 'vehicle', 'tour');--> statement-breakpoint
CREATE TYPE "public"."service_type" AS ENUM('rental', 'airport_transfer', 'tour', 'custom');--> statement-breakpoint
CREATE TYPE "public"."transfer_direction" AS ENUM('arrival', 'departure', 'round_trip');--> statement-breakpoint
CREATE TYPE "public"."transfer_zone_kind" AS ENUM('airport', 'area');--> statement-breakpoint
CREATE TYPE "public"."transmission" AS ENUM('manual', 'automatic', 'both');--> statement-breakpoint
CREATE TYPE "public"."transmission_preference" AS ENUM('any', 'manual', 'automatic');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('customer', 'staff', 'admin');--> statement-breakpoint
CREATE TYPE "public"."vehicle_category" AS ENUM('sedan_suv', 'jeep_4wd', 'van', 'bus', 'luxury', 'ev');--> statement-breakpoint
CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"token" text NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" text NOT NULL,
	"impersonated_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"role" "user_role" DEFAULT 'customer' NOT NULL,
	"banned" boolean DEFAULT false NOT NULL,
	"ban_reason" text,
	"ban_expires" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tour" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"summary" text NOT NULL,
	"description" text NOT NULL,
	"duration_days" integer NOT NULL,
	"vehicle_type" "vehicle_category" NOT NULL,
	"max_passengers" integer NOT NULL,
	"base_price_cents" integer NOT NULL,
	"currency" char(3) DEFAULT 'AUD' NOT NULL,
	"itinerary" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"inclusions" text[] DEFAULT '{}'::text[] NOT NULL,
	"exclusions" text[] DEFAULT '{}'::text[] NOT NULL,
	"images" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"tags" text[] DEFAULT '{}'::text[] NOT NULL,
	"requires_quote" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tour_slug_format" CHECK ("tour"."slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
	CONSTRAINT "tour_duration_positive" CHECK ("tour"."duration_days" >= 1),
	CONSTRAINT "tour_max_passengers_positive" CHECK ("tour"."max_passengers" >= 1),
	CONSTRAINT "tour_price_non_negative" CHECK ("tour"."base_price_cents" >= 0),
	CONSTRAINT "tour_currency_aud" CHECK (currency = 'AUD')
);
--> statement-breakpoint
CREATE TABLE "vehicle" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"category" "vehicle_category" NOT NULL,
	"description" text,
	"seats_min" integer NOT NULL,
	"seats_max" integer NOT NULL,
	"bags" integer NOT NULL,
	"transmission" "transmission" NOT NULL,
	"fuel_type" "fuel_type" NOT NULL,
	"daily_price_cents" integer NOT NULL,
	"currency" char(3) DEFAULT 'AUD' NOT NULL,
	"images" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"features" text[] DEFAULT '{}'::text[] NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vehicle_slug_format" CHECK ("vehicle"."slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
	CONSTRAINT "vehicle_seats_valid" CHECK ("vehicle"."seats_min" >= 1 AND "vehicle"."seats_max" >= "vehicle"."seats_min"),
	CONSTRAINT "vehicle_bags_non_negative" CHECK ("vehicle"."bags" >= 0),
	CONSTRAINT "vehicle_price_non_negative" CHECK ("vehicle"."daily_price_cents" >= 0),
	CONSTRAINT "vehicle_currency_aud" CHECK (currency = 'AUD')
);
--> statement-breakpoint
CREATE TABLE "pricing_rule" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"scope" "pricing_rule_scope" NOT NULL,
	"service_type" "service_type",
	"vehicle_category" "vehicle_category",
	"vehicle_id" uuid,
	"tour_id" uuid,
	"starts_on" date NOT NULL,
	"ends_on" date NOT NULL,
	"adjustment_type" "pricing_adjustment_type" NOT NULL,
	"adjustment_value" integer NOT NULL,
	"priority" integer DEFAULT 0 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pricing_rule_date_order" CHECK ("pricing_rule"."ends_on" >= "pricing_rule"."starts_on"),
	CONSTRAINT "pricing_rule_percent_bounds" CHECK ("pricing_rule"."adjustment_type" <> 'percent' OR "pricing_rule"."adjustment_value" BETWEEN -9900 AND 100000),
	CONSTRAINT "pricing_rule_scope_target" CHECK ((
        ("pricing_rule"."scope" = 'all' AND num_nonnulls("pricing_rule"."service_type", "pricing_rule"."vehicle_category", "pricing_rule"."vehicle_id", "pricing_rule"."tour_id") = 0)
        OR ("pricing_rule"."scope" = 'service_type' AND "pricing_rule"."service_type" IS NOT NULL AND num_nonnulls("pricing_rule"."vehicle_category", "pricing_rule"."vehicle_id", "pricing_rule"."tour_id") = 0)
        OR ("pricing_rule"."scope" = 'vehicle_category' AND "pricing_rule"."vehicle_category" IS NOT NULL AND num_nonnulls("pricing_rule"."service_type", "pricing_rule"."vehicle_id", "pricing_rule"."tour_id") = 0)
        OR ("pricing_rule"."scope" = 'vehicle' AND "pricing_rule"."vehicle_id" IS NOT NULL AND num_nonnulls("pricing_rule"."service_type", "pricing_rule"."vehicle_category", "pricing_rule"."tour_id") = 0)
        OR ("pricing_rule"."scope" = 'tour' AND "pricing_rule"."tour_id" IS NOT NULL AND num_nonnulls("pricing_rule"."service_type", "pricing_rule"."vehicle_category", "pricing_rule"."vehicle_id") = 0)
      ))
);
--> statement-breakpoint
CREATE TABLE "site_setting" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"payment_mode" "payment_mode" DEFAULT 'full' NOT NULL,
	"deposit_percent" integer DEFAULT 30 NOT NULL,
	"free_cancellation_hours" integer DEFAULT 24 NOT NULL,
	"hold_minutes" integer DEFAULT 30 NOT NULL,
	"outside_valley_surcharge_percent" integer DEFAULT 0 NOT NULL,
	"round_trip_discount_percent" integer DEFAULT 0 NOT NULL,
	"transfer_block_minutes" integer DEFAULT 180 NOT NULL,
	"currency" char(3) DEFAULT 'AUD' NOT NULL,
	"contact_email" text NOT NULL,
	"contact_phone" text NOT NULL,
	"whatsapp_number" text NOT NULL,
	"business_address" text NOT NULL,
	"updated_by_user_id" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "site_setting_singleton" CHECK ("site_setting"."id" = 1),
	CONSTRAINT "site_setting_deposit_percent" CHECK ("site_setting"."deposit_percent" BETWEEN 1 AND 100),
	CONSTRAINT "site_setting_cancellation_hours" CHECK ("site_setting"."free_cancellation_hours" BETWEEN 0 AND 720),
	CONSTRAINT "site_setting_hold_minutes" CHECK ("site_setting"."hold_minutes" BETWEEN 30 AND 1440),
	CONSTRAINT "site_setting_outside_valley" CHECK ("site_setting"."outside_valley_surcharge_percent" BETWEEN 0 AND 200),
	CONSTRAINT "site_setting_round_trip" CHECK ("site_setting"."round_trip_discount_percent" BETWEEN 0 AND 50),
	CONSTRAINT "site_setting_transfer_block" CHECK ("site_setting"."transfer_block_minutes" BETWEEN 30 AND 1440),
	CONSTRAINT "site_setting_currency_aud" CHECK (currency = 'AUD')
);
--> statement-breakpoint
CREATE TABLE "transfer_rate" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"airport_zone_id" uuid NOT NULL,
	"destination_zone_id" uuid NOT NULL,
	"vehicle_category" "vehicle_category" NOT NULL,
	"price_cents" integer NOT NULL,
	"currency" char(3) DEFAULT 'AUD' NOT NULL,
	"estimated_duration_minutes" integer NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "transfer_rate_distinct_zones" CHECK ("transfer_rate"."airport_zone_id" <> "transfer_rate"."destination_zone_id"),
	CONSTRAINT "transfer_rate_price_non_negative" CHECK ("transfer_rate"."price_cents" >= 0),
	CONSTRAINT "transfer_rate_duration_positive" CHECK ("transfer_rate"."estimated_duration_minutes" > 0),
	CONSTRAINT "transfer_rate_currency_aud" CHECK (currency = 'AUD')
);
--> statement-breakpoint
CREATE TABLE "transfer_zone" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"kind" "transfer_zone_kind" NOT NULL,
	"airport_code" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "transfer_zone_airport_code" CHECK (("transfer_zone"."kind" = 'airport' AND "transfer_zone"."airport_code" ~ '^[A-Z]{3}$') OR ("transfer_zone"."kind" = 'area' AND "transfer_zone"."airport_code" IS NULL))
);
--> statement-breakpoint
CREATE TABLE "booking" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reference" text NOT NULL,
	"user_id" text,
	"service_type" "service_type" NOT NULL,
	"vehicle_id" uuid,
	"tour_id" uuid,
	"inquiry_id" uuid,
	"pickup_location" text NOT NULL,
	"dropoff_location" text NOT NULL,
	"start_at" timestamp with time zone NOT NULL,
	"end_at" timestamp with time zone NOT NULL,
	"passengers" integer NOT NULL,
	"transmission_preference" "transmission_preference",
	"driving_area" "driving_area",
	"transfer_direction" "transfer_direction",
	"airport_code" text,
	"flight_number" text,
	"track_flight" boolean DEFAULT false NOT NULL,
	"luggage_count" integer,
	"customer_name" text NOT NULL,
	"customer_email" text NOT NULL,
	"customer_phone" text NOT NULL,
	"notes" text,
	"status" "booking_status" DEFAULT 'pending_payment' NOT NULL,
	"payment_mode" "payment_mode" NOT NULL,
	"total_cents" integer NOT NULL,
	"deposit_cents" integer DEFAULT 0 NOT NULL,
	"amount_paid_cents" integer DEFAULT 0 NOT NULL,
	"amount_refunded_cents" integer DEFAULT 0 NOT NULL,
	"currency" char(3) DEFAULT 'AUD' NOT NULL,
	"pricing_snapshot" jsonb NOT NULL,
	"expires_at" timestamp with time zone,
	"stripe_checkout_session_id" text,
	"stripe_payment_intent_id" text,
	"access_token_hash" text,
	"confirmed_at" timestamp with time zone,
	"cancelled_at" timestamp with time zone,
	"cancelled_by" "cancelled_by",
	"cancellation_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "booking_reference_format" CHECK ("booking"."reference" ~ '^HW-[0-9A-HJKMNP-TV-Z]{8}$'),
	CONSTRAINT "booking_time_order" CHECK ("booking"."end_at" > "booking"."start_at"),
	CONSTRAINT "booking_passengers_positive" CHECK ("booking"."passengers" >= 1),
	CONSTRAINT "booking_luggage_non_negative" CHECK ("booking"."luggage_count" IS NULL OR "booking"."luggage_count" >= 0),
	CONSTRAINT "booking_total_non_negative" CHECK ("booking"."total_cents" >= 0),
	CONSTRAINT "booking_deposit_range" CHECK ("booking"."deposit_cents" BETWEEN 0 AND "booking"."total_cents"),
	CONSTRAINT "booking_paid_non_negative" CHECK ("booking"."amount_paid_cents" >= 0),
	CONSTRAINT "booking_refund_range" CHECK ("booking"."amount_refunded_cents" BETWEEN 0 AND "booking"."amount_paid_cents"),
	CONSTRAINT "booking_currency_aud" CHECK (currency = 'AUD'),
	CONSTRAINT "booking_pending_has_expiry" CHECK ("booking"."status" <> 'pending_payment' OR "booking"."expires_at" IS NOT NULL),
	CONSTRAINT "booking_service_target" CHECK ((
        ("booking"."service_type" = 'rental' AND "booking"."vehicle_id" IS NOT NULL AND "booking"."tour_id" IS NULL AND "booking"."driving_area" IS NOT NULL)
        OR ("booking"."service_type" = 'airport_transfer' AND "booking"."vehicle_id" IS NOT NULL AND "booking"."tour_id" IS NULL AND "booking"."transfer_direction" IS NOT NULL AND "booking"."airport_code" IS NOT NULL)
        OR ("booking"."service_type" = 'tour' AND "booking"."tour_id" IS NOT NULL)
        OR ("booking"."service_type" = 'custom')
      ))
);
--> statement-breakpoint
CREATE TABLE "payment" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"booking_id" uuid NOT NULL,
	"stripe_event_id" text NOT NULL,
	"stripe_object_id" text,
	"type" "payment_type" NOT NULL,
	"amount_cents" integer NOT NULL,
	"currency" char(3) DEFAULT 'AUD' NOT NULL,
	"status" "payment_status" NOT NULL,
	"raw_event_type" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payment_amount_non_negative" CHECK ("payment"."amount_cents" >= 0),
	CONSTRAINT "payment_currency_aud" CHECK (currency = 'AUD')
);
--> statement-breakpoint
CREATE TABLE "payment_request" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"booking_id" uuid NOT NULL,
	"type" "payment_request_type" NOT NULL,
	"amount_cents" integer NOT NULL,
	"currency" char(3) DEFAULT 'AUD' NOT NULL,
	"status" "payment_request_status" DEFAULT 'open' NOT NULL,
	"stripe_checkout_session_id" text,
	"expires_at" timestamp with time zone NOT NULL,
	"paid_at" timestamp with time zone,
	"created_by_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payment_request_amount_positive" CHECK ("payment_request"."amount_cents" > 0),
	CONSTRAINT "payment_request_currency_aud" CHECK (currency = 'AUD')
);
--> statement-breakpoint
CREATE TABLE "stripe_webhook_event" (
	"id" text PRIMARY KEY NOT NULL,
	"type" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inquiry" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" "inquiry_type" NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text,
	"message" text NOT NULL,
	"metadata" jsonb,
	"status" "inquiry_status" DEFAULT 'new' NOT NULL,
	"assigned_to_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inquiry_metadata_matches_type" CHECK (("inquiry"."type" IN ('flight_inquiry', 'custom_trip')) = ("inquiry"."metadata" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_user_id" text,
	"action" text NOT NULL,
	"entity" text NOT NULL,
	"entity_id" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "faq" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"question" text NOT NULL,
	"answer" text NOT NULL,
	"category" text DEFAULT 'general' NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"is_published" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "guide_post" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"excerpt" text NOT NULL,
	"body" text NOT NULL,
	"cover_image" jsonb,
	"tags" text[] DEFAULT '{}'::text[] NOT NULL,
	"status" "guide_post_status" DEFAULT 'draft' NOT NULL,
	"published_at" timestamp with time zone,
	"author_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "guide_post_slug_format" CHECK ("guide_post"."slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
	CONSTRAINT "guide_post_published_at" CHECK ("guide_post"."status" <> 'published' OR "guide_post"."published_at" IS NOT NULL)
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pricing_rule" ADD CONSTRAINT "pricing_rule_vehicle_id_vehicle_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicle"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pricing_rule" ADD CONSTRAINT "pricing_rule_tour_id_tour_id_fk" FOREIGN KEY ("tour_id") REFERENCES "public"."tour"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_setting" ADD CONSTRAINT "site_setting_updated_by_user_id_user_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_rate" ADD CONSTRAINT "transfer_rate_airport_zone_id_transfer_zone_id_fk" FOREIGN KEY ("airport_zone_id") REFERENCES "public"."transfer_zone"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_rate" ADD CONSTRAINT "transfer_rate_destination_zone_id_transfer_zone_id_fk" FOREIGN KEY ("destination_zone_id") REFERENCES "public"."transfer_zone"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking" ADD CONSTRAINT "booking_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking" ADD CONSTRAINT "booking_vehicle_id_vehicle_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicle"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking" ADD CONSTRAINT "booking_tour_id_tour_id_fk" FOREIGN KEY ("tour_id") REFERENCES "public"."tour"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking" ADD CONSTRAINT "booking_inquiry_id_inquiry_id_fk" FOREIGN KEY ("inquiry_id") REFERENCES "public"."inquiry"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment" ADD CONSTRAINT "payment_booking_id_booking_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."booking"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_request" ADD CONSTRAINT "payment_request_booking_id_booking_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."booking"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_request" ADD CONSTRAINT "payment_request_created_by_user_id_user_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inquiry" ADD CONSTRAINT "inquiry_assigned_to_user_id_user_id_fk" FOREIGN KEY ("assigned_to_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_actor_user_id_user_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "guide_post" ADD CONSTRAINT "guide_post_author_user_id_user_id_fk" FOREIGN KEY ("author_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "account_user_id_idx" ON "account" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "session_user_id_idx" ON "session" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "user_role_idx" ON "user" USING btree ("role");--> statement-breakpoint
CREATE INDEX "verification_identifier_idx" ON "verification" USING btree ("identifier");--> statement-breakpoint
CREATE UNIQUE INDEX "tour_slug_idx" ON "tour" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "tour_active_sort_idx" ON "tour" USING btree ("is_active","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "vehicle_slug_idx" ON "vehicle" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "vehicle_active_sort_idx" ON "vehicle" USING btree ("is_active","sort_order");--> statement-breakpoint
CREATE INDEX "pricing_rule_active_dates_idx" ON "pricing_rule" USING btree ("is_active","starts_on","ends_on");--> statement-breakpoint
CREATE UNIQUE INDEX "transfer_rate_route_category_idx" ON "transfer_rate" USING btree ("airport_zone_id","destination_zone_id","vehicle_category");--> statement-breakpoint
CREATE UNIQUE INDEX "transfer_zone_slug_idx" ON "transfer_zone" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "booking_reference_idx" ON "booking" USING btree ("reference");--> statement-breakpoint
CREATE UNIQUE INDEX "booking_checkout_session_idx" ON "booking" USING btree ("stripe_checkout_session_id");--> statement-breakpoint
CREATE UNIQUE INDEX "booking_access_token_hash_idx" ON "booking" USING btree ("access_token_hash");--> statement-breakpoint
CREATE INDEX "booking_status_start_idx" ON "booking" USING btree ("status","start_at");--> statement-breakpoint
CREATE INDEX "booking_vehicle_time_idx" ON "booking" USING btree ("vehicle_id","start_at","end_at");--> statement-breakpoint
CREATE INDEX "booking_user_idx" ON "booking" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "booking_customer_email_idx" ON "booking" USING btree (lower("customer_email"));--> statement-breakpoint
CREATE INDEX "booking_pending_expiry_idx" ON "booking" USING btree ("expires_at") WHERE "booking"."status" = 'pending_payment';--> statement-breakpoint
CREATE UNIQUE INDEX "payment_stripe_event_idx" ON "payment" USING btree ("stripe_event_id");--> statement-breakpoint
CREATE INDEX "payment_booking_idx" ON "payment" USING btree ("booking_id");--> statement-breakpoint
CREATE UNIQUE INDEX "payment_request_session_idx" ON "payment_request" USING btree ("stripe_checkout_session_id");--> statement-breakpoint
CREATE INDEX "payment_request_booking_idx" ON "payment_request" USING btree ("booking_id");--> statement-breakpoint
CREATE UNIQUE INDEX "payment_request_one_open_idx" ON "payment_request" USING btree ("booking_id") WHERE "payment_request"."status" = 'open';--> statement-breakpoint
CREATE INDEX "inquiry_status_created_idx" ON "inquiry" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "inquiry_type_idx" ON "inquiry" USING btree ("type");--> statement-breakpoint
CREATE INDEX "audit_log_entity_idx" ON "audit_log" USING btree ("entity","entity_id");--> statement-breakpoint
CREATE INDEX "audit_log_actor_idx" ON "audit_log" USING btree ("actor_user_id");--> statement-breakpoint
CREATE INDEX "audit_log_created_idx" ON "audit_log" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "faq_published_sort_idx" ON "faq" USING btree ("is_published","category","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "guide_post_slug_idx" ON "guide_post" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "guide_post_status_published_idx" ON "guide_post" USING btree ("status","published_at");