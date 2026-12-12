/**
 * Read-only pre-flight for `pnpm db:migrate`. Lists pending migrations and checks the
 * data conditions a pending migration needs. Makes no changes.
 *
 *   DATABASE_URL=... pnpm db:migrate:check
 *
 * Exits 1 when a pending migration would fail, so it can gate `&& pnpm db:migrate`.
 */
import fs from "node:fs";
import path from "node:path";
import postgres from "postgres";

type JournalEntry = { idx: number; tag: string; when: number };

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}

const journal: { entries: JournalEntry[] } = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), "src/server/db/migrations/meta/_journal.json"), "utf8"),
);

const host = (() => {
  try {
    const url = new URL(databaseUrl);
    return `${url.hostname}${url.port ? `:${url.port}` : ""}${url.pathname}`;
  } catch {
    return "(unparseable URL)";
  }
})();

const sql = postgres(databaseUrl, { max: 1, onnotice: () => {}, connect_timeout: 15 });

async function main() {
  console.log(`Database: ${host}`);
  await sql.begin("read only", async (tx) => {
    const [{ exists }] = await tx<{ exists: boolean }[]>`
      select to_regclass('drizzle.__drizzle_migrations') is not null as exists`;
    const applied = exists
      ? new Set(
          (await tx<{ created_at: string }[]>`select created_at from drizzle.__drizzle_migrations`).map(
            (row) => Number(row.created_at),
          ),
        )
      : new Set<number>();

    const pending = journal.entries.filter((entry) => !applied.has(entry.when));
    console.log(`Applied: ${journal.entries.length - pending.length} of ${journal.entries.length}`);
    if (pending.length === 0) {
      console.log("Nothing to migrate.");
      return;
    }
    console.log("Pending:");
    for (const entry of pending) console.log(`  ${entry.tag}`);

    const problems: string[] = [];
    const [{ hasPayments }] = await tx<{ hasPayments: boolean }[]>`
      select to_regclass('public.payment') is not null as "hasPayments"`;
    // On an empty database 0000 creates the tables, so there is no data to check.
    if (hasPayments && pending.some((entry) => entry.tag.startsWith("0007_"))) {
      const [{ count }] = await tx<{ count: number }[]>`
        select count(*)::int as count from (
          select 1 from payment
          where status = 'succeeded' and type <> 'refund' and stripe_object_id is not null
          group by booking_id, stripe_object_id
          having count(*) > 1
        ) dupes`;
      if (count > 0) {
        problems.push(
          `0007: ${count} booking/Stripe object pair(s) have duplicate succeeded payments. ` +
            "The unique index will fail until they are resolved.",
        );
      } else {
        console.log("0007: no duplicate succeeded payments.");
      }
      const [{ released }] = await tx<{ released: number }[]>`
        select count(*)::int as released from booking b
        where b.inquiry_id is not null and b.status = 'pending_payment'
          and exists (
            select 1 from booking o
            where o.inquiry_id = b.inquiry_id and o.id <> b.id
              and o.status in ('pending_payment', 'confirmed', 'completed')
              and (o.status <> 'pending_payment' or o.created_at > b.created_at))`;
      console.log(`0007: will expire ${released} duplicate unpaid quotation booking(s).`);
    }

    if (problems.length > 0) {
      console.error("\nBlocked:");
      for (const problem of problems) console.error(`  ${problem}`);
      process.exitCode = 1;
    } else {
      console.log("\nSafe to run: pnpm db:migrate");
    }
  });
}

main()
  .catch((error) => {
    console.error(`Check failed: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  })
  .finally(() => sql.end({ timeout: 5 }));
