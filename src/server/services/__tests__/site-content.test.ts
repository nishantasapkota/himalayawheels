import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { fillSectionTokens, fillTokens } from "@/lib/site-content/fields";
import { isSafeHref, resolveSectionValue, sectionSchema } from "@/lib/site-content/schema";
import { SITE_CONTENT_KEYS, SITE_IMAGE_LIBRARY, SITE_SECTIONS } from "@/lib/site-content/sections";

function collectImageUrls(value: unknown, out: string[] = []): string[] {
  if (Array.isArray(value)) value.forEach((v) => collectImageUrls(v, out));
  else if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    if (typeof obj.url === "string" && "alt" in obj) out.push(obj.url);
    Object.values(obj).forEach((v) => collectImageUrls(v, out));
  }
  return out;
}

const publicFile = (url: string) => path.join(process.cwd(), "public", url);

describe("site content registry", () => {
  it.each(SITE_CONTENT_KEYS)("%s: defaults pass the section's own validation", (key) => {
    const def = SITE_SECTIONS[key];
    const result = sectionSchema(def.fields).safeParse(def.defaults);
    expect(result.success, JSON.stringify(!result.success && result.error.issues[0])).toBe(true);
  });

  it("only references default and library images that exist", () => {
    const urls = [
      ...SITE_CONTENT_KEYS.flatMap((key) => collectImageUrls(SITE_SECTIONS[key].defaults)),
      ...SITE_IMAGE_LIBRARY.map((img) => img.url),
    ];
    expect(urls.length).toBeGreaterThan(5);
    for (const url of urls) {
      expect(fs.existsSync(publicFile(url)), url).toBe(true);
    }
  });

  it("only uses tokens a section declares", () => {
    for (const key of SITE_CONTENT_KEYS) {
      const def = SITE_SECTIONS[key];
      const declared = new Set<string>(def.tokens ?? []);
      const used = JSON.stringify(def.defaults).match(/\{([a-zA-Z]+)\}/g) ?? [];
      for (const token of used) {
        expect(declared.has(token.slice(1, -1)), `${key} uses ${token}`).toBe(true);
      }
    }
  });
});

describe("resolveSectionValue", () => {
  const def = SITE_SECTIONS["home.fleet"];

  it("returns defaults when nothing is stored", () => {
    expect(resolveSectionValue(def.fields, def.defaults, undefined)).toEqual(def.defaults);
  });

  it("keeps valid stored fields and falls back per field for invalid ones", () => {
    const resolved = resolveSectionValue(def.fields, def.defaults, {
      heading: "Our fleet",
      lead: 42,
      unknownField: "ignored",
    });
    expect(resolved.heading).toBe("Our fleet");
    expect(resolved.lead).toBe(def.defaults.lead);
    expect(resolved).not.toHaveProperty("unknownField");
  });
});

describe("section validation", () => {
  const def = SITE_SECTIONS["home.closing"];

  it("rejects unsafe links and off-site images", () => {
    const bad = [
      { ...def.defaults, primary: { label: "Go", href: "javascript:alert(1)" } },
      { ...def.defaults, primary: { label: "Go", href: "//evil.example" } },
      { ...def.defaults, background: { url: "https://evil.example/a.jpg", alt: "" } },
      { ...def.defaults, heading: "" },
    ];
    for (const value of bad) {
      expect(sectionSchema(def.fields).safeParse(value).success).toBe(false);
    }
  });

  it("enforces list sizes", () => {
    const how = SITE_SECTIONS["home.how"];
    const twoSteps = { ...how.defaults, steps: how.defaults.steps.slice(0, 2) };
    expect(sectionSchema(how.fields).safeParse(twoSteps).success).toBe(false);
  });
});

describe("isSafeHref", () => {
  it.each(["/book", "/book?service=custom", "#fleet", "https://wa.me/123", "mailto:a@b.co", "tel:+61400"])(
    "allows %s",
    (href) => expect(isSafeHref(href)).toBe(true),
  );
  it.each(["javascript:alert(1)", "//evil.example", "http://plain.example", "data:text/html,x", "", "/a b"])(
    "rejects %s",
    (href) => expect(isSafeHref(href)).toBe(false),
  );
});

describe("tokens", () => {
  it("fills known tokens and leaves unknown ones", () => {
    expect(fillTokens("{vehicleCount} cars, {nope}", { vehicleCount: 10 })).toBe("10 cars, {nope}");
  });

  it("fills tokens through nested section values", () => {
    const value = { a: "{x}", list: [{ b: "y={x}" }], link: { label: "{x}", href: "/p" } };
    expect(fillSectionTokens(value, { x: 3 })).toEqual({
      a: "3",
      list: [{ b: "y=3" }],
      link: { label: "3", href: "/p" },
    });
  });
});
