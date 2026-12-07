import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins/admin";
import { env } from "@/config/env";
import { ac, roles } from "@/lib/auth-permissions";
import { db, schema } from "@/server/db";
import { getEmailProvider } from "@/server/integrations/email";

const isProduction = env.NODE_ENV === "production";

export const auth = betterAuth({
  appName: "Himalaya Wheels",
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins: [env.NEXT_PUBLIC_APP_URL],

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
    async sendResetPassword({ user, url }) {
      await getEmailProvider().send({
        to: user.email,
        subject: "Reset your Himalaya Wheels password",
        text: `Hi ${user.name},\n\nUse the link below to reset your password:\n${url}\n\nIf you did not request this, you can safely ignore this email.`,
        html: `<p>Hi ${escapeHtml(user.name)},</p><p>Use the link below to reset your password:</p><p><a href="${escapeHtml(url)}">Reset password</a></p><p>If you did not request this, you can safely ignore this email.</p>`,
      });
    },
  },

  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    async sendVerificationEmail({ user, url }) {
      await getEmailProvider().send({
        to: user.email,
        subject: "Verify your Himalaya Wheels email",
        text: `Hi ${user.name},\n\nPlease verify your email address by visiting:\n${url}\n`,
        html: `<p>Hi ${escapeHtml(user.name)},</p><p>Please verify your email address by clicking the link below:</p><p><a href="${escapeHtml(url)}">Verify email</a></p>`,
      });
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

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
