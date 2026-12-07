import "dotenv/config";
import crypto from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

/**
 * Bootstraps an initial admin account without hardcoding credentials.
 * Usage:
 *   ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD='your-12+-char-password' pnpm db:seed-admin
 */
async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME?.trim() || "Himalaya Wheels Admin";

  if (!databaseUrl) throw new Error("DATABASE_URL is required.");
  if (!email) throw new Error("ADMIN_EMAIL is required.");
  if (!password || password.length < 12) {
    throw new Error("ADMIN_PASSWORD is required and must be at least 12 characters.");
  }

  const client = postgres(databaseUrl, { max: 1 });
  const db = drizzle(client, { schema });

  try {
    const existing = await db
      .select({ id: schema.user.id, role: schema.user.role })
      .from(schema.user)
      .where(eq(schema.user.email, email))
      .limit(1);

    if (existing.length > 0) {
      const passwordHash = await hashPassword(password);
      await db.transaction(async (tx) => {
        await tx
          .update(schema.user)
          .set({ role: "admin", emailVerified: true })
          .where(eq(schema.user.id, existing[0].id));

        await tx
          .update(schema.account)
          .set({ password: passwordHash })
          .where(eq(schema.account.userId, existing[0].id));
      });
      console.log(`Updated existing user (${email}) to admin and refreshed password.`);
      return;
    }

    const userId = crypto.randomUUID();
    const accountId = crypto.randomUUID();
    const passwordHash = await hashPassword(password);

    await db.transaction(async (tx) => {
      await tx.insert(schema.user).values({
        id: userId,
        name,
        email,
        emailVerified: true,
        role: "admin",
        banned: false,
      });

      await tx.insert(schema.account).values({
        id: accountId,
        accountId: userId,
        providerId: "credential",
        userId,
        password: passwordHash,
      });
    });

    console.log(`Created admin user (${email}).`);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Admin bootstrap failed:", err);
  process.exitCode = 1;
});
