import { beforeEach, describe, expect, it, vi } from "vitest";

const getBetterAuthSession = vi.fn();
const mockHeaders = vi.fn();
const mockRedirect = vi.fn((url: string): never => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});

vi.mock("next/cache", () => ({
  io: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("next/headers", () => ({
  headers: mockHeaders,
}));
vi.mock("next/navigation", () => ({
  redirect: mockRedirect,
}));
vi.mock("@/server/auth/index", () => ({
  auth: {
    api: {
      getSession: getBetterAuthSession,
    },
  },
}));

const {
  AuthError,
  getSession,
  requirePageUser,
  requireUser,
  toActiveSession,
} = await import("@/server/auth/session");

function rawSession(overrides: { banned?: boolean; role?: string } = {}) {
  return {
    session: {
      id: "sess-1",
      expiresAt: new Date("2026-12-30T00:00:00.000Z"),
    },
    user: {
      id: "user-1",
      email: "traveler@example.com",
      name: "Traveler",
      role: overrides.role ?? "customer",
      emailVerified: true,
      banned: overrides.banned ?? false,
    },
  };
}

describe("session banned-account handling", () => {
  beforeEach(() => {
    getBetterAuthSession.mockReset();
    mockHeaders.mockReset().mockResolvedValue(new Headers());
    mockRedirect.mockClear();
  });

  it("toActiveSession drops banned and null sessions while preserving active ones", () => {
    expect(toActiveSession(null)).toBeNull();
    expect(
      toActiveSession({
        sessionId: "sess-1",
        expiresAt: new Date("2026-12-30T00:00:00.000Z"),
        user: {
          id: "user-1",
          email: "traveler@example.com",
          name: "Traveler",
          role: "customer",
          emailVerified: true,
          banned: true,
        },
      }),
    ).toBeNull();

    const active = {
      sessionId: "sess-1",
      expiresAt: new Date("2026-12-30T00:00:00.000Z"),
      user: {
        id: "user-1",
        email: "traveler@example.com",
        name: "Traveler",
        role: "customer" as const,
        emailVerified: true,
        banned: false,
      },
    };
    expect(toActiveSession(active)).toBe(active);
  });

  it("getSession returns null for banned accounts so optional-auth routes treat them as logged out", async () => {
    getBetterAuthSession.mockResolvedValue(rawSession({ banned: true }));
    await expect(getSession()).resolves.toBeNull();

    getBetterAuthSession.mockResolvedValue(rawSession({ banned: false }));
    const active = await getSession();
    expect(active?.user.id).toBe("user-1");
    expect(active?.user.banned).toBe(false);
  });

  it("requireUser still distinguishes banned accounts (403 BANNED) from missing sessions (401)", async () => {
    getBetterAuthSession.mockResolvedValue(rawSession({ banned: true }));
    await expect(requireUser()).rejects.toMatchObject({
      name: AuthError.name,
      code: "BANNED",
      status: 403,
    });

    getBetterAuthSession.mockResolvedValue(null);
    await expect(requireUser()).rejects.toMatchObject({
      name: AuthError.name,
      code: "UNAUTHENTICATED",
      status: 401,
    });
  });

  it("requirePageUser redirects banned and unauthenticated accounts", async () => {
    getBetterAuthSession.mockResolvedValue(rawSession({ banned: true }));
    await expect(requirePageUser("/sign-in?next=/account")).rejects.toThrow(
      "NEXT_REDIRECT:/sign-in?next=/account",
    );

    getBetterAuthSession.mockResolvedValue(rawSession({ banned: false }));
    const active = await requirePageUser("/sign-in?next=/account");
    expect(active.user.email).toBe("traveler@example.com");
  });
});
