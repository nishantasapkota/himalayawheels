import { expect, type Page, test } from "@playwright/test";

/** Page alerts, ignoring Next.js's always-present route announcer. */
function pageAlert(page: Page) {
  return page.locator('[role="alert"]:not(#__next-route-announcer__)');
}

test.describe("Himalaya Wheels key booking & security flows", () => {
  test("guest books an airport transfer without an account and gets the booking link", async ({
    page,
  }) => {
    await page.goto(
      "/book?service=airport_transfer&direction=arrival&airport=ktm-airport&destination=thamel-kathmandu",
    );

    // Server-calculated AUD price for a fixed-rate route.
    const summaryCard = page.locator("aside");
    await expect(summaryCard.getByText(/price summary/i)).toBeVisible();
    await expect(summaryCard.getByText(/AUD \$/).first()).toBeVisible();

    // Guest checkout and sign-in are offered side by side.
    await expect(page.getByRole("heading", { name: "Continue as guest" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Sign in or create account" })).toBeVisible();

    await page.getByLabel("Drop-off hotel or exact street address").fill("Hotel Yak & Yeti, Durbar Marg");
    await page.getByLabel("Full name").fill("Playwright Guest Traveller");
    await page.getByLabel("Email address", { exact: true }).fill("playwright-guest@example.com");
    await page.getByLabel("Confirm email address").fill("playwright-guest@example.org");
    await page.getByLabel("Phone / WhatsApp").fill("+61 400 123 456");

    // A mistyped confirmation email is caught before payment.
    await page.getByRole("button", { name: "Pay as guest" }).click();
    await expect(pageAlert(page)).toContainText(/don't match/i);
    await expect(page).toHaveURL(/\/book/);

    await page.getByLabel("Confirm email address").fill("playwright-guest@example.com");
    await page.getByRole("button", { name: "Pay as guest" }).click();

    // Without a Stripe test key the server rolls back the hold and shows a friendly alert.
    if (!/^(sk|rk)_test_/.test(process.env.STRIPE_SECRET_KEY ?? "")) {
      await expect(pageAlert(page)).toBeVisible({ timeout: 10_000 });
      return;
    }

    await page.waitForURL(/checkout\.stripe\.com/, { timeout: 30_000 });

    // Pay with Stripe's test card on the hosted Checkout page.
    await page.locator("#cardNumber").fill("4242 4242 4242 4242");
    await page.locator("#cardExpiry").fill("12 / 34");
    await page.locator("#cardCvc").fill("123");
    await page.locator("#billingName").fill("Playwright Guest Traveller");
    const postalCode = page.locator("#billingPostalCode");
    if (await postalCode.isVisible()) await postalCode.fill("2000");
    await page.locator('button[type="submit"]').first().click();

    await page.waitForURL(/\/booking\/success/, { timeout: 60_000 });
    const manageLink = page.getByRole("link", { name: "View / manage booking" });
    await expect(manageLink).toBeVisible();
    await expect(manageLink).toHaveAttribute("href", /\/booking\/HW-[0-9A-Z]{8}\?token=[0-9a-f]{64}/);

    // The guest link opens the receipt without signing in.
    await manageLink.click();
    await expect(page.getByText("Booking Receipt", { exact: true })).toBeVisible();
  });

  test("guest checkout sign-in option keeps the trip details", async ({ page }) => {
    await page.goto(
      "/book?service=airport_transfer&direction=arrival&airport=ktm-airport&destination=thamel-kathmandu",
    );
    await page.getByLabel("Drop-off hotel or exact street address").fill("Hotel Shanker, Lazimpat");
    await page.getByLabel("Full name").fill("Playwright Returning Customer");
    await page.getByRole("button", { name: "Sign in or create account" }).click();
    await expect(page).toHaveURL(/\/sign-in\?next=%2Fbook/);

    // Coming back to the booking page restores what was typed before leaving.
    const next = new URL(page.url()).searchParams.get("next")!;
    await page.goto(next);
    await expect(page.getByLabel("Full name")).toHaveValue("Playwright Returning Customer");
    await expect(page.getByLabel("Drop-off hotel or exact street address")).toHaveValue(
      "Hotel Shanker, Lazimpat",
    );
  });

  test("guest quotation link: an invalid token is refused", async ({ page }) => {
    await page.goto(`/quote/0f8f1c3e-6a51-4c1c-9c55-2b8d6d4f9a10?token=${"0".repeat(64)}`);
    await expect(page.getByRole("heading", { name: /quotation link isn't valid/i })).toBeVisible();
  });

  test("guest quotation link: a quoted enquiry can be paid without an account", async ({
    page,
  }) => {
    // Set E2E_GUEST_QUOTE_URL to a quotation link from a quote email (a quoted, unpaid enquiry).
    const quoteUrl = process.env.E2E_GUEST_QUOTE_URL;
    test.skip(!quoteUrl, "E2E_GUEST_QUOTE_URL is not set");

    await page.goto(quoteUrl!);
    await expect(page.getByRole("heading", { name: "Continue as guest" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Sign in or create account" })).toBeVisible();

    const phone = page.getByLabel("Phone / WhatsApp");
    if (await phone.isVisible()) await phone.fill("+61 400 123 456");
    await page.getByRole("button", { name: /pay as guest/i }).click();

    if (/^(sk|rk)_test_/.test(process.env.STRIPE_SECRET_KEY ?? "")) {
      await page.waitForURL(/checkout\.stripe\.com/, { timeout: 30_000 });
    } else {
      await expect(pageAlert(page)).toBeVisible({ timeout: 10_000 });
    }
  });

  test("find my booking gives the same answer whether or not the booking exists", async ({
    page,
  }) => {
    await page.goto("/booking/find");
    await page.getByLabel("Booking reference").fill("HW-ZZZZZZZZ");
    await page.getByLabel("Email used for the booking").fill("nobody@example.com");
    await page.getByRole("button", { name: /email me my booking link/i }).click();
    await expect(page.getByText(/if that reference and email match/i)).toBeVisible();
  });

  test("unauthenticated visitor is redirected from /admin to /sign-in", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/sign-in/);
    await expect(page.getByRole("heading", { name: /sign in/i })).toBeVisible();
  });

  test("airport transfer rates, tours, contact and flight inquiry pages load cleanly", async ({
    page,
  }) => {
    await page.goto("/airport-transfer");
    await expect(page.getByRole("heading", { name: /private airport transfers/i })).toBeVisible();
    // The full airport name is only shown as an option of the native airport picker,
    // and <option>s never count as visible, so check the picker's contents instead.
    await expect(page.getByRole("combobox", { name: "From airport" })).toContainText(
      /tribhuvan international airport/i,
    );

    await page.goto("/tours");
    await expect(page.getByRole("heading", { name: /multi-day jeep tours/i })).toBeVisible();

    await page.goto("/flight-inquiry");
    await expect(page.getByRole("heading", { name: /nepal flight inquiry/i })).toBeVisible();

    await page.goto("/contact");
    await expect(page.getByRole("heading", { name: /contact himalaya wheels/i })).toBeVisible();
  });
});
