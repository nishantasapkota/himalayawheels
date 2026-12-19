import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { type EmailMessage, getEmailProvider } from "@/server/integrations/email";

type EmailDeliveryTracker = {
  failedError: Error | null;
};

const deliveryStorage = new AsyncLocalStorage<EmailDeliveryTracker>();

/**
 * Runs an auth handler inside a request-scoped tracker so failures inside
 * Better Auth background/after-transaction email hooks are observable even
 * when Better Auth catches and logs them internally.
 */
export async function withAuthEmailTracking<T>(
  fn: () => Promise<T>,
): Promise<{ result: T; emailError: Error | null }> {
  const tracker: EmailDeliveryTracker = { failedError: null };
  const result = await deliveryStorage.run(tracker, fn);
  return { result, emailError: tracker.failedError };
}

/**
 * Sends an auth email through the configured provider and records any
 * delivery error on the active request tracker before rethrowing.
 */
export async function sendAuthEmail(message: EmailMessage): Promise<void> {
  try {
    await getEmailProvider().send(message);
  } catch (err) {
    const error = err instanceof Error ? err : new Error("Email delivery failed");
    const tracker = deliveryStorage.getStore();
    if (tracker) {
      tracker.failedError = error;
    }
    throw error;
  }
}
