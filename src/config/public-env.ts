import { z } from "zod";

/**
 * Values that are safe to ship to the browser. Next.js inlines
 * `process.env.NEXT_PUBLIC_*` at build time, so each key must be referenced
 * explicitly (no dynamic `process.env[key]` lookups).
 */
const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.url(),
});

export const publicEnv = publicEnvSchema.parse({
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
});
