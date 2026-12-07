import { describe, expect, it } from "vitest";
import { safeNextPath } from "@/lib/safe-redirect";
import { extractClientIp } from "@/server/integrations/ratelimit";
import { escapeHtml } from "@/server/integrations/email/escape";

describe("safeNextPath", () => {
  it("allows same-origin relative paths", () => {
    expect(safeNextPath("/account/bookings?tab=1#x")).toBe("/account/bookings?tab=1#x");
  });

  it.each([
    "//attacker.example",
    "/\\attacker.example",
    "/\\/attacker.example",
    "/\t/attacker.example",
    "https://attacker.example",
    "javascript:alert(1)",
    "",
    null,
  ])("rejects %j", (value) => {
    expect(safeNextPath(value)).toBeNull();
  });
});

describe("extractClientIp", () => {
  it("uses the entry appended by the trusted proxy, not the client-supplied leftmost one", () => {
    const headers = new Headers({ "x-forwarded-for": "6.6.6.6, 1.2.3.4" });
    expect(extractClientIp(headers, 1)).toBe("1.2.3.4");
    expect(extractClientIp(headers, 2)).toBe("6.6.6.6");
  });

  it("ignores forwarding headers when no proxy is trusted", () => {
    const headers = new Headers({ "x-forwarded-for": "6.6.6.6", "x-real-ip": "6.6.6.6" });
    expect(extractClientIp(headers, 0)).toBe("unknown");
  });
});

describe("escapeHtml", () => {
  it("neutralises markup in user input", () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe(
      "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;",
    );
  });
});
