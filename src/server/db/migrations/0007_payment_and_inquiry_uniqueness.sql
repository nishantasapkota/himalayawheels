-- A given Checkout Session / PaymentIntent can be applied to a booking only once,
-- even if the webhook (evt_...) and success-page reconcile (reconcile:cs_...) race.
-- Refund rows are excluded: several partial refunds can share one charge id.
CREATE UNIQUE INDEX IF NOT EXISTS "payment_booking_object_succeeded_idx"
  ON "payment" USING btree ("booking_id", "stripe_object_id")
  WHERE "status" = 'succeeded' AND "type" <> 'refund' AND "stripe_object_id" IS NOT NULL;
--> statement-breakpoint
-- Release any duplicate active quotation bookings left by earlier double clicks so the
-- index below can be created: keep the newest per inquiry, expire the rest (unpaid only).
UPDATE "booking" b
SET "status" = 'expired', "expires_at" = NULL
WHERE b."inquiry_id" IS NOT NULL
  AND b."status" = 'pending_payment'
  AND EXISTS (
    SELECT 1 FROM "booking" o
    WHERE o."inquiry_id" = b."inquiry_id"
      AND o."id" <> b."id"
      AND o."status" IN ('pending_payment', 'confirmed', 'completed')
      AND (o."status" <> 'pending_payment' OR o."created_at" > b."created_at")
  );
--> statement-breakpoint
-- At most one active (in checkout, confirmed or completed) booking per quoted inquiry.
CREATE UNIQUE INDEX IF NOT EXISTS "booking_inquiry_active_idx"
  ON "booking" USING btree ("inquiry_id")
  WHERE "inquiry_id" IS NOT NULL AND "status" IN ('pending_payment', 'confirmed', 'completed');
