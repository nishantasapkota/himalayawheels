import "server-only";
import { io } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { USER_ROLES, type UserRole } from "@/lib/constants";
import { auth } from "./index";

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  emailVerified: boolean;
  banned: boolean;
};

export type AuthSession = {
  user: AuthUser;
  sessionId: string;
  expiresAt: Date;
};

export type AuthErrorCode = "UNAUTHENTICATED" | "FORBIDDEN" | "BANNED";

export class AuthError extends Error {
  readonly code: AuthErrorCode;
  readonly status: 401 | 403;

  constructor(code: AuthErrorCode, message: string) {
    super(message);
    this.name = "AuthError";
    this.code = code;
    this.status = code === "UNAUTHENTICATED" ? 401 : 403;
  }
}

function isUserRole(value: unknown): value is UserRole {
  return typeof value === "string" && (USER_ROLES as readonly string[]).includes(value);
}

/**
 * Excludes banned sessions from optional-auth callers so public routes and redirect
 * checks treat banned cookies as unauthenticated.
 */
export function toActiveSession(session: AuthSession | null): AuthSession | null {
  if (!session || session.user.banned) return null;
  return session;
}

const getRawSession = cache(async (): Promise<AuthSession | null> => {
  return getSessionFromHeaders(await headers());
});

/**
 * Reads and verifies the current active Better Auth session from request headers.
 * Returns null if unauthenticated or if the account is banned.
 *
 * Memoized per request with React `cache()`: layouts, pages, and guards share
 * one session lookup instead of each hitting Postgres.
 */
export const getSession = cache(async (): Promise<AuthSession | null> => {
  return toActiveSession(await getRawSession());
});

/**
 * Same as `getSession`, for code that runs outside the request's async context
 * (e.g. periodic re-checks inside a long-lived streaming response).
 */
export async function getSessionFromHeaders(requestHeaders: Headers): Promise<AuthSession | null> {
  // Better Auth reads the clock (`new Date()`) to check expiry. `headers()` can resolve
  // during a runtime prerender, so defer the lookup to request time to avoid a
  // "blocking-prerender-current-time" error. Resolves immediately during a real request.
  await io();
  const result = await auth.api.getSession({
    headers: requestHeaders,
  });

  if (!result) return null;

  const role: UserRole = isUserRole(result.user.role) ? result.user.role : "customer";

  return {
    sessionId: result.session.id,
    expiresAt: result.session.expiresAt,
    user: {
      id: result.user.id,
      email: result.user.email,
      name: result.user.name,
      role,
      emailVerified: result.user.emailVerified,
      banned: Boolean(result.user.banned),
    },
  };
}

/**
 * Error message to return when a staff or admin account tries to submit a customer
 * enquiry, or null when the visitor is a guest or a customer. Enquiries come from
 * customers only; staff accounts are redirected away from the customer account area,
 * so an enquiry sent from one would never show up anywhere for its sender.
 */
export async function staffEnquiryBlockedError(): Promise<string | null> {
  const session = await getSession();
  if (session && (session.user.role === "admin" || session.user.role === "staff")) {
    return "Staff and admin accounts can't submit enquiries. Please sign out or use a customer account.";
  }
  return null;
}

/**
 * Server-side auth guard for Server Actions and Route Handlers.
 * Throws AuthError (401/403) if not signed in or if the account is banned.
 */
export async function requireUser(): Promise<AuthSession> {
  const session = await getRawSession();
  if (!session) {
    throw new AuthError("UNAUTHENTICATED", "Authentication required.");
  }
  if (session.user.banned) {
    throw new AuthError("BANNED", "Account access is restricted.");
  }
  return session;
}

/**
 * Server-side role guard for Server Actions, Route Handlers and services.
 * Always check authorization here — proxy.ts is only an optimistic first layer.
 */
export async function requireRole(
  allowed: UserRole | readonly UserRole[],
): Promise<AuthSession> {
  const session = await requireUser();
  const allowedList = Array.isArray(allowed) ? allowed : [allowed];

  if (!allowedList.includes(session.user.role)) {
    throw new AuthError("FORBIDDEN", "You do not have permission to perform this action.");
  }

  return session;
}

/**
 * Page-level auth guard for Server Components (redirects instead of throwing).
 */
export async function requirePageUser(redirectTo = "/sign-in"): Promise<AuthSession> {
  const session = await getRawSession();
  if (!session || session.user.banned) {
    redirect(redirectTo);
  }
  return session;
}

/**
 * Page-level role guard for Server Components.
 * Redirects unauthenticated users to /sign-in and unauthorized users to /.
 */
export async function requirePageRole(
  allowed: UserRole | readonly UserRole[],
): Promise<AuthSession> {
  const session = await requirePageUser("/sign-in");
  const allowedList = Array.isArray(allowed) ? allowed : [allowed];

  if (!allowedList.includes(session.user.role)) {
    redirect("/");
  }

  return session;
}
