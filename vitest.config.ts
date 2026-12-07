import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    // Deterministic placeholder env so unit tests run hermetically in CI without a .env file.
    env: {
      NODE_ENV: "test",
      DATABASE_URL: "postgres://test:test@localhost:5433/himalaya_wheels_test",
      BETTER_AUTH_SECRET: "test-only-secret-at-least-32-characters-long",
      BETTER_AUTH_URL: "http://localhost:3000",
      NEXT_PUBLIC_APP_URL: "http://localhost:3000",
      EMAIL_PROVIDER: "console",
      EMAIL_FROM: "Himalaya Wheels <test@example.com>",
      ADMIN_NOTIFICATION_EMAIL: "admin@example.com",
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      // Allow importing server-only service modules directly in Node unit tests.
      "server-only": path.resolve(__dirname, "./src/test/empty-module.ts"),
    },
  },
});
