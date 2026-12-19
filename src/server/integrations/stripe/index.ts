import "server-only";
import { env } from "@/config/env";
import { StripeSdkGateway } from "./client";
import type { StripeGateway } from "./types";

let cachedGateway: StripeGateway | null = null;

export function getStripeGateway(): StripeGateway {
  if (cachedGateway) return cachedGateway;

  if (!env.STRIPE_SECRET_KEY) {
    throw new Error(
      "STRIPE_SECRET_KEY is not configured. Add a Stripe test key (sk_test_...) to .env.",
    );
  }

  cachedGateway = new StripeSdkGateway(
    env.STRIPE_SECRET_KEY,
    env.STRIPE_WEBHOOK_SECRET,
  );
  return cachedGateway;
}

export type {
  CreateCheckoutSessionInput,
  CreatedCheckoutSession,
  CreatedRefund,
  CreateRefundInput,
  PaymentIntentRefundable,
  StripeGateway,
} from "./types";
