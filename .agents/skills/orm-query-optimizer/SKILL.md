---
name: orm-query-optimizer
description: >-
  Diagnoses and optimizes slow, chatty, or memory-heavy ORM database queries
  (Drizzle ORM, Prisma, TypeORM, SQLAlchemy, Django ORM, ActiveRecord). Use when
  auditing database access, fixing N+1 queries, eliminating over-fetching or
  Cartesian join blowups, designing indexes, replacing offset pagination with
  keyset pagination, or analyzing PostgreSQL EXPLAIN (ANALYZE, BUFFERS) plans.
---

# ORM Query Optimizer

Optimize ORM-generated database queries by inspecting the actual SQL and execution
plan, fixing query-shape anti-patterns, and verifying improvements with measurable
query counts and `EXPLAIN (ANALYZE, BUFFERS)` output.

## Workflow

Follow these steps in order whenever optimizing or reviewing ORM code:

1. **Inspect the generated SQL first.** Never guess what an ORM emits.
   - Drizzle: call `.toSQL()` on a query builder or enable `{ logger: true }` on `drizzle(client, { logger: true })`.
   - Count total round-trips per request before changing anything.
2. **Classify the bottleneck.** Check the six high-impact failure modes below in priority order:
   1. N+1 / loop queries
   2. Over-fetching (unbounded rows or `SELECT *` on wide tables)
   3. Cartesian join explosion (joining multiple 1-to-many relations)
   4. Missing, unused, or poorly ordered indexes
   5. Offset pagination degradation (`OFFSET` on large tables)
   6. Unbatched writes / chatty transactions
3. **Apply the minimal, type-safe rewrite** using the patterns below (or [references/other-orms.md](./references/other-orms.md) for non-Drizzle ORMs).
4. **Verify with `EXPLAIN (ANALYZE, BUFFERS)`** (PostgreSQL) and confirm:
   - Query count dropped (e.g. `1 + N` -> `1` or `2`).
   - Sequential scans on large tables became Index / Index-Only / Bitmap Index scans.
   - `Buffers: shared hit/read` and `Execution Time` decreased.
   - Returned data shape, ordering, and nullability match existing callers and tests.

---

## High-Impact Optimization Patterns (Drizzle ORM + PostgreSQL)

### 1. Eliminate N+1 Queries
**Anti-pattern:** Querying inside `for`, `map`, or `Promise.all` over parent rows.

**Fix:**
- **Relational Queries API (`db.query.*`)**: Use `with: { ... }` to load related records in a single SQL query (via lateral joins / JSON aggregation) without manual deduplication.
- **Core SQL Builder**: Collect parent IDs and issue one batched query with `inArray(child.parentId, ids)`, then group in memory with a `Map`.
- **Aggregates / counts**: Replace per-row `COUNT(*)` loops with a single `GROUP BY` query or correlated scalar subquery / `LEFT JOIN` against a pre-aggregated subquery.

### 2. Stop Over-Fetching Columns & Rows
**Anti-pattern:** `db.select().from(table)` (`SELECT *`) when only 2–3 fields are rendered, or fetching full rows just to check existence or count.

**Fix:**
- Project only needed columns: `db.select({ id: t.id, name: t.name }).from(t)` or `columns: { id: true, name: true }` in `db.query.*`.
- Avoid pulling large `text`, `jsonb`, or `bytea` columns in list endpoints.
- For existence checks, select a constant with `.limit(1)` (or `exists(...)`) instead of loading the row.
- Always enforce explicit `.limit(...)` on list queries.

### 3. Prevent Cartesian Join Explosions
**Anti-pattern:** Joining two or more independent 1-to-many tables in one flat `leftJoin` query (`orders -> items` AND `orders -> payments`), multiplying row counts (`M × K`) and transferring duplicated parent columns.

**Fix:**
- Split into 2–3 targeted queries using `inArray` and stitch in application code, **or**
- Use Drizzle Relational Queries (`db.query.*`), which aggregate each relation independently via `LATERAL` subqueries, **or**
- Pre-aggregate each child relation in a CTE / subquery before joining.

### 4. Design & Verify Indexes
When `EXPLAIN (ANALYZE, BUFFERS)` shows `Seq Scan` with high `Rows Removed by Filter`, or `Sort` spilling to disk:

- **Column order (Equality → Sort → Range):** Put equality predicates (`=`) first, then `ORDER BY` / range (`>`, `<`, `BETWEEN`) columns last in composite B-tree indexes.
- **Foreign keys:** PostgreSQL does **not** auto-index foreign key columns. Add explicit `index(...)` on every FK column used in joins or cascading deletes.
- **Partial indexes:** For soft-deletes or status queues (e.g. `WHERE deleted_at IS NULL` or `WHERE status = 'pending'`), add a partial index using `.where(sql\`...\`)` in `pgTable`.
- **Keep predicates sargable:** Avoid wrapping indexed columns in functions (`LOWER(email)`, `DATE_TRUNC(...)`) unless a matching expression index exists. Prefer range bounds (`created_at >= $1 AND created_at < $2`).
- **Covering indexes:** Consider `INCLUDE` columns when an index-only scan eliminates heap fetches on hot read paths.

### 5. Replace Deep Offset Pagination with Keyset (Cursor) Pagination
**Anti-pattern:** `ORDER BY created_at DESC LIMIT 20 OFFSET 10000` forces Postgres to scan and discard 10,000 rows.

**Fix:**
- Use a deterministic tie-breaker `(created_at, id)` with a matching composite index.
- Filter with a tuple comparison:
  `WHERE (created_at, id) < ($cursorCreatedAt, $cursorId) ORDER BY created_at DESC, id DESC LIMIT 21`
  (fetch `limit + 1` to determine `hasNextPage` without a separate `COUNT(*)`).

### 6. Batch Writes & Shrink Transactions
- Replace per-item `insert` loops with multi-row `db.insert(table).values(rows)` (chunked in batches of 500–1,000 rows for very large imports).
- Use `onConflictDoUpdate` / `onConflictDoNothing` instead of check-then-insert loops.
- Never run external HTTP calls, email sends, or file I/O inside `db.transaction(...)`; keep transactions strictly to DB statements to avoid holding locks and exhausting connection pool slots.

---

## PostgreSQL `EXPLAIN (ANALYZE, BUFFERS)` Checklist

Run on realistic data volumes (not 5-row seed tables):

```sql
EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)
<generated SQL with representative parameter values>;
```

Red flags to resolve:
- **`Seq Scan`** on a large table with high `Rows Removed by Filter` -> missing or non-sargable index.
- **`Nested Loop`** with high `loops=` count over a `Seq Scan` -> missing join index or N+1-equivalent plan.
- **`Sort Method: external merge Disk`** -> missing index matching `ORDER BY` or overly wide row projection.
- **Huge gap between `estimated rows` and `actual rows`** -> stale stats (`ANALYZE table;`) or correlated columns needing extended statistics.
- **High `Buffers: shared read`** -> cold reads or excessive heap fetches (narrow columns or add covering index).

---

## Other ORMs

For Prisma, TypeORM, SQLAlchemy, Django ORM, and ActiveRecord equivalents, read
[references/other-orms.md](./references/other-orms.md).

## Verification Gate

Before finishing an optimization:
1. Run the project's typecheck and test suite (`pnpm typecheck`, `pnpm test`) to confirm no contract or type regressions.
2. Report the before/after summary: query count change, SQL/index changes, and `EXPLAIN` findings (when DB access is available).
