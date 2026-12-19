import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { createEmailVerificationToken } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins/admin";
import { env } from "@/config/env";
import { ac, roles } from "@/lib/auth-permissions";
import { safeNextPath } from "@/lib/safe-redirect";
import { db, schema } from "@/server/db";
import { escapeHtml } from "@/server/integrations/email/escape";
import { sendAuthEmail } from "./email-delivery";

const isProduction = env.NODE_ENV === "production";

const trustedOrigins = Array.from(
  new Set(
    [
      env.NEXT_PUBLIC_APP_URL,
      env.BETTER_AUTH_URL,
      process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined,
      process.env.VERCEL_BRANCH_URL ? `https://${process.env.VERCEL_BRANCH_URL}` : undefined,
      process.env.VERCEL_PROJECT_PRODUCTION_URL
        ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
        : undefined,
    ].filter((origin): origin is string => Boolean(origin)),
  ),
);

function buildAuthBaseUrl(baseUrl: string): string {
  const trimmed = baseUrl.replace(/\/+$/, "");
  return trimmed.endsWith("/api/auth") ? trimmed : `${trimmed}/api/auth`;
}

async function sendVerificationEmailMessage({
  user,
  url,
}: {
  user: { email: string; name: string };
  url: string;
}): Promise<void> {
  await sendAuthEmail({
    to: user.email,
    subject: "Verify your Himalaya Wheels email",
    text: `Hi ${user.name},\n\nPlease verify your email address by visiting:\n${url}\n`,
    html: `<p>Hi ${escapeHtml(user.name)},</p><p>Please verify your email address by clicking the link below:</p><p><a href="${escapeHtml(url)}">Verify email</a></p>`,
  });
}

export const auth = betterAuth({
  appName: "Himalaya Wheels",
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins,

  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),

  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 12,
    maxPasswordLength: 128,
    revokeSessionsOnPasswordReset: true,
    async onExistingUserSignUp({ user }, request) {
      if (user.emailVerified) return;

      let callbackURL = "/account";
      if (request) {
        try {
          const contentType = request.headers.get("content-type") ?? "";
          if (contentType.includes("application/json")) {
            const body = (await request.clone().json()) as { callbackURL?: unknown };
            callbackURL =
              safeNextPath(typeof body.callbackURL === "string" ? body.callbackURL : null) ??
              "/account";
          }
        } catch {
          // Keep default callbackURL if request body cannot be parsed.
        }
      }

      const token = await createEmailVerificationToken(
        env.BETTER_AUTH_SECRET,
        user.email,
        undefined,
        3600,
        { userId: user.id },
      );
      const url = `${buildAuthBaseUrl(env.BETTER_AUTH_URL)}/verify-email?token=${token}&callbackURL=${encodeURIComponent(callbackURL)}`;
      await sendVerificationEmailMessage({ user, url });
    },
    async sendResetPassword({ user, url }) {
      await sendAuthEmail({
        to: user.email,
        subject: "Reset your Himalaya Wheels password",
        text: `Hi ${user.name},\n\nUse the link below to reset your password:\n${url}\n\nIf you did not request this, you can safely ignore this email.`,
        html: `<p>Hi ${escapeHtml(user.name)},</p><p>Use the link below to reset your password:</p><p><a href="${escapeHtml(url)}">Reset password</a></p><p>If you did not request this, you can safely ignore this email.</p>`,
      });
    },
  },

  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    async sendVerificationEmail({ user, url }) {
      await sendVerificationEmailMessage({ user, url });
    },
  },

  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // refresh daily
  },

  advanced: {
    cookiePrefix: "himalaya-wheels",
    useSecureCookies: isProduction,
    defaultCookieAttributes: {
      httpOnly: true,
      sameSite: "lax",
      secure: isProduction,
    },
  },

  plugins: [
    admin({
      defaultRole: "customer",
      adminRoles: ["admin"],
      ac,
      roles,
    }),
    // Must stay last so Server Actions that set auth cookies propagate them to Next.js.
    nextCookies(),
  ],
});

export type AuthInstance = typeof auth;
