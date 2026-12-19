import "server-only";
import { cookies } from "next/headers";
import { env } from "@/config/env";

/**
 * Remembers which unpaid checkouts (holds) this browser started, so starting a new one only
 * ever releases this browser's own holds (see `releaseExcessHolds`). Holds a stranger starts
 * with someone else's email are never in that person's cookie. Only booking ids are stored;
 * they grant no access to anything.
 */
const COOKIE_NAME = "hw_checkout_holds";
const MAX_REMEMBERED = 10;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function readBrowserHoldIds(): Promise<string[]> {
  const raw = (await cookies()).get(COOKIE_NAME)?.value ?? "";
  return raw
    .split(".")
    .filter((id) => UUID.test(id))
    .slice(-MAX_REMEMBERED);
}

/** Only callable from a Server Function (it sets a cookie). */
export async function rememberBrowserHold(bookingId: string): Promise<void> {
  const ids = [
    ...(await readBrowserHoldIds()).filter((id) => id !== bookingId),
    bookingId,
  ].slice(-MAX_REMEMBERED);
  (await cookies()).set(COOKIE_NAME, ids.join("."), {
    httpOnly: true,
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    path: "/",
    // Holds last minutes; a day comfortably covers a customer's checkout session.
    maxAge: 24 * 60 * 60,
  });
}
