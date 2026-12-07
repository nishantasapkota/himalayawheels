import { NextResponse } from "next/server";
import { getStripeGateway } from "@/server/integrations/stripe";
import { handleStripeWebhookEvent } from "@/server/services/payment.service";

export async function POST(request: Request): Promise<NextResponse> {
  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing webhook signature." }, { status: 400 });
  }

  const rawBody = await request.text();

  let event;
  try {
    event = getStripeGateway().verifyWebhookEvent(rawBody, signature);
  } catch {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 400 });
  }

  try {
    const result = await handleStripeWebhookEvent(event);
    return NextResponse.json({ received: true, processed: result.processed });
  } catch (err) {
    // Log event id/type only; never leak stack traces or internals to caller.
    console.error("Stripe webhook processing failed", {
      eventId: event.id,
      eventType: event.type,
      message: err instanceof Error ? err.message : "unknown_error",
    });
    return NextResponse.json({ error: "Webhook processing error." }, { status: 500 });
  }
}
