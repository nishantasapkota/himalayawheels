import "server-only";
import { eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { fillSectionTokens } from "@/lib/site-content/fields";
import { resolveSectionValue, sectionSchema } from "@/lib/site-content/schema";
import {
  SITE_CONTENT_KEYS,
  SITE_SECTIONS,
  type SiteContent,
  type SiteContentKey,
  type SiteContentValue,
} from "@/lib/site-content/sections";
import { db, schema } from "@/server/db";
import { isMissingTableError } from "@/server/db/errors";
import { recordAuditLog } from "@/server/services/audit.service";
import { getSiteSettings } from "@/server/services/cms.service";

export const SITE_CONTENT_TAG = "site-content";

async function loadStoredRows(): Promise<Map<string, unknown>> {
  try {
    const rows = await db
      .select({ key: schema.siteContent.key, data: schema.siteContent.data })
      .from(schema.siteContent);
    return new Map(rows.map((r) => [r.key, r.data]));
  } catch (err) {
    if (!isMissingTableError(err)) throw err;
    console.warn("[site-content] site_content table missing; run pnpm db:migrate.");
    return new Map();
  }
}

function resolveAll(stored: Map<string, unknown>): SiteContent {
  const out = {} as Record<SiteContentKey, unknown>;
  for (const key of SITE_CONTENT_KEYS) {
    const def = SITE_SECTIONS[key];
    out[key] = resolveSectionValue(def.fields, def.defaults, stored.get(key));
  }
  return out as SiteContent;
}

/** All public site copy, with defaults filled in. Cached until an admin saves a section. */
export async function getSiteContent(): Promise<SiteContent> {
  "use cache";
  cacheTag(SITE_CONTENT_TAG);
  cacheLife("hours");
  return resolveAll(await loadStoredRows());
}

export type ContentTokens = Record<string, string | number>;

/** Site copy plus the live values (from Settings) that `{token}` placeholders resolve to. */
export async function getSiteContentWithTokens(): Promise<{ content: SiteContent; tokens: ContentTokens }> {
  "use cache";
  cacheTag(SITE_CONTENT_TAG, "site-settings");
  cacheLife("hours");
  const [content, settings] = await Promise.all([getSiteContent(), getSiteSettings()]);
  return {
    content,
    tokens: {
      freeCancellationHours: settings.freeCancellationHours,
      holdMinutes: settings.holdMinutes,
    },
  };
}

/** One section with every `{token}` replaced by its live value. */
export async function getPageContent<K extends SiteContentKey>(
  key: K,
  extraTokens: ContentTokens = {},
): Promise<SiteContentValue<K>> {
  const { content, tokens } = await getSiteContentWithTokens();
  return fillSectionTokens(content[key], { ...tokens, ...extraTokens });
}

/* Admin -------------------------------------------------------------------------- */

export type SiteContentStatus = {
  key: SiteContentKey;
  customized: boolean;
  updatedAt: Date | null;
  updatedByName: string | null;
};

export async function listSiteContentStatus(): Promise<SiteContentStatus[]> {
  let rows: { key: string; updatedAt: Date; updatedByName: string | null }[] = [];
  try {
    rows = await db
      .select({
        key: schema.siteContent.key,
        updatedAt: schema.siteContent.updatedAt,
        updatedByName: schema.user.name,
      })
      .from(schema.siteContent)
      .leftJoin(schema.user, eq(schema.siteContent.updatedByUserId, schema.user.id));
  } catch (err) {
    if (!isMissingTableError(err)) throw err;
  }
  const byKey = new Map(rows.map((r) => [r.key, r]));
  return SITE_CONTENT_KEYS.map((key) => {
    const row = byKey.get(key);
    return {
      key,
      customized: Boolean(row),
      updatedAt: row?.updatedAt ?? null,
      updatedByName: row?.updatedByName ?? null,
    };
  });
}

/** The current value for the editor, uncached so it always reflects the last save. */
export async function getSiteSectionForEdit<K extends SiteContentKey>(key: K) {
  const rows = await db
    .select({ data: schema.siteContent.data, updatedAt: schema.siteContent.updatedAt })
    .from(schema.siteContent)
    .where(eq(schema.siteContent.key, key))
    .limit(1);
  const def = SITE_SECTIONS[key];
  return {
    value: resolveSectionValue(def.fields, def.defaults, rows[0]?.data) as SiteContentValue<K>,
    customized: rows.length > 0,
    updatedAt: rows[0]?.updatedAt ?? null,
  };
}

export class SiteContentValidationError extends Error {}

export async function adminSaveSiteSection(actorUserId: string, key: SiteContentKey, value: unknown) {
  const def = SITE_SECTIONS[key];
  const parsed = sectionSchema(def.fields).safeParse(value);
  if (!parsed.success) {
    throw new SiteContentValidationError(parsed.error.issues[0]?.message ?? "Invalid content.");
  }

  await db
    .insert(schema.siteContent)
    .values({ key, data: parsed.data, updatedByUserId: actorUserId })
    .onConflictDoUpdate({
      target: schema.siteContent.key,
      set: { data: parsed.data, updatedByUserId: actorUserId, updatedAt: new Date() },
    });

  await recordAuditLog({
    actorUserId,
    action: "site_content.update",
    entity: "site_content",
    entityId: key,
  });
}

export async function adminResetSiteSection(actorUserId: string, key: SiteContentKey) {
  await db.delete(schema.siteContent).where(eq(schema.siteContent.key, key));
  await recordAuditLog({
    actorUserId,
    action: "site_content.reset",
    entity: "site_content",
    entityId: key,
  });
}
