-- Indexes for hot read paths found in the query audit.
-- Plain CREATE INDEX (not CONCURRENTLY) because drizzle-kit migrate runs each file in a
-- transaction. On a large production table, create these CONCURRENTLY by hand first;
-- IF NOT EXISTS then makes this migration a no-op.
CREATE INDEX IF NOT EXISTS "inquiry_email_lower_idx" ON "inquiry" USING btree (lower("email"));
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "inquiry_created_at_idx" ON "inquiry" USING btree ("created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "booking_created_at_idx" ON "booking" USING btree ("created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "booking_inquiry_idx" ON "booking" USING btree ("inquiry_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "booking_payment_intent_idx" ON "booking" USING btree ("stripe_payment_intent_id");
