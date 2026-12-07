import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "@/config/env";
import * as schema from "./schema";

type SqlClient = ReturnType<typeof postgres>;

/**
 * Reuse the postgres.js connection pool across Next.js dev HMR reloads so we
 * don't exhaust Postgres connection limits while developing.
 */
const globalForDb = globalThis as unknown as {
  __himalayaSql?: SqlClient;
};

const sqlClient: SqlClient =
  globalForDb.__himalayaSql ??
  postgres(env.DATABASE_URL, {
    // Dev used to cap at 5, which queued pages that fan out 7-10 parallel queries
    // (home, admin dashboard) behind pool slots. Override with DATABASE_POOL_MAX.
    max: env.DATABASE_POOL_MAX ?? 10,
    idle_timeout: 20,
    connect_timeout: 10,
  });

if (env.NODE_ENV !== "production") {
  globalForDb.__himalayaSql = sqlClient;
}

export const db = drizzle(sqlClient, { schema });
export type Database = typeof db;
export { schema };
