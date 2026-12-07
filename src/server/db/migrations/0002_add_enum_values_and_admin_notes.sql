ALTER TYPE "public"."inquiry_type" ADD VALUE IF NOT EXISTS 'vehicle_rental';--> statement-breakpoint
ALTER TYPE "public"."service_type" ADD VALUE IF NOT EXISTS 'city_transfer';--> statement-breakpoint
ALTER TABLE "inquiry" ADD COLUMN IF NOT EXISTS "admin_notes" text;
