import { z } from "zod";
import type { Field, FieldMap, ScalarField } from "./fields";

/**
 * Same-origin raster image path only (the CSP allows `img-src 'self'`): uploads, the design
 * kit's `/assets/` images and `/images/`.
 */
export const sitePathImageSchema = z
  .string()
  .trim()
  .max(300)
  .regex(
    /^\/(uploads|assets|images)\/[A-Za-z0-9._\-/]+\.(jpe?g|png|webp|avif|svg)$/i,
    "Choose an uploaded image or one from the image library.",
  )
  .refine((v) => !v.includes(".."), "Invalid image path.");

/**
 * Links may point at a page on this site, an anchor, an https URL, email or phone.
 * `javascript:` and protocol-relative URLs are rejected.
 */
export function isSafeHref(href: string): boolean {
  if (href.length === 0 || href.length > 300) return false;
  if (/[\s<>"'`\\]/.test(href)) return false;
  if (href.startsWith("//")) return false;
  return /^(\/|#|https:\/\/|mailto:|tel:)/i.test(href);
}

export const safeHrefSchema = z
  .string()
  .trim()
  .refine(isSafeHref, "Links must start with /, #, https://, mailto: or tel:.");

function textSchema(label: string, max: number, optional: boolean) {
  const base = z.string().trim().max(max, `${label}: keep it under ${max} characters.`);
  return optional ? base : base.min(1, `${label} is required.`);
}

function scalarSchema(field: ScalarField): z.ZodType {
  switch (field.kind) {
    case "text":
    case "textarea":
      return textSchema(field.label, field.max, field.optional);
    case "markdown":
      return textSchema(field.label, field.max, false);
    case "image":
      return z.object({
        url: sitePathImageSchema,
        alt: z.string().trim().max(200, `${field.label}: alt text is too long.`),
      });
    case "link":
      return z.object({
        label: textSchema(`${field.label} label`, 60, false),
        href: safeHrefSchema,
      });
    case "lines":
      return z
        .array(
          z
            .string()
            .trim()
            .min(1)
            .max(field.maxLength, `${field.label}: keep each line under ${field.maxLength} characters.`),
        )
        .max(field.maxItems, `${field.label}: at most ${field.maxItems} lines.`);
  }
}

export function fieldSchema(field: Field): z.ZodType {
  if (field.kind !== "list") return scalarSchema(field);
  const item = z.object(
    Object.fromEntries(Object.entries(field.fields).map(([k, v]) => [k, scalarSchema(v)])),
  );
  return z
    .array(item)
    .min(field.minItems, `${field.label}: add at least ${field.minItems}.`)
    .max(field.maxItems, `${field.label}: at most ${field.maxItems}.`);
}

export function sectionSchema(fields: FieldMap) {
  return z.object(
    Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, fieldSchema(v)])),
  );
}

/**
 * Merges stored data over defaults one field at a time, so a field that was added later (or
 * whose stored value no longer validates) falls back to its default instead of breaking
 * the page.
 */
export function resolveSectionValue<T extends Record<string, unknown>>(
  fields: FieldMap,
  defaults: T,
  stored: unknown,
): T {
  if (typeof stored !== "object" || stored === null) return defaults;
  const out: Record<string, unknown> = { ...defaults };
  for (const [key, field] of Object.entries(fields)) {
    if (!Object.hasOwn(stored, key)) continue;
    const parsed = fieldSchema(field).safeParse((stored as Record<string, unknown>)[key]);
    if (parsed.success) out[key] = parsed.data;
  }
  return out as T;
}
