import "server-only";
import { z } from "zod";

/**
 * Server-side environment, validated once at module load.
 *
 * Importing this module anywhere on the server (it is also imported from
 * `instrumentation.ts`) makes the process fail fast on a bad configuration
 * instead of failing later on the first request that needs a missing value.
 *
 * Never add secrets with a NEXT_PUBLIC_ prefix: those are inlined into the
 * client bundle. Public values live in `public-env.ts`.
 */

/** Treat `KEY=` (empty string) in .env files as "not set". */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === "" ? undefined : value), schema.optional());

const serverEnvSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

    // Database
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    /** postgres.js pool size per server instance. Keep (instances × this) under the DB's limit. */
    DATABASE_POOL_MAX: optional(z.coerce.number().int().min(1).max(100)),

    // Better Auth
    BETTER_AUTH_SECRET: z.string().min(32, "must be at least 32 characters"),
    BETTER_AUTH_URL: z.url(),

    // Public origin of the app (also exposed to the client via public-env.ts)
    NEXT_PUBLIC_APP_URL: z.url(),

    // Email (provider is swappable behind server/integrations/email)
    EMAIL_PROVIDER: z.enum(["console", "resend"]).default("console"),
    EMAIL_FROM: z.string().min(3),
    ADMIN_NOTIFICATION_EMAIL: z.email(),
    RESEND_API_KEY: optional(z.string().startsWith("re_")),

    // Stripe: test mode only for this project (sk_test_ or restricted rk_test_), live keys rejected.
    STRIPE_SECRET_KEY: optional(
      z.string().regex(/^(sk|rk)_test_/, "only Stripe test keys (sk_test_ or rk_test_) are allowed"),
    ),
    STRIPE_WEBHOOK_SECRET: optional(z.string().startsWith("whsec_")),

    // Protects the scheduled checkout-expiry route (/api/cron/expire-holds).
    CRON_SECRET: optional(z.string().min(32, "must be at least 32 characters")),

    // Rate limiting (an in-memory limiter is used in development when unset).
    UPSTASH_REDIS_REST_URL: optional(z.url({ protocol: /^https$/ })),
    UPSTASH_REDIS_REST_TOKEN: optional(z.string().min(1)),

    // Number of trusted reverse proxies that APPEND to X-Forwarded-For in front of the app.
    // The client IP is read from the right (the entry our own proxy added), never the
    // client-controlled leftmost entry. Vercel overwrites the header, so 1 is correct there.
    TRUSTED_PROXY_COUNT: z.coerce.number().int().min(0).max(10).default(1),
  })
  .superRefine((env, ctx) => {
    const requireVar = (key: keyof typeof env, reason: string) => {
      if (!env[key]) {
        ctx.addIssue({ code: "custom", path: [key], message: `is required ${reason}` });
      }
    };

    if (env.EMAIL_PROVIDER === "resend") requireVar("RESEND_API_KEY", "when EMAIL_PROVIDER=resend");

    // During `next build`, Next.js forces NODE_ENV=production while collecting route metadata,
    // even in CI/Docker build stages where runtime secrets are injected later at container start.
    // Enforce runtime-only production secrets whenever we are NOT in the static build phase.
    const isBuildPhase = process.env.NEXT_PHASE === "phase-production-build";
    if (env.NODE_ENV === "production" && !isBuildPhase) {
      const reason = "in production";
      requireVar("STRIPE_SECRET_KEY", reason);
      requireVar("STRIPE_WEBHOOK_SECRET", reason);
      requireVar("CRON_SECRET", reason);
      requireVar("UPSTASH_REDIS_REST_URL", reason);
      requireVar("UPSTASH_REDIS_REST_TOKEN", reason);
      if (env.EMAIL_PROVIDER === "console") {
        ctx.addIssue({
          code: "custom",
          path: ["EMAIL_PROVIDER"],
          message: "the console email provider cannot be used in production",
        });
      }
    }
  });

export type ServerEnv = z.infer<typeof serverEnvSchema>;

function parseServerEnv(): ServerEnv {
  const result = serverEnvSchema.safeParse(process.env);
  if (!result.success) {
    // prettifyError reports variable names and rule messages only, never values.
    console.error(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
    throw new Error("Invalid environment variables. See the log above for details.");
  }
  return result.data;
}

export const env: ServerEnv = parseServerEnv();
