/**
 * Returns `raw` only if it is a same-origin relative path, otherwise null.
 *
 * Browsers normalise `\` to `/` and strip tabs/newlines in URLs, so values such as
 * `/\attacker.example` or `/\t/attacker.example` become protocol-relative
 * (`//attacker.example`) and would redirect off-site. We therefore resolve the path
 * against a dummy origin and require the origin to be unchanged.
 */
export function safeNextPath(raw: string | null | undefined): string | null {
  if (!raw || raw.length > 2048) return null;
  if (!raw.startsWith("/") || raw.startsWith("//")) return null;
  // Reject backslashes and control characters outright; no legitimate in-app path has them.
  if (/[\\\u0000-\u001f\u007f]/.test(raw)) return null;

  const base = "https://same-origin.invalid";
  let parsed: URL;
  try {
    parsed = new URL(raw, base);
  } catch {
    return null;
  }
  if (parsed.origin !== base) return null;
  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}
