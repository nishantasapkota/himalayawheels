/** Postgres "undefined_table" (42P01): typically a migration that has not been applied yet. */
export function isMissingTableError(err: unknown): boolean {
  const codeOf = (e: unknown) =>
    typeof e === "object" && e !== null && "code" in e ? (e as { code?: unknown }).code : undefined;
  const cause = typeof err === "object" && err !== null && "cause" in err ? err.cause : undefined;
  return codeOf(err) === "42P01" || codeOf(cause) === "42P01";
}
