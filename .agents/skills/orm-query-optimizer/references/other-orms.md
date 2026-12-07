# ORM-Specific Optimization Reference

Quick-reference equivalents for non-Drizzle ORMs.

## Prisma (TypeScript)
- **N+1:** Use `include` or `select` on parent queries, or rely on Prisma's automatic `findUnique` batching (only triggers when `findUnique` calls share the same `where` structure in the same tick).
- **Over-fetching:** Prefer `select` over `include` so only required scalar fields are fetched.
- **Joins vs batched queries:** Use `relationLoadStrategy: "join"` (PostgreSQL) for 1-to-1 / small 1-to-many relations; keep `"query"` when loading multiple large 1-to-many branches to avoid Cartesian blowup.
- **Cursor pagination:** Pass `cursor: { id }`, `skip: 1`, `take: limit + 1`.
- **Bulk writes:** Use `createMany` / `createManyAndReturn` / `updateMany` instead of `Promise.all(items.map(i => prisma.x.create(...)))`.

## TypeORM (TypeScript)
- **N+1:** Avoid `eager: true` on entities globally; explicitly load relations per query with `QueryBuilder` (`leftJoinAndSelect`) or batched `In(ids)`.
- **Over-fetching:** Use `select([...])` with `getRawMany()` for read-only list views or DTO projections; entity hydration is expensive on large result sets.
- **Pagination with joins:** Use `take`/`skip` (not `limit`/`offset`) on `QueryBuilder` when joining 1-to-many relations, or better yet, paginate IDs first in a subquery and join details after.

## SQLAlchemy (Python)
- **N+1:**
  - Use `selectinload()` for 1-to-many / many-to-many (avoids Cartesian blowup).
  - Use `joinedload()` for many-to-one / 1-to-1 (remember `.unique()` in SQLAlchemy 2.0 when joining collections).
  - Set `lazy="raise"` on relationships in performance-critical models to catch accidental lazy loads in tests.
- **Over-fetching:** Use `load_only(...)`, `defer(...)`, or select specific columns directly (`select(User.id, User.email)`) instead of hydrating full ORM instances.
- **Bulk writes:** Use `session.execute(insert(Model), rows)` / `session.bulk_save_objects` (or 2.0 `insert().values()`).

## Django ORM (Python)
- **N+1:**
  - `select_related("fk")` for ForeignKey / OneToOneField (SQL `JOIN`).
  - `prefetch_related("m2m_or_reverse")` or `Prefetch(..., queryset=...)` for reverse FKs and M2Ms.
- **Over-fetching:** Use `.only(...)`, `.defer(...)`, `.values(...)`, or `.values_list(...)`. Avoid `.count()` after evaluating a queryset (or use `len()` if already evaluated); use `.exists()` instead of `if qs:`.
- **Large iterations:** Use `.iterator(chunk_size=1000)` to avoid caching all instances in memory.
- **Bulk writes:** `bulk_create(objs, batch_size=500)` and `bulk_update(objs, fields, batch_size=500)`.

## ActiveRecord (Ruby on Rails)
- **N+1:**
  - `preload(:assoc)` for separate `IN (...)` queries (safe for multiple 1-to-many associations).
  - `eager_load(:assoc)` for `LEFT OUTER JOIN` (when filtering/sorting by associated columns).
  - `includes(:assoc)` lets ActiveRecord choose.
- **Over-fetching:** Use `.select(...)`, `.pluck(...)`, `.exists?`, and `.size` (respects counter caches and loaded collections) instead of `.count` or `.length` blindly.
- **Batching:** Use `.find_each(batch_size: 1000)` or `.in_batches` instead of `.all.each`, and `insert_all` / `upsert_all` for bulk writes.
