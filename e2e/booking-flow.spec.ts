import { expect, test } from "@playwright/test";

test.describe("Himalaya Wheels key booking & security flows", () => {
  test("home -> vehicles catalog -> vehicle detail -> booking wizard live AUD price", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /private cars with drivers in nepal/i }),
    ).toBeVisible();

    // Navigate to fleet catalog and filter by 4WD
    await page.getByRole("link", { name: /see all \d+ vehicles/i }).click();
    await expect(page).toHaveURL(/\/vehicles/);
    await expect(page.getByRole("link", { name: "Compact City Sedan", exact: true }).first()).toBeVisible();

    // Open a vehicle detail page
    await page.getByRole("link", { name: /mountain 4wd utility/i }).first().click();
    await expect(page).toHaveURL(/\/vehicles\/mountain-4wd-utility/);
    await expect(page.getByText(/driver included/i).first()).toBeVisible();

    // Proceed to booking wizard pre-filled with the selected vehicle
    await page.getByRole("link", { name: /book mountain 4wd utility/i }).click();
    await expect(page).toHaveURL(/\/book\?service=rental&vehicle=mountain-4wd-utility/);

    // Verify server-calculated AUD price summary renders
    const summaryCard = page.locator("aside");
    await expect(summaryCard.getByText(/price summary/i)).toBeVisible();
    await expect(summaryCard.getByText(/AUD \$/).first()).toBeVisible();

    // Fill guest checkout details
    await page.getByLabel("Full name").fill("Playwright Test Traveller");
    await page.getByLabel("Email address").fill("playwright@example.com");
    await page.getByLabel("Phone / WhatsApp").fill("+61 400 123 456");

    // When STRIPE_SECRET_KEY (sk_test_...) is configured, submitting redirects to Stripe Checkout.
    // Otherwise the server cleanly rolls back the hold and returns a friendly unavailability alert.
    await page.getByRole("button", { name: /continue to secure stripe checkout/i }).click();

    if (/^(sk|rk)_test_/.test(process.env.STRIPE_SECRET_KEY ?? "")) {
      await page.waitForURL(/checkout\.stripe\.com/, { timeout: 20_000 });
      expect(page.url()).toContain("checkout.stripe.com");
    } else {
      await expect(page.getByRole("alert")).toBeVisible({ timeout: 10_000 });
    }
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
    await expect(page.getByText(/tribhuvan international airport/i).first()).toBeVisible();

    await page.goto("/tours");
    await expect(page.getByRole("heading", { name: /multi-day jeep tours/i })).toBeVisible();

    await page.goto("/flight-inquiry");
    await expect(page.getByRole("heading", { name: /nepal flight inquiry/i })).toBeVisible();

    await page.goto("/contact");
    await expect(page.getByRole("heading", { name: /contact himalaya wheels/i })).toBeVisible();
  });
});
