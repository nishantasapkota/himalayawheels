import { describe, expect, it, vi } from "vitest";
import { sendAuthEmail, withAuthEmailTracking } from "@/server/auth/email-delivery";
import * as emailModule from "@/server/integrations/email";

describe("auth email delivery tracking", () => {
  it("records provider delivery errors even when the outer caller catches them", async () => {
    const sendSpy = vi
      .spyOn(emailModule, "getEmailProvider")
      .mockReturnValue({
        send: vi.fn().mockRejectedValue(new Error("Email delivery failed (validation_error)")),
      });

    try {
      const { result, emailError } = await withAuthEmailTracking(async () => {
        try {
          await sendAuthEmail({
            to: "customer@example.com",
            subject: "Verify email",
            text: "Verify",
            html: "<p>Verify</p>",
          });
        } catch {
          // Simulates Better Auth's runInBackgroundOrAwait swallowing the error.
        }
        return { ok: true };
      });

      expect(result).toEqual({ ok: true });
      expect(emailError).toBeInstanceOf(Error);
      expect(emailError?.message).toContain("validation_error");
    } finally {
      sendSpy.mockRestore();
    }
  });

  it("returns null emailError when delivery succeeds and isolates concurrent requests", async () => {
    const sendMock = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("Email delivery failed (rate_limit)"));

    const sendSpy = vi.spyOn(emailModule, "getEmailProvider").mockReturnValue({
      send: sendMock,
    });

    try {
      const [first, second] = await Promise.all([
        withAuthEmailTracking(async () => {
          await sendAuthEmail({
            to: "first@example.com",
            subject: "Verify",
            text: "Hi",
            html: "<p>Hi</p>",
          });
          return "ok";
        }),
        withAuthEmailTracking(async () => {
          try {
            await sendAuthEmail({
              to: "second@example.com",
              subject: "Reset",
              text: "Hi",
              html: "<p>Hi</p>",
            });
          } catch {
            // swallowed
          }
          return "swallowed";
        }),
      ]);

      expect(first.result).toBe("ok");
      expect(first.emailError).toBeNull();
      expect(second.result).toBe("swallowed");
      expect(second.emailError?.message).toContain("rate_limit");
    } finally {
      sendSpy.mockRestore();
    }
  });
});
