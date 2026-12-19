import "server-only";
import { inArray, sql } from "drizzle-orm";
import { db, schema } from "@/server/db";

/** Lower-cased emails, from those given, that belong to a registered account. */
export async function findEmailsWithAccounts(emails: string[]): Promise<Set<string>> {
  const normalized = Array.from(new Set(emails.map((e) => e.trim().toLowerCase()).filter(Boolean)));
  if (normalized.length === 0) return new Set();
  const rows = await db
    .select({ email: sql<string>`lower(${schema.user.email})` })
    .from(schema.user)
    .where(inArray(sql`lower(${schema.user.email})`, normalized));
  return new Set(rows.map((r) => r.email));
}

export async function emailHasAccount(email: string): Promise<boolean> {
  const found = await findEmailsWithAccounts([email]);
  return found.size > 0;
}
