CREATE TABLE IF NOT EXISTS "admin_notification" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "type" text NOT NULL,
  "title" text NOT NULL,
  "body" text NOT NULL,
  "href" text NOT NULL,
  "is_read" boolean DEFAULT false NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "admin_notification_unread_created_idx" ON "admin_notification" USING btree ("is_read", "created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "admin_notification_created_idx" ON "admin_notification" USING btree ("created_at");
